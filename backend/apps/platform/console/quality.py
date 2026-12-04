"""Curriculum > Quality (M34, docs/milestones/M34-curriculum-quality.md).

KSB coverage and quality checks for programme builders and cohort managers; published content and
version history follow the catalogue's rules (programmes for builders and cohort managers, the
provider's short courses for courses.manage); curriculum reports need reports.view. Course
approvals keep their own endpoints (approvals.py, courses.manage) and only moved menu.
Forms are written by builders (programs.build), who also sign checks off.
"""

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from django.db.models import Count, Exists, F, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Field, Schema

from apps.catalog.models import CertificateTemplate, Course, CourseVersion, KsbItem, Module
from apps.delivery.models import Cohort, Group, LiveSession
from apps.quality import services
from apps.quality.models import CheckTemplate, QualityAction, QualityCheck
from core import cursor as keyset
from core import html
from core.staff_perms import has_perm, require_perm
from core.tenancy import tenant_context

from ..services import audit_request
from .common import clamp, router, staff_any
from .curriculum import _changed, _in_review, _ours, ksb_coverage
from .delivery import _after

BUILD, MANAGE, COURSES, REPORTS = "programs.build", "cohorts.manage", "courses.manage", "reports.view"


def _reader(request) -> None:
    staff_any(request, BUILD, MANAGE)


def _who(u) -> str:
    return (u.full_name or u.email) if u else ""


def _can_read(request) -> bool:
    return has_perm(request, BUILD) or has_perm(request, MANAGE)


def _content_scope(request) -> Q:
    """The catalogue's rule (curriculum.catalogue): programmes for builders and cohort managers,
    the provider's short courses for courses.manage."""
    programmes = Q(kind=Course.Kind.PROGRAM) if _can_read(request) else Q(pk__in=[])
    courses = (
        (Q(ownership="platform") & ~Q(kind=Course.Kind.PROGRAM))
        if has_perm(request, COURSES)
        else Q(pk__in=[])
    )
    return programmes | courses


# ---------------------------------------------------------------- overview
class ConsoleQualityChecksFigOut(Schema):
    in_progress: int
    to_sign_off: int
    actions_open: int
    actions_overdue: int


class ConsoleQualityOverviewOut(Schema):
    """None: the caller can't open that page (its card is hidden)."""

    ksb_programmes: int | None  # programmes linked to a standard
    ksb_programmes_with_gaps: int | None
    unpublished_changes: int | None
    approvals_waiting: int | None
    cohorts_running: int | None
    checks: ConsoleQualityChecksFigOut | None


@router.get("/quality/overview", response=ConsoleQualityOverviewOut)
def overview(request):
    staff_any(request, BUILD, MANAGE, COURSES, REPORTS)
    read = _can_read(request)
    coverage = ksb_coverage() if read else []
    scope = _content_scope(request)
    content = has_perm(request, COURSES) or read
    checks = None
    if read:
        today = timezone.localdate()
        open_actions = QualityAction.objects.filter(done_at__isnull=True)
        checks = {
            "in_progress": QualityCheck.objects.filter(status=QualityCheck.Status.IN_PROGRESS).count(),
            "to_sign_off": QualityCheck.objects.filter(status=QualityCheck.Status.COMPLETED).count(),
            "actions_open": open_actions.count(),
            "actions_overdue": open_actions.filter(due_on__lt=today).count(),
        }
    return {
        "ksb_programmes": len(coverage) if read else None,
        "ksb_programmes_with_gaps": sum(1 for r in coverage if r["items"] - r["mapped"]) if read else None,
        "unpublished_changes": _ours()
        .filter(scope, live_version__isnull=False)
        .filter(Exists(_changed()))
        .count()
        if content
        else None,
        # the same count as the sidebar badge and Curriculum home: courses and certificates
        "approvals_waiting": CourseVersion.objects.filter(status=CourseVersion.Status.IN_REVIEW).count()
        + CertificateTemplate.objects.filter(status="pending").count()
        if has_perm(request, COURSES)
        else None,
        "cohorts_running": Cohort.objects.filter(status=Cohort.Status.RUNNING).count()
        if has_perm(request, REPORTS)
        else None,
        "checks": checks,
    }


