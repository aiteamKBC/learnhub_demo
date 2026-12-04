"""Curriculum > Library (M33, docs/milestones/M33-curriculum-library.md): the question bank and
week templates. Both are the provider's own tools (staff only, RLS staff_only).

Reuse is by COPY, never by link (plan §3): a bank question becomes a new QuizQuestion in a draft
quiz, and a week template becomes a new week with new lecture keys in a draft programme. So a
published quiz or programme never changes underneath learners when the library changes.
"""

from django.db import transaction
from django.db.models import F, Prefetch
from django.utils import timezone

from core import html
from core.errors import ServiceError

from . import services
from .models import (
    Assignment,
    BankQuestion,
    Lecture,
    LectureResource,
    MediaAsset,
    Module,
    Quiz,
    QuizOption,
    QuizQuestion,
    Section,
    WeekTemplate,
)

OPTION_FIELDS = ("body", "is_correct", "match_text", "blank_index")
MAX_OPTIONS = 20
MAX_TAGS = 12
MAX_COMPONENTS = 60  # a week bigger than this is not a "week"
CHOICE_KINDS = {
    QuizQuestion.Kind.SINGLE_CHOICE,
    QuizQuestion.Kind.MULTIPLE_CHOICE,
    QuizQuestion.Kind.TRUE_FALSE,
}
ANSWER_KINDS = {QuizQuestion.Kind.FILL_BLANK, QuizQuestion.Kind.SHORT_ANSWER}

# The parts of a component a template keeps. Not kept: the live session's date and links (each
# cohort has its own), the prerequisite (its key belongs to the source programme), token prices.
LECTURE_FIELDS = (
    "kind",
    "title",
    "is_required",
    "duration_sec",
    "body",
    "external_url",
    "live_duration_min",
    "min_watch_pct",
    "expected_otj_min",
    "cpd_min",
)
QUIZ_FIELDS = ("mode", "pass_mark_pct", "time_limit_sec", "max_attempts", "shuffle_questions", "shuffle_options",
               "reveal_answers")  # fmt: skip
ASSIGNMENT_FIELDS = ("instructions", "submission_types", "max_score", "pass_score", "rubric",
                     "due_days_after_enrolment", "allow_late", "max_resubmissions", "max_file_mb",
                     "allowed_file_types")  # fmt: skip


# ---------------------------------------------------------------- question bank
def clean_tags(tags) -> list[str]:
    out: list[str] = []
    for t in tags or []:
        t = " ".join(html.plain(str(t), 40).split()).lower()
        if t and t not in out:
            out.append(t)
    return out[:MAX_TAGS]


def _clean_options(kind: str, options: list[dict]) -> list[dict]:
    """The same option shape as QuizOption, checked enough that a quiz built from it can be
    answered: choices need a right answer, matching needs pairs, blanks need an answer."""
    rows = []
    for o in (options or [])[:MAX_OPTIONS]:
        rows.append({
            "body": html.plain(str(o.get("body") or ""), 1000).strip(),
            "is_correct": bool(o.get("is_correct")),
            "match_text": html.plain(str(o.get("match_text") or ""), 1000).strip(),
            "blank_index": max(0, min(int(o.get("blank_index") or 0), 20)),
        })  # fmt: skip
    rows = [r for r in rows if r["body"] or r["match_text"]]
    if kind in CHOICE_KINDS:
        if len(rows) < 2:
            raise ServiceError("too_few_options", "Give at least two answers to choose from.")
        if not any(r["is_correct"] for r in rows):
            raise ServiceError("no_correct_option", "Mark at least one answer as correct.")
        if kind != QuizQuestion.Kind.MULTIPLE_CHOICE and sum(r["is_correct"] for r in rows) > 1:
            raise ServiceError("one_correct_option", "This type of question has one correct answer.")
    elif kind == QuizQuestion.Kind.MATCHING:
        if any(not (r["body"] and r["match_text"]) for r in rows):
            raise ServiceError("half_pair", "Every pair needs both sides.")
        if len(rows) < 2:
            raise ServiceError("too_few_pairs", "Give at least two pairs to match.")
    elif kind in ANSWER_KINDS:
        rows = [{**r, "is_correct": True} for r in rows if r["body"]]
        if not rows:
            raise ServiceError("no_answer", "Give at least one accepted answer.")
    else:  # essay: marked by a person
        rows = []
    return rows


def _question_fields(
    *,
    kind: str,
    prompt: str,
    explanation: str,
    points: int,
    options: list[dict],
    tags,
    case_sensitive: bool = False,
) -> dict:
    if kind not in QuizQuestion.Kind.values:
        raise ServiceError("bad_kind", "Unknown question type.")
    prompt = html.clean(prompt, 5000)
    if not html.plain(prompt, 5000).strip():
        raise ServiceError("missing_prompt", "Write the question.")
    return {
        "kind": kind,
        "prompt": prompt,
        "explanation": html.clean(explanation or "", 5000),
        "points": max(1, min(int(points or 1), 100)),
        "options": _clean_options(kind, options),
        "case_sensitive": bool(case_sensitive) and kind in ANSWER_KINDS,
        "tags": clean_tags(tags),
    }


