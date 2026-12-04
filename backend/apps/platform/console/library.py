"""Curriculum > Library (M33, docs/milestones/M33-curriculum-library.md).

The question bank (programs.build or courses.manage), week templates (programs.build), KSB
standards (their endpoints stay in program_records) and the provider's free short courses
(courses.manage, through /curriculum/catalogue?price=free). Copying into a quiz or a programme
also needs the right to edit that course (studio.editable), and only a draft can change.
"""

from datetime import datetime
from typing import Literal
from uuid import UUID

from django.db import connection
from django.db.models import Q
from django.shortcuts import get_object_or_404
from ninja import Field, Schema

from apps.catalog import library
from apps.catalog.models import (
    BankQuestion,
    Course,
    KsbStandard,
    Module,
    Quiz,
    QuizQuestion,
    Section,
    WeekTemplate,
)
from apps.catalog.studio import editable
from core import cursor as keyset
from core import html
from core.errors import ServiceError
from core.staff_perms import has_perm

from ..services import audit_request
from .common import clamp, router, staff_any
from .delivery import _after

BUILD, MANAGE, COURSES = "programs.build", "cohorts.manage", "courses.manage"
QUESTIONS = (BUILD, COURSES)


def _bank(request) -> None:
    staff_any(request, *QUESTIONS)


def _weeks(request) -> None:
    staff_any(request, BUILD)


def _provider_course(request, course_id) -> None:
    """The Library is the provider's own: copies go to and from its own courses and programmes only,
    never an instructor's or a company's (even for staff who also teach or run a company)."""
    course = editable(request, course_id)
    if course.ownership != Course.Ownership.PLATFORM:
        raise ServiceError("not_found", "Course not found.", status=404)


def _who(u) -> str:
    return (u.full_name or u.email) if u else ""


# ---------------------------------------------------------------- overview
class ConsoleLibraryOverviewOut(Schema):
    """None: the caller can't open that page (the card is hidden)."""

    questions: int | None
    tags: int | None
    week_templates: int | None
    ksb_standards: int | None
    free_courses: int | None


@router.get("/library/overview", response=ConsoleLibraryOverviewOut)
def overview(request):
    from apps.commerce.models import CoursePrice

    staff_any(request, BUILD, MANAGE, COURSES)
    bank = has_perm(request, BUILD) or has_perm(request, COURSES)
    live = BankQuestion.objects.filter(archived_at__isnull=True)
    free = CoursePrice.objects.filter(
        is_free=True, course__ownership="platform", course__deleted_at__isnull=True
    ).exclude(course__kind=Course.Kind.PROGRAM)
    return {
        "questions": live.count() if bank else None,
        "tags": _tag_count() if bank else None,
        "week_templates": WeekTemplate.objects.filter(archived_at__isnull=True).count()
        if has_perm(request, BUILD)
        else None,
        "ksb_standards": KsbStandard.objects.count()
        if (has_perm(request, BUILD) or has_perm(request, MANAGE))
        else None,
        "free_courses": free.count() if has_perm(request, COURSES) else None,
    }


# ---------------------------------------------------------------- question bank
class ConsoleBankOptionIn(Schema):
    body: str = Field("", max_length=1000)
    is_correct: bool = False
    match_text: str = Field("", max_length=1000)
    blank_index: int = Field(0, ge=0, le=20)


class ConsoleBankQuestionIn(Schema):
    kind: str = Field(..., max_length=20)
    prompt: str = Field(..., min_length=1, max_length=5000)
    explanation: str = Field("", max_length=5000)
    points: int = Field(1, ge=1, le=100)
    options: list[ConsoleBankOptionIn] = Field(default_factory=list, max_length=20)
    case_sensitive: bool | None = None  # fill-in-the-blank and short answers; None keeps it
    tags: list[str] = Field(default_factory=list, max_length=50)  # the service keeps the first 12


class ConsoleBankOptionOut(Schema):
    body: str
    is_correct: bool
    match_text: str
    blank_index: int


class ConsoleBankQuestionOut(Schema):
    id: UUID
    kind: str
    prompt: str
    explanation: str
    points: int
    options: list[ConsoleBankOptionOut]
    case_sensitive: bool
    tags: list[str]
    use_count: int
    archived: bool
    created_by: str
    updated_at: datetime