# ---------------------------------------------------------------- KSB coverage
class ConsoleKsbGapOut(Schema):
    id: UUID
    code: str
    kind: str
    text: str


class ConsoleKsbCoverageRowOut(Schema):
    programme_id: UUID
    programme: str
    standard_code: str
    standard_title: str
    total: int
    mapped: int
    gaps: list[ConsoleKsbGapOut]


class ConsoleKsbCoverageOut(Schema):
    items: list[ConsoleKsbCoverageRowOut]
    without_standard: int  # programmes with no standard yet (nothing to cover)


@router.get("/quality/ksb-coverage", response=ConsoleKsbCoverageOut)
def ksb_coverage_report(request):
    """Every programme linked to a standard, the KSBs no component evidences listed by code. Gaps
    first, then by title. 6 queries."""
    _reader(request)
    rows = ksb_coverage()
    gap_ids = set().union(*(r["items"] - r["mapped"] for r in rows)) if rows else set()
    details = {i.id: i for i in KsbItem.objects.filter(pk__in=gap_ids).order_by("kind", "code")}
    items = []
    for r in rows:
        s = r["setting"]
        gaps = sorted(
            (details[i] for i in r["items"] - r["mapped"] if i in details), key=lambda i: (i.kind, i.code)
        )
        items.append({
            "programme_id": s.program_id, "programme": s.program.title, "standard_code": s.ksb_standard.code,
            "standard_title": s.ksb_standard.title, "total": len(r["items"]), "mapped": len(r["items"] & r["mapped"]),
            "gaps": [{"id": g.id, "code": g.code, "kind": g.kind, "text": g.text} for g in gaps],
        })  # fmt: skip
    items.sort(key=lambda x: (-len(x["gaps"]), x["programme"]))
    linked = {r["setting"].program_id for r in rows}
    without = (
        Course.objects.filter(kind=Course.Kind.PROGRAM, deleted_at__isnull=True)
        .exclude(pk__in=linked)
        .count()
    )
    return {"items": items, "without_standard": without}


# ---------------------------------------------------------------- published content
class ConsoleQualityContentRowOut(Schema):
    id: UUID
    kind: Literal["program", "course"]
    title: str
    status: str
    live_number: int | None
    published_at: datetime | None
    pending: Literal["draft", "in_review", "changes_requested"] | None  # a newer version in the works
    versions: int


class ConsoleQualityContentPageOut(Schema):
    items: list[ConsoleQualityContentRowOut]
    next_cursor: str | None


@router.get("/quality/content", response=ConsoleQualityContentPageOut)
def content(
    request,
    q: str = "",
    kind: Literal["", "program", "course"] = "",
    state: Literal["", "changes", "in_review", "never"] = "",
    cursor: str | None = None,
    limit: int = 25,
):
    """What is live, from which version, and what is waiting. Keyset by (title, id)."""
    staff_any(request, BUILD, MANAGE, COURSES)
    qs = _ours().filter(_content_scope(request)).select_related("live_version")
    if kind == "program":
        qs = qs.filter(kind=Course.Kind.PROGRAM)
    elif kind == "course":
        qs = qs.exclude(kind=Course.Kind.PROGRAM)
    if state == "changes":
        qs = qs.filter(live_version__isnull=False).filter(Exists(_changed()))
    elif state == "in_review":
        qs = qs.filter(Exists(_in_review()))
    elif state == "never":
        qs = qs.filter(live_version__isnull=True)
    needle = html.plain(q, 100).strip()
    if needle:
        qs = qs.filter(title__icontains=needle)
    if after := _after(cursor, 2, str):
        qs = qs.filter(Q(title__gt=after[0]) | Q(title=after[0], id__gt=after[1]))
    limit = clamp(limit, 100)
    fetched = list(qs.annotate(n_versions=Count("versions")).order_by("title", "id")[: limit + 1])
    rows = fetched[:limit]
    pending = {}
    for course_id, status in (
        CourseVersion.objects.filter(
            course_id__in=[c.id for c in rows], status__in=["draft", "in_review", "changes_requested"]
        )
        .order_by("course_id", "-number")
        .values_list("course_id", "status")
    ):
        pending.setdefault(course_id, status)
    items = []
    for c in rows:
        live = c.live_version
        items.append({
            "id": c.id, "kind": "program" if c.kind == Course.Kind.PROGRAM else "course", "title": c.title,
            "status": c.status, "live_number": live.number if live else None,
            "published_at": live.published_at if live else None, "pending": pending.get(c.id),
            "versions": c.n_versions,
        })  # fmt: skip
    return {
        "items": items,
        "next_cursor": keyset.encode(rows[-1].title, rows[-1].id) if len(fetched) > limit else None,
    }


