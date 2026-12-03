"""Curriculum Home and Programmes and courses (M30, docs/milestones/M30-curriculum-home-and-catalogue.md).

Home lists what needs a curriculum person today, from data that already exists, and only the
lines whose page the caller can open (R11). The hub is one list of what the provider teaches:
programmes and its own short courses (ownership "platform"), never instructor or company courses.
"""

from datetime import datetime, timedelta
from typing import Literal
from uuid import UUID

from django.db.models import Count, Exists, OuterRef, Q
from django.utils import timezone
from ninja import Schema

from apps.catalog.models import ComponentKsb, Course, CourseVersion, KsbItem, Lecture
from apps.delivery.models import Cohort, Group, LiveSession, ProgramSetting
from core import cursor as keyset
from core import html
from core.staff_perms import has_perm

from .common import clamp, router, staff_any

BUILD, MANAGE, COURSES = "programs.build", "cohorts.manage", "courses.manage"
ENTRY = (BUILD, MANAGE, COURSES, "seats.approve_swap", "companies.manage")
SOON_DAYS = 28
LINES = 8  # attention lines per kind (the page links to the full list)
OPEN_COHORTS = (Cohort.Status.PLANNED, Cohort.Status.OPEN, Cohort.Status.RUNNING)


def _ours():
    """What the provider teaches: programmes, and its own (platform) short courses."""
    return Course.objects.filter(deleted_at__isnull=True).filter(
        Q(kind=Course.Kind.PROGRAM) | Q(ownership="platform")
    )


def _changed():
    """A draft (or sent-back) version beside the live one: changes not yet published."""
    return CourseVersion.objects.filter(course=OuterRef("pk"), status__in=["draft", "changes_requested"])


def _in_review():
    return CourseVersion.objects.filter(course=OuterRef("pk"), status="in_review")


def _day(d) -> str:
    return f"{d.day} {d:%b %Y}"  # "3 Feb 2027" (strftime's %-d isn't portable)


# ---------------------------------------------------------------- Home
class ConsoleCurriculumFiguresOut(Schema):
    programmes: int | None
    programmes_published: int | None
    courses: int | None
    courses_published: int | None
    cohorts_running: int | None
    learners_on_programmes: int | None


class ConsoleCurriculumAttentionOut(Schema):
    kind: Literal[
        "no_tutor",
        "no_timetable",
        "unpublished",
        "ksb_gaps",
        "hours",
        "seat_swaps",
        "approvals",
        "live_training",
    ]
    title: str
    detail: str
    url: str  # a real frontend route
    count: int  # 1 for a single thing; the waiting total for a queue
    tone: Literal["danger", "warning", "info"]


class ConsoleCurriculumLinksOut(Schema):
    catalogue: bool  # Programmes and courses (a seat-swap or companies-only person can't open it)
    new_programme: bool
    new_course: bool
    certificates: bool
    workshops: bool
    hours: bool
    seat_swaps: bool
    live_training: bool
    closures: bool  # closures and bank holidays (until the Delivery hub, M31)


class ConsoleCurriculumHomeOut(Schema):
    figures: ConsoleCurriculumFiguresOut
    attention: list[ConsoleCurriculumAttentionOut]
    links: ConsoleCurriculumLinksOut


def _cohort_lines(today) -> list[dict]:
    out = []
    groups = (
        Group.objects.filter(status=Group.Status.ACTIVE, tutor__isnull=True, cohort__status__in=OPEN_COHORTS)
        .select_related("cohort__program")
        .order_by("cohort__start_date", "name")[:LINES]
    )
    for g in groups:
        out.append({
            "kind": "no_tutor", "title": f"{g.name} has no tutor",
            "detail": f"{g.cohort.program.title} · {g.cohort.name}", "url": f"/curriculum/cohorts/{g.cohort_id}",
            "count": 1, "tone": "danger" if g.cohort.start_date <= today + timedelta(days=SOON_DAYS) else "warning",
        })  # fmt: skip
    planned = LiveSession.objects.filter(group__cohort=OuterRef("pk"))
    bare = (
        Cohort.objects.filter(status__in=OPEN_COHORTS, start_date__lte=today + timedelta(days=SOON_DAYS))
        .exclude(Exists(planned))
        .select_related("program")
        .order_by("start_date")[:LINES]
    )
    for c in bare:
        started = c.start_date <= today
        out.append({
            "kind": "no_timetable", "title": f"{c.program.title} · {c.name} has no sessions planned",
            "detail": f"{'Started' if started else 'Starts'} {_day(c.start_date)}",
            "url": f"/curriculum/cohorts/{c.id}", "count": 1, "tone": "danger" if started else "warning",
        })  # fmt: skip
    return out