def create_question(*, by, kind: str, prompt: str, explanation: str = "", points: int = 1,
                    options: list[dict] | None = None, tags=None, case_sensitive: bool = False,
                    media_id=None) -> BankQuestion:  # fmt: skip
    fields = _question_fields(kind=kind, prompt=prompt, explanation=explanation, points=points,
                              options=options or [], tags=tags, case_sensitive=case_sensitive)  # fmt: skip
    return BankQuestion.objects.create(created_by=by, media_id=media_id, **fields)


def update_question(*, question: BankQuestion, kind: str, prompt: str, explanation: str = "", points: int = 1,
                    options: list[dict] | None = None, tags=None,
                    case_sensitive: bool | None = None) -> BankQuestion:  # fmt: skip
    keep = question.case_sensitive if case_sensitive is None else case_sensitive  # the form doesn't show it
    fields = _question_fields(kind=kind, prompt=prompt, explanation=explanation, points=points,
                              options=options or [], tags=tags, case_sensitive=keep)  # fmt: skip
    for k, v in fields.items():
        setattr(question, k, v)
    question.save(update_fields=[*fields, "updated_at"])
    return question


def set_question_archived(*, question: BankQuestion, archived: bool) -> BankQuestion:
    question.archived_at = (question.archived_at or timezone.now()) if archived else None
    question.save(update_fields=["archived_at", "updated_at"])
    return question


def question_from_quiz(*, question: QuizQuestion, by, tags=None) -> BankQuestion:
    """ "Save to the bank" from the builder: a copy of a quiz question as it is now."""
    options = [{k: getattr(o, k) for k in OPTION_FIELDS} for o in question.options.order_by("position")]
    return create_question(by=by, kind=question.kind, prompt=question.prompt, explanation=question.explanation,
                           points=question.points, options=options, tags=tags,
                           case_sensitive=question.case_sensitive, media_id=question.media_id)  # fmt: skip


def add_to_quiz(*, quiz: Quiz, questions: list[BankQuestion]) -> int:
    """Copies the bank questions, in the given order, to the end of a DRAFT quiz."""
    with transaction.atomic():
        for q in questions:
            services.add_question(
                quiz=quiz, kind=q.kind, prompt=q.prompt, explanation=q.explanation, points=q.points,
                case_sensitive=q.case_sensitive, media_id=q.media_id,
                options=[{k: o[k] for k in OPTION_FIELDS if k in o} for o in q.options],
            )  # fmt: skip
        BankQuestion.objects.filter(pk__in=[q.pk for q in questions]).update(use_count=F("use_count") + 1)
    return len(questions)


# ---------------------------------------------------------------- week templates
def _snapshot(section: Section) -> list[dict]:
    lectures = (
        section.lectures.order_by("position")
        .select_related("quiz", "assignment")
        .prefetch_related(
            Prefetch("resources", queryset=LectureResource.objects.order_by("position")),
            Prefetch("quiz__questions", queryset=QuizQuestion.objects.order_by("position").prefetch_related(
                Prefetch("options", queryset=QuizOption.objects.order_by("position")))),
            "assignment__attachments",
        )
    )  # fmt: skip
    out = []
    for lec in lectures:
        item = {f: getattr(lec, f) for f in LECTURE_FIELDS}
        item["video_id"] = str(lec.video_id) if lec.video_id else None
        item["resources"] = [{"asset_id": str(r.asset_id), "title": r.title} for r in lec.resources.all()]
        quiz = getattr(lec, "quiz", None) if lec.kind == Lecture.Kind.QUIZ else None
        if quiz is not None:
            item["quiz"] = {f: getattr(quiz, f) for f in QUIZ_FIELDS}
            item["quiz"]["questions"] = [
                {"kind": q.kind, "prompt": q.prompt, "explanation": q.explanation, "points": q.points,
                 "case_sensitive": q.case_sensitive, "media_id": str(q.media_id) if q.media_id else None,
                 "options": [{k: getattr(o, k) for k in OPTION_FIELDS} for o in q.options.all()]}
                for q in quiz.questions.all()
            ]  # fmt: skip
        assignment = getattr(lec, "assignment", None) if lec.kind == Lecture.Kind.ASSIGNMENT else None
        if assignment is not None:
            item["assignment"] = {f: getattr(assignment, f) for f in ASSIGNMENT_FIELDS}
            item["assignment"]["attachments"] = [str(a.id) for a in assignment.attachments.all()]
        out.append(item)
    return out