class ConsoleQualityVersionOut(Schema):
    id: UUID
    number: int
    status: str
    change_summary: str
    is_major_change: bool
    requires_recompletion: bool
    submitted_by: str
    submitted_at: datetime | None
    reviewed_by: str
    reviewed_at: datetime | None
    review_notes: str
    published_at: datetime | None
    created_at: datetime


class ConsoleQualityVersionsOut(Schema):
    id: UUID
    title: str
    kind: Literal["program", "course"]
    url: str  # where it is built
    versions: list[ConsoleQualityVersionOut]


@router.get("/quality/content/{course_id}/versions", response=ConsoleQualityVersionsOut)
def versions(request, course_id: UUID):
    """Every version, newest first: who sent it, who reviewed it, when it went live, what changed."""
    staff_any(request, BUILD, MANAGE, COURSES)
    c = get_object_or_404(_ours().filter(_content_scope(request)), pk=course_id)
    rows = (
        CourseVersion.objects.filter(course=c)
        .select_related("submitted_by", "reviewed_by")
        .order_by("-number")
    )
    programme = c.kind == Course.Kind.PROGRAM
    return {
        "id": c.id, "title": c.title, "kind": "program" if programme else "course",
        "url": f"/curriculum/programs/{c.id}" if programme else f"/curriculum/build/{c.id}",
        "versions": [
            {"id": v.id, "number": v.number, "status": v.status, "change_summary": v.change_summary,
             "is_major_change": v.is_major_change, "requires_recompletion": v.requires_recompletion,
             "submitted_by": _who(v.submitted_by), "submitted_at": v.submitted_at, "reviewed_by": _who(v.reviewed_by),
             "reviewed_at": v.reviewed_at, "review_notes": v.review_notes, "published_at": v.published_at,
             "created_at": v.created_at}
            for v in rows
        ],
    }  # fmt: skip


# ---------------------------------------------------------------- curriculum reports
class ConsoleQualityOtjOut(Schema):
    on_track: int
    behind: int
    at_risk: int
    no_target: int


class ConsoleQualityCohortRowOut(Schema):
    id: UUID
    name: str
    programme_id: UUID
    programme: str
    status: str
    start_date: date
    end_date: date | None
    learners: int
    completed: int
    avg_progress_pct: float | None
    otj: ConsoleQualityOtjOut
    sessions_held: int
    attendance_pct: float | None  # attended of held, across learners in a group; None before any session


class ConsoleQualityCohortPageOut(Schema):
    items: list[ConsoleQualityCohortRowOut]
    next_cursor: str | None


CURRENT = (Cohort.Status.PLANNED, Cohort.Status.OPEN, Cohort.Status.RUNNING)