def _build_lines(request) -> list[dict]:
    kinds = []
    if has_perm(request, BUILD):
        kinds.append(Q(kind=Course.Kind.PROGRAM))
    if has_perm(request, COURSES):
        kinds.append(Q(ownership="platform") & ~Q(kind=Course.Kind.PROGRAM))
    if not kinds:
        return []
    which = kinds[0] if len(kinds) == 1 else kinds[0] | kinds[1]
    rows = (
        _ours()
        .filter(which, live_version__isnull=False)
        .filter(Exists(_changed()))
        .order_by("-updated_at")[:LINES]
    )
    return [
        {"kind": "unpublished", "title": f"{c.title} has unpublished changes",
         "detail": "Programme" if c.kind == Course.Kind.PROGRAM else "Short course",
         "url": f"/curriculum/build/{c.id}/publish", "count": 1, "tone": "info"}
        for c in rows
    ]  # fmt: skip


def ksb_coverage() -> list[dict]:
    """Every programme linked to a KSB standard: its setting, the standard's item ids and the ids
    mapped to a component. Counted the way the KSB tab counts them (ksb_import.program_components):
    only components of each programme's newest version, so a mapping left on a removed component
    doesn't count. 5 queries. Curriculum Home's gap lines and Quality's KSB coverage (M34) share it."""
    settings = list(
        ProgramSetting.objects.filter(
            ksb_standard__isnull=False, program__deleted_at__isnull=True
        ).select_related("program", "ksb_standard")
    )
    if not settings:
        return []
    programme_ids = [s.program_id for s in settings]
    newest: dict = {}
    for course_id, version_id in (
        CourseVersion.objects.filter(course_id__in=programme_ids)
        .order_by("course_id", "-created_at")
        .values_list("course_id", "id")
    ):
        newest.setdefault(course_id, version_id)
    keys: dict = {}
    for version_id, key in Lecture.objects.filter(version_id__in=newest.values()).values_list(
        "version_id", "lecture_key"
    ):
        keys.setdefault(version_id, set()).add(key)
    items: dict = {}
    for standard_id, item_id in KsbItem.objects.filter(
        standard_id__in={s.ksb_standard_id for s in settings}
    ).values_list("standard_id", "id"):
        items.setdefault(standard_id, set()).add(item_id)
    mapped: dict = {}
    for program_id, key, item_id in ComponentKsb.objects.filter(program_id__in=programme_ids).values_list(
        "program_id", "lecture_key", "item_id"
    ):
        if key in keys.get(newest.get(program_id), set()):
            mapped.setdefault(program_id, set()).add(item_id)
    return [
        {
            "setting": s,
            "items": items.get(s.ksb_standard_id, set()),
            "mapped": mapped.get(s.program_id, set()),
        }
        for s in settings
    ]


def _ksb_lines() -> list[dict]:
    """Programmes linked to a KSB standard with items no component evidences."""
    out = []
    for row in ksb_coverage():
        s, standard = row["setting"], row["items"]
        # only items of the programme's current standard count (a mapping to an old one doesn't)
        gaps = len(standard - row["mapped"])
        if gaps:
            out.append({
                "kind": "ksb_gaps", "title": f"{s.program.title}: {gaps} KSB{'s' if gaps != 1 else ''} not covered",
                "detail": f"{len(standard) - gaps} of {len(standard)} mapped to a component",
                "url": f"/curriculum/programs/{s.program_id}?tab=ksbs", "count": gaps, "tone": "warning",
            })  # fmt: skip
    return sorted(out, key=lambda r: -r["count"])[:LINES]