class ConsoleBankPageOut(Schema):
    items: list[ConsoleBankQuestionOut]
    next_cursor: str | None


class ConsoleBankTagOut(Schema):
    tag: str
    count: int


class ConsoleLibraryIdOut(Schema):
    id: UUID


class ConsoleLibraryOkOut(Schema):
    ok: bool


class ConsoleArchiveIn(Schema):
    archived: bool


class ConsoleBankFromQuizIn(Schema):
    question_id: UUID
    tags: list[str] = Field(default_factory=list, max_length=50)  # the service keeps the first 12


class ConsoleBankToQuizIn(Schema):
    quiz_id: UUID
    ids: list[UUID] = Field(..., min_length=1, max_length=50)


class ConsoleBankToQuizOut(Schema):
    added: int


def _question_out(q: BankQuestion) -> dict:
    return {
        "id": q.id, "kind": q.kind, "prompt": q.prompt, "explanation": q.explanation, "points": q.points,
        "options": [{"body": o.get("body", ""), "is_correct": bool(o.get("is_correct")),
                     "match_text": o.get("match_text", ""), "blank_index": int(o.get("blank_index") or 0)}
                    for o in q.options],
        "case_sensitive": q.case_sensitive, "tags": q.tags, "use_count": q.use_count, "archived": q.archived_at is not None,
        "created_by": _who(q.created_by), "updated_at": q.updated_at,
    }  # fmt: skip


def _tag_count() -> int:
    with connection.cursor() as cur:
        cur.execute(
            f"SELECT count(DISTINCT t) FROM {connection.ops.quote_name(BankQuestion._meta.db_table)}, "  # noqa: S608
            "unnest(tags) AS t WHERE archived_at IS NULL"
        )
        return cur.fetchone()[0]


def _tags() -> list[tuple[str, int]]:
    """Every tag in use on live questions, most used first (the bank's filter chips)."""
    with connection.cursor() as cur:
        cur.execute(
            f"SELECT t, count(*) FROM {connection.ops.quote_name(BankQuestion._meta.db_table)}, unnest(tags) AS t "  # noqa: S608 (fixed name)
            "WHERE archived_at IS NULL GROUP BY t ORDER BY count(*) DESC, t LIMIT 200"
        )
        return [(t, n) for t, n in cur.fetchall()]


@router.get("/library/questions", response=ConsoleBankPageOut)
def questions(
    request,
    q: str = "",
    tag: str = "",
    kind: str = "",
    state: Literal["live", "archived"] = "live",
    cursor: str | None = None,
    limit: int = 25,
):
    """Newest first (keyset on the uuid7 id)."""
    _bank(request)
    qs = BankQuestion.objects.select_related("created_by").filter(archived_at__isnull=state == "live")
    needle = html.plain(q, 100).strip()
    if needle:
        qs = qs.filter(Q(prompt__icontains=needle) | Q(tags__contains=[needle.lower()]))
    clean_tag = library.clean_tags([tag])
    if clean_tag:
        qs = qs.filter(tags__contains=clean_tag)
    if kind:
        qs = qs.filter(kind=kind)
    after = _after(cursor, 1, UUID)
    if after:
        qs = qs.filter(id__lt=after[0])
    limit = clamp(limit, 100)
    fetched = list(qs.order_by("-id")[: limit + 1])
    rows = fetched[:limit]
    return {
        "items": [_question_out(x) for x in rows],
        "next_cursor": keyset.encode(rows[-1].id) if len(fetched) > limit else None,
    }


@router.get("/library/questions/tags", response=list[ConsoleBankTagOut])
def question_tags(request):
    _bank(request)
    return [{"tag": t, "count": n} for t, n in _tags()]


def _options(body) -> list[dict]:
    return [o.dict() for o in body.options]


@router.post("/library/questions", response=ConsoleLibraryIdOut)
def create_question(request, body: ConsoleBankQuestionIn):
    _bank(request)
    q = library.create_question(by=request.user, kind=body.kind, prompt=body.prompt, explanation=body.explanation,
                                points=body.points, options=_options(body), tags=body.tags,
                                case_sensitive=bool(body.case_sensitive))  # fmt: skip
    audit_request(request, "library.question_create", "bank_question", q.id, {"kind": q.kind})
    return {"id": q.id}