@router.get("/quality/reports/cohorts", response=ConsoleQualityCohortPageOut)
def cohort_report(
    request,
    programme_id: UUID | None = None,
    status: Literal["", "current", "planned", "open", "running", "finished", "cancelled"] = "current",
    cursor: str | None = None,
    limit: int = 20,
):
    """One row per cohort: learners holding a place, completion, average progress, OTJ against the
    target (as the learner's record counts it) and attendance. A fixed number of queries per page
    plus each cohort's schedule (cached)."""
    from apps.delivery import selectors as delivery
    from apps.delivery.models import ProgramSetting
    from apps.learning import live
    from apps.learning.models import Enrollment, OtjEntry, SessionAttendance, holds_place
    from apps.learning.records import otj_summary

    staff_any(request, REPORTS)
    qs = Cohort.objects.select_related("program")
    if programme_id:
        qs = qs.filter(program_id=programme_id)
    if status == "current":
        qs = qs.filter(status__in=CURRENT)
    elif status:
        qs = qs.filter(status=status)
    if after := _after(cursor, 2, date.fromisoformat):
        qs = qs.filter(Q(start_date__gt=after[0]) | Q(start_date=after[0], id__gt=after[1]))
    limit = clamp(limit, 50)
    fetched = list(qs.order_by("start_date", "id")[: limit + 1])
    cohorts = fetched[:limit]
    ids = [c.id for c in cohorts]
    now = timezone.now()
    with tenant_context(user_id=request.user.id, staff=True):
        enrolments = list(
            Enrollment.objects.filter(holds_place(), cohort_id__in=ids).only(
                "id", "cohort_id", "group_id", "course_id", "progress_pct", "completed_at", "enrolled_at"
            )
        )
        e_ids = [e.id for e in enrolments]
        held: dict = {}
        for group_id, n in (
            LiveSession.objects.filter(
                group__cohort_id__in=ids, status=LiveSession.Status.SCHEDULED, starts_at__lt=now
            )
            .values("group_id")
            .annotate(n=Count("id"))
            .values_list("group_id", "n")
        ):
            held[group_id] = n
        attended = dict(
            SessionAttendance.objects.filter(
                enrollment_id__in=e_ids, minutes__gte=live.present_min(), session__starts_at__lt=now,
                session__status=LiveSession.Status.SCHEDULED, session__group_id=F("enrollment__group_id"),
            )
            .values("enrollment_id")
            .annotate(n=Count("id"))
            .values_list("enrollment_id", "n")
        )  # fmt: skip
        otj: dict = {}
        for r in (
            OtjEntry.objects.filter(enrollment_id__in=e_ids)
            .values("enrollment_id", "status")
            .annotate(m=Sum("minutes"))
        ):
            otj.setdefault(r["enrollment_id"], {})[r["status"]] = r["m"]
        pids = {c.program_id for c in cohorts}
        programme_settings = {s.program_id: s for s in ProgramSetting.objects.filter(program_id__in=pids)}
        for pid in pids - programme_settings.keys():
            programme_settings[pid] = ProgramSetting(program_id=pid)  # the defaults, unsaved
        by_cohort: dict = {}
        for e in enrolments:
            by_cohort.setdefault(e.cohort_id, []).append(e)
        items = []
        for c in cohorts:
            mine = by_cohort.get(c.id, [])
            s = programme_settings[c.program_id]
            counts = {"on_track": 0, "behind": 0, "at_risk": 0, "no_target": 0}
            weeks = None
            if s.otj_target_mode != "none" and s.otj_target_value and mine:
                weeks = [w for m in delivery.schedule(c).modules for w in m.weeks]
            for e in mine:
                e.cohort, e.course = c, c.program
                rag = otj_summary(e, by_status=otj.get(e.id, {}), program_setting=s, weeks=weeks or [])["rag"]
                counts[rag or "no_target"] += 1
            grouped = [e for e in mine if e.group_id]
            held_total = sum(held.get(e.group_id, 0) for e in grouped)
            items.append({
                "id": c.id, "name": c.name, "programme_id": c.program_id, "programme": c.program.title,
                "status": c.status, "start_date": c.start_date, "end_date": c.end_date, "learners": len(mine),
                "completed": sum(1 for e in mine if e.completed_at),
                "avg_progress_pct": round(sum(float(e.progress_pct) for e in mine) / len(mine), 1) if mine else None,
                "otj": counts, "sessions_held": sum(n for g, n in held.items() if g in {e.group_id for e in mine}),
                "attendance_pct": round(100 * sum(attended.get(e.id, 0) for e in grouped) / held_total, 1)
                if held_total else None,
            })  # fmt: skip
    last = cohorts[-1] if cohorts else None
    return {
        "items": items,
        "next_cursor": keyset.encode(last.start_date.isoformat(), last.id) if len(fetched) > limit else None,
    }