def _queue_lines(request) -> list[dict]:
    """The waiting totals the sidebar badges show (search.nav_counts), counted here only for the
    queues this person can open."""
    from apps.catalog.models import CertificateTemplate
    from apps.corporate.models import SeatSwapRequest, TrainingRequest

    from .search import _otj_pending

    queues = [
        ("hours", "Hours to approve", "Off-the-job hours learners logged", "/curriculum/hours", MANAGE,
         lambda: _otj_pending(request)),
        ("seat_swaps", "Seat swaps to decide", "Companies asked to move a learner", "/curriculum/seat-swaps",
         "seats.approve_swap",
         lambda: SeatSwapRequest.objects.filter(status=SeatSwapRequest.Status.PENDING_PROVIDER).count()),
        ("approvals", "Course approvals", "Marketplace courses and certificates waiting for review",
         "/curriculum/approvals", COURSES,
         lambda: CourseVersion.objects.filter(status="in_review").count()
         + CertificateTemplate.objects.filter(status="pending").count()),
        ("live_training", "Live training requests", "Companies asked for short-course training",
         "/curriculum/live-training", "companies.manage",
         lambda: TrainingRequest.objects.filter(
             status__in=[TrainingRequest.Status.SUBMITTED, TrainingRequest.Status.UNDER_REVIEW]).count()),
    ]  # fmt: skip
    out = []
    for kind, title, detail, url, code, count in queues:
        if has_perm(request, code) and (n := count()):
            out.append(
                {"kind": kind, "title": title, "detail": detail, "url": url, "count": n, "tone": "info"}
            )
    return out


@router.get("/curriculum/home", response=ConsoleCurriculumHomeOut)
def curriculum_home(request):
    from apps.learning.models import Enrollment, holds_place

    staff_any(request, *ENTRY)
    today = timezone.localdate()
    see_programmes = has_perm(request, BUILD) or has_perm(request, MANAGE)
    see_courses = has_perm(request, COURSES)
    figures: dict = dict.fromkeys(ConsoleCurriculumFiguresOut.model_fields)
    if see_programmes:
        p = (
            _ours()
            .filter(kind=Course.Kind.PROGRAM)
            .aggregate(n=Count("id"), live=Count("id", filter=Q(live_version__isnull=False)))
        )
        figures["programmes"], figures["programmes_published"] = p["n"], p["live"]
        figures["cohorts_running"] = Cohort.objects.filter(status=Cohort.Status.RUNNING).count()
        figures["learners_on_programmes"] = Enrollment.objects.filter(
            holds_place(), cohort__status=Cohort.Status.RUNNING
        ).count()
    if see_courses:
        c = (
            _ours()
            .exclude(kind=Course.Kind.PROGRAM)
            .aggregate(n=Count("id"), live=Count("id", filter=Q(live_version__isnull=False)))
        )
        figures["courses"], figures["courses_published"] = c["n"], c["live"]

    attention: list[dict] = []
    if has_perm(request, MANAGE):
        attention += _cohort_lines(today)
    attention += _build_lines(request)
    if has_perm(request, BUILD):
        attention += _ksb_lines()
    attention += _queue_lines(request)
    order = {"danger": 0, "warning": 1, "info": 2}
    attention.sort(key=lambda a: order[a["tone"]])
    return {
        "figures": figures,
        "attention": attention,
        "links": {
            "catalogue": see_programmes or see_courses,
            "new_programme": has_perm(request, BUILD),
            "new_course": see_courses,
            "certificates": see_courses,
            "workshops": has_perm(request, MANAGE),
            "hours": has_perm(request, MANAGE),
            "seat_swaps": has_perm(request, "seats.approve_swap"),
            "live_training": has_perm(request, "companies.manage"),
            "closures": see_programmes,
        },
    }


# ---------------------------------------------------------------- Programmes and courses
class ConsoleCatalogueRowOut(Schema):
    id: UUID
    kind: Literal["program", "course"]
    title: str
    slug: str
    thumbnail_url: str
    status: Literal["draft", "in_review", "published", "unlisted", "archived"]
    unpublished_changes: bool
    cohorts_running: int  # programmes only (0 for a course)
    learners: int  # learners holding a place (the same rule as Home's figure)
    updated_at: datetime
    url: str  # where the row opens: a programme's page, or the course builder