def _question(question_id) -> BankQuestion:
    return get_object_or_404(BankQuestion, pk=question_id)


@router.put("/library/questions/{question_id}", response=ConsoleLibraryOkOut)
def update_question(request, question_id: UUID, body: ConsoleBankQuestionIn):
    _bank(request)
    q = library.update_question(question=_question(question_id), kind=body.kind, prompt=body.prompt,
                                explanation=body.explanation, points=body.points, options=_options(body),
                                tags=body.tags, case_sensitive=body.case_sensitive)  # fmt: skip
    audit_request(request, "library.question_update", "bank_question", q.id, {})
    return {"ok": True}


@router.post("/library/questions/{question_id}/archive", response=ConsoleLibraryOkOut)
def archive_question(request, question_id: UUID, body: ConsoleArchiveIn):
    _bank(request)
    q = library.set_question_archived(question=_question(question_id), archived=body.archived)
    audit_request(request, "library.question_archive", "bank_question", q.id, {"archived": body.archived})
    return {"ok": True}


@router.post("/library/questions/from-quiz", response=ConsoleLibraryIdOut)
def question_from_quiz(request, body: ConsoleBankFromQuizIn):
    """ "Save to the bank" in the builder: the caller must be able to edit that course."""
    _bank(request)
    source = get_object_or_404(
        QuizQuestion.objects.select_related("quiz__lecture__version"), pk=body.question_id
    )
    _provider_course(request, source.quiz.lecture.version.course_id)
    q = library.question_from_quiz(question=source, by=request.user, tags=body.tags)
    audit_request(
        request, "library.question_create", "bank_question", q.id, {"from_question": str(source.id)}
    )
    return {"id": q.id}


@router.post("/library/questions/add-to-quiz", response=ConsoleBankToQuizOut)
def add_to_quiz(request, body: ConsoleBankToQuizIn):
    """Copies bank questions to the end of a draft quiz the caller may edit."""
    _bank(request)
    quiz = get_object_or_404(Quiz.objects.select_related("lecture__version"), pk=body.quiz_id)
    _provider_course(request, quiz.lecture.version.course_id)
    found = {q.id: q for q in BankQuestion.objects.filter(pk__in=body.ids, archived_at__isnull=True)}
    picked = [found[i] for i in dict.fromkeys(body.ids) if i in found]  # keeps the order the person chose
    if not picked:
        return {"added": 0}
    added = library.add_to_quiz(quiz=quiz, questions=picked)
    audit_request(request, "library.questions_to_quiz", "quiz", quiz.id, {"count": added})
    return {"added": added}


# ---------------------------------------------------------------- week templates
class ConsoleWeekKindOut(Schema):
    kind: str
    count: int


class ConsoleWeekTemplateOut(Schema):
    id: UUID
    title: str
    description: str
    source: str
    component_count: int
    kinds: list[ConsoleWeekKindOut]
    otj_min: int
    cpd_min: int
    use_count: int
    archived: bool
    created_by: str
    updated_at: datetime


class ConsoleWeekTemplatePageOut(Schema):
    items: list[ConsoleWeekTemplateOut]
    next_cursor: str | None


class ConsoleWeekComponentOut(Schema):
    kind: str
    title: str
    duration_sec: int
    expected_otj_min: int
    cpd_min: int
    questions: int  # a quiz's questions (0 for anything else)
    files: int


class ConsoleWeekTemplateDetailOut(ConsoleWeekTemplateOut):
    components: list[ConsoleWeekComponentOut]


class ConsoleWeekTemplateIn(Schema):
    section_id: UUID
    title: str = Field("", max_length=200)
    description: str = Field("", max_length=2000)


class ConsoleWeekTemplatePatch(Schema):
    title: str | None = Field(None, max_length=200)
    description: str | None = Field(None, max_length=2000)


class ConsoleWeekInsertIn(Schema):
    module_id: UUID
    title: str = Field("", max_length=200)


class ConsoleWeekInsertOut(Schema):
    section_id: UUID
    components: int


def _template_out(t: WeekTemplate) -> dict:
    s = t.summary or {}
    return {
        "id": t.id, "title": t.title, "description": t.description, "source": t.source,
        "component_count": t.component_count, "kinds": s.get("kinds", []),
        "otj_min": int(s.get("otj_min") or 0), "cpd_min": int(s.get("cpd_min") or 0),
        "use_count": t.use_count, "archived": t.archived_at is not None, "created_by": _who(t.created_by),
        "updated_at": t.updated_at,
    }  # fmt: skip