# ---------------------------------------------------------------- check forms
class ConsoleCheckItemIn(Schema):
    key: str = Field("", max_length=64)  # sent back when editing, so an item keeps its key
    text: str = Field(..., max_length=500)
    help: str = Field("", max_length=1000)


class ConsoleCheckTemplateIn(Schema):
    title: str = Field(..., max_length=200)
    description: str = Field("", max_length=2000)
    applies_to: Literal["programme", "module", "group"]
    items: list[ConsoleCheckItemIn] = Field(..., min_length=1, max_length=60)


class ConsoleCheckItemOut(Schema):
    key: str
    text: str
    help: str


class ConsoleCheckTemplateOut(Schema):
    id: UUID
    title: str
    description: str
    applies_to: str
    items: list[ConsoleCheckItemOut]
    use_count: int
    archived: bool
    created_by: str
    updated_at: datetime


class ConsoleQualityIdOut(Schema):
    id: UUID


class ConsoleQualityOkOut(Schema):
    ok: bool


class ConsoleQualityArchiveIn(Schema):
    archived: bool


def _template_out(t: CheckTemplate) -> dict:
    return {
        "id": t.id, "title": t.title, "description": t.description, "applies_to": t.applies_to,
        "items": t.items, "use_count": t.use_count, "archived": t.archived_at is not None,
        "created_by": _who(t.created_by), "updated_at": t.updated_at,
    }  # fmt: skip


@router.get("/quality/templates", response=list[ConsoleCheckTemplateOut])
def templates(request, state: Literal["live", "archived"] = "live"):
    """A provider has a handful of forms: the whole list, by name (at most 200)."""
    _reader(request)
    qs = CheckTemplate.objects.select_related("created_by").filter(archived_at__isnull=state == "live")
    return [_template_out(t) for t in qs.order_by("title", "id")[:200]]


def _template(template_id) -> CheckTemplate:
    return get_object_or_404(CheckTemplate.objects.select_related("created_by"), pk=template_id)


def _items(body) -> list[dict]:
    return [i.dict() for i in body.items]


@router.post("/quality/templates", response=ConsoleQualityIdOut)
def create_template(request, body: ConsoleCheckTemplateIn):
    staff_any(request, BUILD)
    t = services.create_template(by=request.user, title=body.title, description=body.description,
                                 applies_to=body.applies_to, items=_items(body))  # fmt: skip
    audit_request(request, "quality.template_create", "check_template", t.id, {"title": t.title})
    return {"id": t.id}


@router.put("/quality/templates/{template_id}", response=ConsoleQualityOkOut)
def update_template(request, template_id: UUID, body: ConsoleCheckTemplateIn):
    staff_any(request, BUILD)
    t = services.update_template(template=_template(template_id), title=body.title, description=body.description,
                                 applies_to=body.applies_to, items=_items(body))  # fmt: skip
    audit_request(request, "quality.template_update", "check_template", t.id, {})
    return {"ok": True}


@router.post("/quality/templates/{template_id}/archive", response=ConsoleQualityOkOut)
def archive_template(request, template_id: UUID, body: ConsoleQualityArchiveIn):
    staff_any(request, BUILD)
    t = services.set_template_archived(template=_template(template_id), archived=body.archived)
    audit_request(request, "quality.template_archive", "check_template", t.id, {"archived": body.archived})
    return {"ok": True}