class ConsoleCatalogueCountsOut(Schema):
    programmes: int | None
    courses: int | None


class ConsoleCataloguePageOut(Schema):
    items: list[ConsoleCatalogueRowOut]
    next_cursor: str | None
    counts: ConsoleCatalogueCountsOut
    can_create_programme: bool
    can_create_course: bool


@router.get("/curriculum/catalogue", response=ConsoleCataloguePageOut)
def catalogue(
    request,
    q: str = "",
    kind: Literal["", "program", "course"] = "",
    status: Literal["", "draft", "in_review", "published", "unlisted", "archived"] = "",
    price: Literal["", "free"] = "",
    cursor: str | None = None,
    limit: int = 25,
):
    """Keyset by (title, id). Programmes for programs.build or cohorts.manage; the provider's
    short courses for courses.manage. `price=free` (M33, Library > Free courses): the provider's
    free short courses."""
    from apps.learning.models import Enrollment, holds_place

    staff_any(request, BUILD, MANAGE, COURSES)
    see_programmes = has_perm(request, BUILD) or has_perm(request, MANAGE)
    see_courses = has_perm(request, COURSES)
    is_programme = Q(kind=Course.Kind.PROGRAM)
    is_course = Q(ownership="platform") & ~Q(kind=Course.Kind.PROGRAM)
    allowed = (is_programme if see_programmes else Q(pk__in=[])) | (
        is_course if see_courses else Q(pk__in=[])
    )
    base = _ours().filter(allowed)
    counts = base.aggregate(p=Count("id", filter=is_programme), c=Count("id", filter=is_course))
    qs = base
    if kind == "program":
        qs = qs.filter(is_programme)
    elif kind == "course":
        qs = qs.filter(is_course)
    if status == "in_review":
        qs = qs.filter(Exists(_in_review()))
    elif status == "draft":
        qs = qs.filter(status="draft").exclude(Exists(_in_review()))
    elif status == "published":  # live, and nothing waiting for review (that row reads "In review")
        qs = qs.filter(status="published").exclude(Exists(_in_review()))
    elif status:
        qs = qs.filter(status=status)
    if price == "free":
        qs = qs.filter(is_course, price__is_free=True)
    needle = html.plain(q, 100).strip()
    if needle:
        qs = qs.filter(title__icontains=needle)
    after = keyset.decode(cursor, 2)
    if after:
        qs = qs.filter(Q(title__gt=after[0]) | Q(title=after[0], id__gt=after[1]))
    limit = clamp(limit, 100)
    annotated = qs.annotate(changed=Exists(_changed()), reviewing=Exists(_in_review()))
    fetched = list(annotated.order_by("title", "id")[: limit + 1])
    rows = fetched[:limit]
    ids = [c.id for c in rows]
    running = dict(
        Cohort.objects.filter(program_id__in=ids, status=Cohort.Status.RUNNING)
        .values("program_id")
        .annotate(n=Count("id"))
        .values_list("program_id", "n")
    )
    learners = dict(
        Enrollment.objects.filter(holds_place(), course_id__in=ids)
        .values("course_id")
        .annotate(n=Count("id"))
        .values_list("course_id", "n")
    )
    items = []
    for c in rows:
        programme = c.kind == Course.Kind.PROGRAM
        items.append({
            "id": c.id, "kind": "program" if programme else "course", "title": c.title, "slug": c.slug,
            "thumbnail_url": c.thumbnail_url, "status": "in_review" if c.reviewing else c.status,
            "unpublished_changes": bool(c.changed and c.live_version_id), "cohorts_running": running.get(c.id, 0),
            "learners": learners.get(c.id, 0), "updated_at": c.updated_at,
            "url": f"/curriculum/programs/{c.id}" if programme else f"/curriculum/build/{c.id}",
        })  # fmt: skip
    return {
        "items": items,
        "next_cursor": keyset.encode(rows[-1].title, rows[-1].id) if len(fetched) > limit else None,
        "counts": {
            "programmes": counts["p"] if see_programmes else None,
            "courses": counts["c"] if see_courses else None,
        },
        "can_create_programme": has_perm(request, BUILD),
        "can_create_course": see_courses,
    }