def summarise(content: list[dict]) -> dict:
    kinds: dict[str, int] = {}
    for item in content:
        kinds[item.get("kind", "")] = kinds.get(item.get("kind", ""), 0) + 1
    return {
        "kinds": [{"kind": k, "count": n} for k, n in kinds.items()],
        "otj_min": sum(int(i.get("expected_otj_min") or 0) for i in content),
        "cpd_min": sum(int(i.get("cpd_min") or 0) for i in content),
    }


def save_week(*, section: Section, by, title: str, description: str = "") -> WeekTemplate:
    if section.module_id is None:
        raise ServiceError("not_a_week", "Only a programme's week can be saved as a template.")
    content = _snapshot(section)
    if not content:
        raise ServiceError("empty_week", "This week has no components yet.")
    if len(content) > MAX_COMPONENTS:
        raise ServiceError("week_too_big", f"A template holds up to {MAX_COMPONENTS} components.")
    course = section.version.course
    return WeekTemplate.objects.create(
        title=html.plain(title, 200).strip() or html.plain(section.title, 200),
        description=html.plain(description, 2000).strip(),
        source=html.plain(f"{course.title} › {section.title}", 400),
        content=content,
        summary=summarise(content),
        component_count=len(content),
        created_by=by,
    )


def update_week(
    *, template: WeekTemplate, title: str | None = None, description: str | None = None
) -> WeekTemplate:
    if title is not None:
        clean = html.plain(title, 200).strip()
        if not clean:
            raise ServiceError("missing_title", "Give the template a name.")
        template.title = clean
    if description is not None:
        template.description = html.plain(description, 2000).strip()
    template.save(update_fields=["title", "description", "updated_at"])
    return template


def set_week_archived(*, template: WeekTemplate, archived: bool) -> WeekTemplate:
    template.archived_at = (template.archived_at or timezone.now()) if archived else None
    template.save(update_fields=["archived_at", "updated_at"])
    return template


def _existing_assets(content: list[dict]) -> set[str]:
    """A file or video may have been deleted since the template was saved: those are left out."""
    ids = set()
    for item in content:
        ids.update(x for x in [item.get("video_id")] if x)
        ids.update(r["asset_id"] for r in item.get("resources", []))
        ids.update(q["media_id"] for q in (item.get("quiz") or {}).get("questions", []) if q.get("media_id"))
        ids.update((item.get("assignment") or {}).get("attachments", []))
    return (
        {str(i) for i in MediaAsset.objects.filter(pk__in=ids).values_list("id", flat=True)} if ids else set()
    )


@services.authored
def insert_week(*, template: WeekTemplate, module: Module, title: str = "") -> Section:
    """A NEW week, last in the module of a DRAFT programme, with new lecture keys (learner progress
    is saved against keys, so a copy must never share them). KSB mapping is per programme and is
    not copied."""
    assets = _existing_assets(template.content)
    section = services.add_section(
        version=module.version, module=module, title=html.plain(title, 200).strip() or template.title,
        description=template.description,
    )  # fmt: skip
    for item in template.content:
        fields = {f: item[f] for f in LECTURE_FIELDS if f in item and f not in ("kind", "title")}
        video = item.get("video_id")
        fields["video_id"] = video if video in assets else None
        lec = services.add_lecture(section=section, kind=item["kind"], title=item["title"], **fields)
        LectureResource.objects.bulk_create(
            LectureResource(lecture=lec, asset_id=r["asset_id"], title=r["title"], position=i + 1)
            for i, r in enumerate(item.get("resources", []))
            if r["asset_id"] in assets
        )
        quiz = item.get("quiz")
        if quiz and lec.kind == Lecture.Kind.QUIZ:
            Quiz.objects.filter(lecture=lec).update(**{f: quiz[f] for f in QUIZ_FIELDS if f in quiz})
            new_quiz = Quiz.objects.get(lecture=lec)
            for pos, q in enumerate(quiz.get("questions", []), start=1):
                media = q.get("media_id")
                new_q = QuizQuestion.objects.create(
                    quiz=new_quiz, kind=q["kind"], prompt=q["prompt"], explanation=q.get("explanation", ""),
                    points=q.get("points", 1), position=pos, case_sensitive=q.get("case_sensitive", False),
                    media_id=media if media in assets else None,
                )  # fmt: skip
                QuizOption.objects.bulk_create(
                    QuizOption(question=new_q, position=i + 1, **{k: o[k] for k in OPTION_FIELDS if k in o})
                    for i, o in enumerate(q.get("options", []))
                )
        assignment = item.get("assignment")
        if assignment and lec.kind == Lecture.Kind.ASSIGNMENT:
            a = Assignment.objects.get(lecture=lec)
            for f in ASSIGNMENT_FIELDS:
                if f in assignment:
                    setattr(a, f, assignment[f])
            a.save()
            a.attachments.set([x for x in assignment.get("attachments", []) if x in assets])
    WeekTemplate.objects.filter(pk=template.pk).update(use_count=F("use_count") + 1)
    return section