# ---------------------------------------------------------------- what a check can be run on
class ConsoleQualityModuleOut(Schema):
    id: UUID
    title: str


class ConsoleQualityGroupOut(Schema):
    id: UUID
    name: str
    cohort: str


class ConsoleQualityTargetsOut(Schema):
    modules: list[ConsoleQualityModuleOut]
    groups: list[ConsoleQualityGroupOut]


class ConsoleQualityProgrammeOut(Schema):
    id: UUID
    title: str


@router.get("/quality/programmes", response=list[ConsoleQualityProgrammeOut])
def programmes(request):
    """Every programme by title, for the pickers (start a check, filter the report). Up to 500:
    a provider has tens, and the catalogue list pages in 25s."""
    staff_any(request, BUILD, MANAGE, REPORTS)
    return list(
        Course.objects.filter(kind=Course.Kind.PROGRAM, deleted_at__isnull=True)
        .order_by("title", "id")
        .values("id", "title")[:500]
    )


def _programme(programme_id) -> Course:
    return get_object_or_404(Course, pk=programme_id, kind=Course.Kind.PROGRAM, deleted_at__isnull=True)


def _modules(programme: Course):
    """The live version's modules, or the newest version's before the first publish."""
    version_id = programme.live_version_id or (
        CourseVersion.objects.filter(course=programme)
        .order_by("-number")
        .values_list("id", flat=True)
        .first()
    )
    return Module.objects.filter(version_id=version_id).order_by("position")


@router.get("/quality/targets", response=ConsoleQualityTargetsOut)
def targets(request, programme_id: UUID):
    _reader(request)
    p = _programme(programme_id)
    groups = (
        Group.objects.filter(cohort__program=p)
        .select_related("cohort")
        .order_by("cohort__start_date", "name")
    )
    return {
        "modules": [{"id": m.id, "title": m.title} for m in _modules(p)],
        "groups": [{"id": g.id, "name": g.name, "cohort": g.cohort.name} for g in groups[:300]],
    }


# ---------------------------------------------------------------- checks
class ConsoleQualityCheckIn(Schema):
    template_id: UUID
    programme_id: UUID
    module_id: UUID | None = None
    group_id: UUID | None = None


class ConsoleQualityCheckRowOut(Schema):
    id: UUID
    title: str
    applies_to: str
    programme_id: UUID
    programme: str
    target: str  # the module or group it was run on ("" for the whole programme)
    status: str
    outcome: str
    answered: int
    total: int
    actions_open: int
    run_by: str
    created_at: datetime
    completed_at: datetime | None
    signed_off_at: datetime | None


class ConsoleQualityCheckPageOut(Schema):
    items: list[ConsoleQualityCheckRowOut]
    next_cursor: str | None


class ConsoleQualityResultOut(Schema):
    key: str
    text: str
    help: str
    result: str
    note: str


class ConsoleQualityActionOut(Schema):
    id: UUID
    text: str
    owner: str
    due_on: date | None
    done: bool
    done_at: datetime | None
    done_by: str
    overdue: bool


class ConsoleQualityCheckOut(ConsoleQualityCheckRowOut):
    results: list[ConsoleQualityResultOut]
    summary: str
    actions: list[ConsoleQualityActionOut]
    signed_off_by: str
    sign_off_note: str
    can_sign_off: bool


def _target(c: QualityCheck) -> str:
    return c.module_title if c.applies_to == "module" else c.group_name if c.applies_to == "group" else ""