@router.get("/library/week-templates", response=ConsoleWeekTemplatePageOut)
def week_templates(
    request,
    q: str = "",
    state: Literal["live", "archived"] = "live",
    cursor: str | None = None,
    limit: int = 25,
):
    """By name (keyset on title, id)."""
    _weeks(request)
    qs = (
        WeekTemplate.objects.select_related("created_by")
        .defer("content")
        .filter(archived_at__isnull=state == "live")
    )
    needle = html.plain(q, 100).strip()
    if needle:
        qs = qs.filter(Q(title__icontains=needle) | Q(source__icontains=needle))
    after = _after(cursor, 2, str)
    if after:
        qs = qs.filter(Q(title__gt=after[0]) | Q(title=after[0], id__gt=after[1]))
    limit = clamp(limit, 100)
    fetched = list(qs.order_by("title", "id")[: limit + 1])
    rows = fetched[:limit]
    return {
        "items": [_template_out(t) for t in rows],
        "next_cursor": keyset.encode(rows[-1].title, rows[-1].id) if len(fetched) > limit else None,
    }


def _template(template_id) -> WeekTemplate:
    return get_object_or_404(WeekTemplate.objects.select_related("created_by"), pk=template_id)


@router.get("/library/week-templates/{template_id}", response=ConsoleWeekTemplateDetailOut)
def week_template(request, template_id: UUID):
    _weeks(request)
    t = _template(template_id)
    components = [
        {"kind": i.get("kind", ""), "title": i.get("title", ""), "duration_sec": int(i.get("duration_sec") or 0),
         "expected_otj_min": int(i.get("expected_otj_min") or 0), "cpd_min": int(i.get("cpd_min") or 0),
         "questions": len((i.get("quiz") or {}).get("questions", [])), "files": len(i.get("resources", []))}
        for i in t.content
    ]  # fmt: skip
    return {**_template_out(t), "components": components}


@router.post("/library/week-templates", response=ConsoleLibraryIdOut)
def save_week_template(request, body: ConsoleWeekTemplateIn):
    """ "Save as a week template" in the builder: any version of a programme the caller may edit."""
    _weeks(request)
    section = get_object_or_404(Section.objects.select_related("version__course"), pk=body.section_id)
    _provider_course(request, section.version.course_id)
    t = library.save_week(section=section, by=request.user, title=body.title, description=body.description)
    audit_request(request, "library.week_save", "week_template", t.id, {"section": str(section.id)})
    return {"id": t.id}


@router.patch("/library/week-templates/{template_id}", response=ConsoleLibraryOkOut)
def update_week_template(request, template_id: UUID, body: ConsoleWeekTemplatePatch):
    _weeks(request)
    t = library.update_week(template=_template(template_id), title=body.title, description=body.description)
    audit_request(request, "library.week_update", "week_template", t.id, {})
    return {"ok": True}


@router.post("/library/week-templates/{template_id}/archive", response=ConsoleLibraryOkOut)
def archive_week_template(request, template_id: UUID, body: ConsoleArchiveIn):
    _weeks(request)
    t = library.set_week_archived(template=_template(template_id), archived=body.archived)
    audit_request(request, "library.week_archive", "week_template", t.id, {"archived": body.archived})
    return {"ok": True}


@router.post("/library/week-templates/{template_id}/insert", response=ConsoleWeekInsertOut)
def insert_week_template(request, template_id: UUID, body: ConsoleWeekInsertIn):
    """Adds the template as a new week, last in a module of a draft programme."""
    _weeks(request)
    t = _template(template_id)
    if t.archived_at is not None:
        raise ServiceError("archived", "Restore this template before using it.")
    module = get_object_or_404(Module.objects.select_related("version__course"), pk=body.module_id)
    _provider_course(request, module.version.course_id)
    section = library.insert_week(template=t, module=module, title=body.title)
    audit_request(request, "library.week_insert", "week_template", t.id,
                  {"module": str(module.id), "section": str(section.id)})  # fmt: skip
    return {"section_id": section.id, "components": section.lectures.count()}