def _row(c: QualityCheck, open_actions: int) -> dict:
    return {
        "id": c.id, "title": c.title, "applies_to": c.applies_to, "programme_id": c.programme_id,
        "programme": c.programme.title, "target": _target(c), "status": c.status, "outcome": c.outcome,
        "answered": sum(1 for r in c.results if r.get("result")), "total": len(c.results),
        "actions_open": open_actions, "run_by": _who(c.run_by), "created_at": c.created_at,
        "completed_at": c.completed_at, "signed_off_at": c.signed_off_at,
    }  # fmt: skip


@router.get("/quality/checks", response=ConsoleQualityCheckPageOut)
def checks(
    request,
    status: Literal["", "in_progress", "completed", "signed_off", "open"] = "",
    programme_id: UUID | None = None,
    cursor: str | None = None,
    limit: int = 25,
):
    """Newest first (keyset on the uuid7 id). `open`: not signed off yet."""
    _reader(request)
    qs = QualityCheck.objects.select_related("programme", "run_by")
    if status == "open":
        qs = qs.exclude(status=QualityCheck.Status.SIGNED_OFF)
    elif status:
        qs = qs.filter(status=status)
    if programme_id:
        qs = qs.filter(programme_id=programme_id)
    if after := _after(cursor, 1, UUID):
        qs = qs.filter(id__lt=after[0])
    limit = clamp(limit, 100)
    fetched = list(
        qs.annotate(n_open=Count("actions", filter=Q(actions__done_at__isnull=True))).order_by("-id")[
            : limit + 1
        ]
    )
    rows = fetched[:limit]
    return {
        "items": [_row(c, c.n_open) for c in rows],
        "next_cursor": keyset.encode(rows[-1].id) if len(fetched) > limit else None,
    }


def _check(check_id, lock: bool = False) -> QualityCheck:
    """lock: a write holds the row until the request's transaction ends, so two writes on one
    check (save and sign off, complete and delete an action) can't interleave."""
    if lock:
        # lock first without joins: FOR UPDATE OF can't name a schema-qualified table, and a
        # plain FOR UPDATE refuses the nullable side of the outer joins below. The read after it
        # sees the row as the lock found it.
        list(QualityCheck.objects.select_for_update().filter(pk=check_id).values_list("pk", flat=True))
    qs = QualityCheck.objects.select_related("programme", "run_by", "signed_off_by")
    return get_object_or_404(qs, pk=check_id)


def _detail(request, c: QualityCheck) -> dict:
    today = timezone.localdate()
    actions = list(c.actions.select_related("done_by").order_by("id"))
    return {
        **_row(c, sum(1 for a in actions if not a.done_at)),
        "results": [{"key": r["key"], "text": r["text"], "help": r.get("help", ""), "result": r.get("result", ""),
                     "note": r.get("note", "")} for r in c.results],
        "summary": c.summary,
        "actions": [{"id": a.id, "text": a.text, "owner": a.owner, "due_on": a.due_on, "done": a.done_at is not None,
                     "done_at": a.done_at, "done_by": _who(a.done_by),
                     "overdue": bool(a.due_on and not a.done_at and a.due_on < today)} for a in actions],
        "signed_off_by": _who(c.signed_off_by), "sign_off_note": c.sign_off_note,
        "can_sign_off": has_perm(request, BUILD) and c.status == QualityCheck.Status.COMPLETED,
    }  # fmt: skip


@router.post("/quality/checks", response=ConsoleQualityIdOut)
def start_check(request, body: ConsoleQualityCheckIn):
    _reader(request)
    t = _template(body.template_id)
    p = _programme(body.programme_id)
    module = group = None
    if t.applies_to == "module" and body.module_id:
        module = get_object_or_404(_modules(p), pk=body.module_id)
    if t.applies_to == "group" and body.group_id:
        group = get_object_or_404(Group.objects.select_related("cohort"), pk=body.group_id, cohort__program=p)
    c = services.start_check(by=request.user, template=t, programme=p, module=module, group=group)
    audit_request(
        request, "quality.check_start", "quality_check", c.id, {"template": str(t.id), "programme": str(p.id)}
    )
    return {"id": c.id}


@router.get("/quality/checks/{check_id}", response=ConsoleQualityCheckOut)
def check_detail(request, check_id: UUID):
    _reader(request)
    return _detail(request, _check(check_id))


class ConsoleQualityResultIn(Schema):
    key: str = Field(..., max_length=64)
    result: Literal["", "met", "not_met", "na"]
    note: str = Field("", max_length=2000)


class ConsoleQualityResultsIn(Schema):
    results: list[ConsoleQualityResultIn] = Field(default_factory=list, max_length=60)
    summary: str | None = Field(None, max_length=4000)


@router.put("/quality/checks/{check_id}/results", response=ConsoleQualityCheckOut)
def save_results(request, check_id: UUID, body: ConsoleQualityResultsIn):
    _reader(request)
    c = services.save_results(
        check=_check(check_id, lock=True), results=[r.dict() for r in body.results], summary=body.summary
    )
    return _detail(request, c)


@router.post("/quality/checks/{check_id}/complete", response=ConsoleQualityCheckOut)
def complete(request, check_id: UUID):
    _reader(request)
    c = services.complete_check(check=_check(check_id, lock=True))
    audit_request(request, "quality.check_complete", "quality_check", c.id, {"outcome": c.outcome})
    return _detail(request, c)


class ConsoleQualitySignOffIn(Schema):
    note: str = Field("", max_length=2000)


@router.post("/quality/checks/{check_id}/sign-off", response=ConsoleQualityCheckOut)
def sign_off(request, check_id: UUID, body: ConsoleQualitySignOffIn):
    _reader(request)
    require_perm(request, BUILD)
    c = services.sign_off(check=_check(check_id, lock=True), by=request.user, note=body.note)
    audit_request(request, "quality.check_sign_off", "quality_check", c.id, {"outcome": c.outcome})
    return _detail(request, c)


class ConsoleQualityActionIn(Schema):
    text: str = Field(..., min_length=1, max_length=500)
    owner: str = Field("", max_length=120)
    due_on: date | None = None


class ConsoleQualityActionPatch(Schema):
    done: bool | None = None
    text: str | None = Field(None, max_length=500)
    owner: str | None = Field(None, max_length=120)
    due_on: date | None = None
    clear_due: bool = False


@router.post("/quality/checks/{check_id}/actions", response=ConsoleQualityIdOut)
def add_action(request, check_id: UUID, body: ConsoleQualityActionIn):
    _reader(request)
    a = services.add_action(check=_check(check_id, lock=True), by=request.user, text=body.text, owner=body.owner,
                            due_on=body.due_on)  # fmt: skip
    audit_request(request, "quality.action_add", "quality_check", a.quality_check_id, {"action": str(a.id)})
    return {"id": a.id}


def _action(action_id) -> QualityAction:
    """The action with its check locked (see _check)."""
    a = get_object_or_404(QualityAction, pk=action_id)
    a.quality_check = QualityCheck.objects.select_for_update().get(pk=a.quality_check_id)
    return a


@router.patch("/quality/actions/{action_id}", response=ConsoleQualityOkOut)
def update_action(request, action_id: UUID, body: ConsoleQualityActionPatch):
    _reader(request)
    due = None if body.clear_due else (body.due_on if body.due_on is not None else ...)
    a = services.update_action(action=_action(action_id), by=request.user, done=body.done, text=body.text,
                               owner=body.owner, due_on=due)  # fmt: skip
    audit_request(request, "quality.action_update", "quality_check", a.quality_check_id,
                  {"action": str(a.id), "done": body.done})  # fmt: skip
    return {"ok": True}


@router.delete("/quality/actions/{action_id}", response=ConsoleQualityOkOut)
def delete_action(request, action_id: UUID):
    _reader(request)
    a = _action(action_id)
    services.delete_action(action=a)
    audit_request(
        request, "quality.action_delete", "quality_check", a.quality_check_id, {"action": str(action_id)}
    )
    return {"ok": True}
