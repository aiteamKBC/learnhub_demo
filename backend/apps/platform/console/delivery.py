"""Curriculum > Delivery hub (M31, docs/milestones/M31-curriculum-delivery-hub.md).

One place for running cohorts: every cohort, a board of every current group (tutor, size,
flags), a calendar of live sessions and workshops across cohorts, and learner placement.

Permissions follow the programme pages (programs.py): reading cohorts, groups, the calendar
and closures needs programs.build OR cohorts.manage; anything showing learners' names (the
placement lists) and every change needs cohorts.manage. The hub's cards appear only for the
pages the caller can open (R11). Schema names start with ConsoleDelivery.
"""

from datetime import date, datetime, time, timedelta
from typing import Literal
from uuid import UUID

from django.db import transaction
from django.db.models import Count, Exists, F, IntegerField, OuterRef, Q, Subquery, Value
from django.db.models.functions import Coalesce
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Field, Schema

from apps.catalog.models import Course
from apps.delivery.models import Closure, Cohort, Group, Holiday, LiveSession, Workshop
from apps.learning import placement
from apps.learning.models import Enrollment, holds_place
from core import cursor as keyset
from core.errors import ServiceError
from core.staff_perms import has_perm

from ..services import audit_request
from .common import clamp, router, staff, staff_any

BUILD, MANAGE = "programs.build", "cohorts.manage"
SWAPS, COMPANIES = "seats.approve_swap", "companies.manage"
CURRENT = (Cohort.Status.PLANNED, Cohort.Status.OPEN, Cohort.Status.RUNNING)
MAX_DAYS = 42  # a month view (6 weeks)
MAX_EVENTS = 1500
MAX_PLACE = 200


def _today() -> date:
    """Today in the provider's time zone (group times and closures are provider-local)."""
    from apps.delivery.sessions import provider_tz

    return timezone.now().astimezone(provider_tz()).date()


def _divisions(cohorts) -> set:
    """The bank holiday calendars of these cohorts; the provider's default when there are none
    (never every division: a Scotland-only day must not show for an English provider)."""
    from apps.platform.services import get_setting

    found = set(cohorts.values_list("calendar", flat=True))
    return found or {str(get_setting("learning.program_calendar") or "england-and-wales")}


def _after(cursor, size: int, parse) -> list | None:
    """Decode a keyset cursor whose first value goes through `parse` and the rest are UUIDs;
    a tampered cursor is a 400, never a 500."""
    after = keyset.decode(cursor, size)
    if not after:
        return None
    try:
        return [parse(after[0]), *(UUID(v) for v in after[1:])]
    except (TypeError, ValueError):
        raise ServiceError("bad_cursor", "Invalid page cursor.") from None


def _can_read(request) -> bool:
    return has_perm(request, BUILD) or has_perm(request, MANAGE)


def _reader(request) -> None:
    staff(request)
    if not _can_read(request):
        raise ServiceError("forbidden", "You don't have permission to do this.", status=403)


def _manager(request) -> None:
    staff(request)
    if not has_perm(request, MANAGE):
        raise ServiceError("forbidden", "You don't have permission to do this.", status=403)


def _placed_count():
    """Learners holding a place in the group (the capacity rule: learning.holds_place)."""
    sub = (
        Enrollment.objects.filter(holds_place(), group_id=OuterRef("pk"))
        .order_by()
        .values("group_id")
        .annotate(n=Count("id"))
        .values("n")
    )
    return Coalesce(Subquery(sub, output_field=IntegerField()), Value(0))


def _current_groups():
    return Group.objects.filter(status=Group.Status.ACTIVE, cohort__status__in=CURRENT).annotate(
        placed=_placed_count()
    )


def _unplaced():
    """Learners on a programme who hold a place but sit in no group."""
    return Enrollment.objects.filter(holds_place(), course__kind=Course.Kind.PROGRAM, group__isnull=True)


# ---------------------------------------------------------------- overview
class ConsoleDeliveryCohortFigOut(Schema):
    planned: int
    open: int
    running: int


class ConsoleDeliveryGroupFigOut(Schema):
    active: int
    no_tutor: int
    full: int


class ConsoleDeliveryHolidayOut(Schema):
    date: date
    title: str


class ConsoleDeliveryOverviewOut(Schema):
    """Each field is null when the caller can't open the page its card links to."""

    cohorts: ConsoleDeliveryCohortFigOut | None
    groups: ConsoleDeliveryGroupFigOut | None
    sessions_next_7_days: int | None
    closures_upcoming: int | None
    next_holiday: ConsoleDeliveryHolidayOut | None
    teams_connected: bool | None
    workshops_next_30_days: int | None
    unplaced: int | None
    hours_waiting: int | None
    seat_swaps_waiting: int | None
    live_training_waiting: int | None


@router.get("/delivery/overview", response=ConsoleDeliveryOverviewOut)
def delivery_overview(request):
    from apps.catalog import teams

    staff_any(request, BUILD, MANAGE, SWAPS, COMPANIES)
    out: dict = dict.fromkeys(ConsoleDeliveryOverviewOut.model_fields)
    now = timezone.now()
    today = _today()
    if _can_read(request):
        c = Cohort.objects.aggregate(
            planned=Count("id", filter=Q(status=Cohort.Status.PLANNED)),
            open=Count("id", filter=Q(status=Cohort.Status.OPEN)),
            running=Count("id", filter=Q(status=Cohort.Status.RUNNING)),
        )
        out["cohorts"] = c
        groups = list(_current_groups().values("tutor_id", "capacity", "placed"))
        out["groups"] = {
            "active": len(groups),
            "no_tutor": sum(1 for g in groups if g["tutor_id"] is None),
            "full": sum(1 for g in groups if g["capacity"] is not None and g["placed"] >= g["capacity"]),
        }
        out["sessions_next_7_days"] = LiveSession.objects.filter(
            status="scheduled", starts_at__gte=now, starts_at__lt=now + timedelta(days=7)
        ).count()
        # provider-wide closures: what the Closures page lists (a cohort's own are on its page)
        out["closures_upcoming"] = Closure.objects.filter(cohort__isnull=True, ends_on__gte=today).count()
        divisions = _divisions(Cohort.objects.filter(status__in=CURRENT))
        h = Holiday.objects.filter(date__gte=today, division__in=divisions).order_by("date").first()
        out["next_holiday"] = {"date": h.date, "title": h.title} if h else None
    if has_perm(request, MANAGE):
        out["teams_connected"] = teams.connected()  # the card opens Workshops (cohorts.manage)
        out["workshops_next_30_days"] = Workshop.objects.filter(
            status="scheduled", starts_at__gte=now, starts_at__lt=now + timedelta(days=30)
        ).count()
        out["unplaced"] = _unplaced().count()
        from .search import _otj_pending

        out["hours_waiting"] = _otj_pending(request)
    if has_perm(request, SWAPS):
        from apps.corporate.models import SeatSwapRequest

        out["seat_swaps_waiting"] = SeatSwapRequest.objects.filter(
            status=SeatSwapRequest.Status.PENDING_PROVIDER
        ).count()
    if has_perm(request, COMPANIES):
        from apps.corporate.models import TrainingRequest

        out["live_training_waiting"] = TrainingRequest.objects.filter(
            status__in=[TrainingRequest.Status.SUBMITTED, TrainingRequest.Status.UNDER_REVIEW]
        ).count()
    return out


# ---------------------------------------------------------------- cohorts
class ConsoleDeliveryCohortRowOut(Schema):
    id: UUID
    name: str
    programme_id: UUID
    programme_title: str
    start_date: date
    end_date: date | None
    status: Literal["planned", "open", "running", "finished", "cancelled"]
    capacity: int | None
    groups: int
    groups_without_tutor: int
    learners: int
    sessions_planned: bool
    url: str


class ConsoleDeliveryProgrammeOptOut(Schema):
    id: UUID
    title: str


class ConsoleDeliveryCohortPageOut(Schema):
    items: list[ConsoleDeliveryCohortRowOut]
    next_cursor: str | None
    programmes: list[ConsoleDeliveryProgrammeOptOut]  # for the filter (first page only)


def _programme_options() -> list[dict]:
    rows = (
        Course.objects.filter(kind=Course.Kind.PROGRAM, deleted_at__isnull=True)
        .order_by("title")
        .values("id", "title")[:300]
    )
    return list(rows)


@router.get("/delivery/cohorts", response=ConsoleDeliveryCohortPageOut)
def delivery_cohorts(
    request,
    q: str = "",
    status: Literal["", "current", "planned", "open", "running", "finished", "cancelled"] = "",
    programme_id: UUID | None = None,
    cursor: str | None = None,
    limit: int = 30,
):
    """Every cohort, newest start first."""
    _reader(request)
    limit = clamp(limit, 100)
    qs = Cohort.objects.select_related("program")
    if status == "current":
        qs = qs.filter(status__in=CURRENT)
    elif status:
        qs = qs.filter(status=status)
    if programme_id:
        qs = qs.filter(program_id=programme_id)
    if term := q.strip()[:80]:
        qs = qs.filter(Q(name__icontains=term) | Q(program__title__icontains=term))
    if after := _after(cursor, 2, date.fromisoformat):
        d, last = after
        qs = qs.filter(Q(start_date__lt=d) | Q(start_date=d, id__lt=last))
    qs = qs.annotate(
        n_groups=Count("groups", filter=Q(groups__status=Group.Status.ACTIVE), distinct=True),
        n_no_tutor=Count(
            "groups", filter=Q(groups__status=Group.Status.ACTIVE, groups__tutor__isnull=True), distinct=True
        ),
        has_sessions=Exists(LiveSession.objects.filter(group__cohort=OuterRef("pk"), status="scheduled")),
    ).order_by("-start_date", "-id")
    rows = list(qs[: limit + 1])
    page = rows[:limit]
    from apps.delivery.selectors import learner_counts

    counts = learner_counts(cohort_ids=[c.id for c in page])
    return {
        "items": [
            {"id": c.id, "name": c.name, "programme_id": c.program_id, "programme_title": c.program.title,
             "start_date": c.start_date, "end_date": c.end_date, "status": c.status, "capacity": c.capacity,
             "groups": c.n_groups, "groups_without_tutor": c.n_no_tutor, "learners": counts.get(c.id, 0),
             "sessions_planned": c.has_sessions, "url": f"/curriculum/cohorts/{c.id}"}
            for c in page
        ],
        "next_cursor": keyset.encode(page[-1].start_date, page[-1].id) if len(rows) > limit else None,
        "programmes": _programme_options() if not cursor else [],
    }  # fmt: skip


# ---------------------------------------------------------------- groups board
class ConsoleDeliveryGroupRowOut(Schema):
    id: UUID
    name: str
    cohort_id: UUID
    cohort_name: str
    cohort_status: Literal["planned", "open", "running"]
    cohort_start: date
    programme_id: UUID
    programme_title: str
    tutor_id: UUID | None
    tutor_name: str | None
    weekday: int | None
    starts_at: time | None
    ends_at: time | None
    capacity: int | None
    learners: int
    needs_tutor: bool
    full: bool


class ConsoleDeliveryGroupPageOut(Schema):
    items: list[ConsoleDeliveryGroupRowOut]
    next_cursor: str | None
    can_manage: bool


@router.get("/delivery/groups", response=ConsoleDeliveryGroupPageOut)
def delivery_groups(
    request,
    q: str = "",
    flag: Literal["", "needs_tutor", "full"] = "",
    cohort_id: UUID | None = None,
    programme_id: UUID | None = None,
    tutor_id: UUID | None = None,
    cursor: str | None = None,
    limit: int = 50,
):
    """Every active group of the current cohorts (planned, open, running), by cohort start."""
    _reader(request)
    limit = clamp(limit, 200)
    qs = _current_groups().select_related("cohort__program", "tutor")
    if flag == "needs_tutor":
        qs = qs.filter(tutor__isnull=True)
    elif flag == "full":
        qs = qs.filter(capacity__isnull=False, placed__gte=F("capacity"))
    if cohort_id:
        qs = qs.filter(cohort_id=cohort_id)
    if programme_id:
        qs = qs.filter(cohort__program_id=programme_id)
    if tutor_id:
        qs = qs.filter(tutor_id=tutor_id)
    if term := q.strip()[:80]:
        qs = qs.filter(
            Q(name__icontains=term)
            | Q(cohort__name__icontains=term)
            | Q(cohort__program__title__icontains=term)
        )
    if after := _after(cursor, 3, date.fromisoformat):
        d, cid, gid = after
        qs = qs.filter(
            Q(cohort__start_date__gt=d)
            | Q(cohort__start_date=d, cohort_id__gt=cid)
            | Q(cohort__start_date=d, cohort_id=cid, id__gt=gid)
        )
    rows = list(qs.order_by("cohort__start_date", "cohort_id", "id")[: limit + 1])
    page = rows[:limit]
    return {
        "items": [
            {"id": g.id, "name": g.name, "cohort_id": g.cohort_id, "cohort_name": g.cohort.name,
             "cohort_status": g.cohort.status, "cohort_start": g.cohort.start_date,
             "programme_id": g.cohort.program_id, "programme_title": g.cohort.program.title,
             "tutor_id": g.tutor_id, "tutor_name": (g.tutor.full_name or g.tutor.email) if g.tutor else None,
             "weekday": g.weekday, "starts_at": g.starts_at, "ends_at": g.ends_at, "capacity": g.capacity,
             "learners": g.placed, "needs_tutor": g.tutor_id is None,
             "full": g.capacity is not None and g.placed >= g.capacity}
            for g in page
        ],
        "next_cursor": (
            keyset.encode(page[-1].cohort.start_date, page[-1].cohort_id, page[-1].id) if len(rows) > limit else None
        ),
        "can_manage": has_perm(request, MANAGE),
    }  # fmt: skip


# ---------------------------------------------------------------- calendar
class ConsoleDeliveryEventOut(Schema):
    id: UUID
    kind: Literal["session", "workshop"]
    title: str
    starts_at: datetime
    duration_min: int
    status: Literal["scheduled", "cancelled"]
    programme_title: str
    cohort_id: UUID | None
    cohort_name: str | None
    group_name: str | None
    tutor_name: str | None
    online: bool  # a join link is set (Teams or pasted)
    url: str | None  # None: the caller can't open that page (a workshop for a curriculum designer)


class ConsoleDeliveryDayOffOut(Schema):
    starts_on: date
    ends_on: date
    title: str
    kind: Literal["holiday", "closure"]
    cohort_name: str | None  # a closure for one cohort; None = every cohort


class ConsoleDeliveryCalendarOut(Schema):
    events: list[ConsoleDeliveryEventOut]
    days_off: list[ConsoleDeliveryDayOffOut]
    truncated: bool


@router.get("/delivery/calendar", response=ConsoleDeliveryCalendarOut)
def delivery_calendar(
    request, start: date, end: date, cohort_id: UUID | None = None, tutor_id: UUID | None = None
):
    """Live sessions and workshops from `start` to `end` (inclusive, at most 42 days), with the
    bank holidays and closures in the range."""
    _reader(request)
    if end < start or (end - start).days >= MAX_DAYS:
        raise ServiceError("bad_range", f"Choose a range of 1 to {MAX_DAYS} days.")
    from apps.delivery.sessions import provider_tz

    tz = provider_tz()  # the days shown are the provider's days
    lo = datetime.combine(start, time.min, tzinfo=tz)
    hi = datetime.combine(end + timedelta(days=1), time.min, tzinfo=tz)

    sessions = LiveSession.objects.filter(
        starts_at__gte=lo, starts_at__lt=hi, group__cohort__status__in=(*CURRENT, Cohort.Status.FINISHED)
    ).select_related("group__cohort__program", "group__tutor")
    if cohort_id:
        sessions = sessions.filter(group__cohort_id=cohort_id)
    if tutor_id:
        sessions = sessions.filter(group__tutor_id=tutor_id)
    events = [
        {"id": s.id, "kind": "session", "title": s.title, "starts_at": s.starts_at, "duration_min": s.duration_min,
         "status": s.status, "programme_title": s.group.cohort.program.title, "cohort_id": s.group.cohort_id,
         "cohort_name": s.group.cohort.name, "group_name": s.group.name,
         "tutor_name": (s.group.tutor.full_name or s.group.tutor.email) if s.group.tutor else None,
         "online": bool(s.join_url), "url": f"/curriculum/cohorts/{s.group.cohort_id}"}
        for s in sessions.order_by("starts_at", "id")[: MAX_EVENTS + 1]
    ]  # fmt: skip
    if not tutor_id:  # workshops have no tutor of their own
        workshops = Workshop.objects.filter(starts_at__gte=lo, starts_at__lt=hi).select_related(
            "program", "cohort"
        )
        if cohort_id:  # a programme-wide workshop (no cohort) is that cohort's too
            programme = Cohort.objects.filter(pk=cohort_id).values_list("program_id", flat=True).first()
            workshops = workshops.filter(
                Q(cohort_id=cohort_id) | Q(cohort__isnull=True, program_id=programme)
            )
        can_open = has_perm(request, MANAGE)  # Workshops is a cohort managers' page
        events += [
            {"id": w.id, "kind": "workshop", "title": w.title, "starts_at": w.starts_at,
             "duration_min": w.duration_min, "status": w.status, "programme_title": w.program.title,
             "cohort_id": w.cohort_id, "cohort_name": w.cohort.name if w.cohort else None, "group_name": None,
             "tutor_name": None, "online": bool(w.join_url), "url": "/curriculum/workshops" if can_open else None}
            for w in workshops.order_by("starts_at", "id")[: MAX_EVENTS + 1]
        ]  # fmt: skip
    events.sort(key=lambda e: (e["starts_at"], str(e["id"])))
    truncated = len(events) > MAX_EVENTS

    closures = Closure.objects.filter(starts_on__lte=end, ends_on__gte=start).select_related("cohort")
    if cohort_id:
        closures = closures.filter(Q(cohort__isnull=True) | Q(cohort_id=cohort_id))
        divisions = _divisions(Cohort.objects.filter(pk=cohort_id))
    else:
        divisions = _divisions(Cohort.objects.filter(status__in=CURRENT))
    holidays = Holiday.objects.filter(date__gte=start, date__lte=end, division__in=divisions)
    seen: set = set()
    days_off = []
    for h in holidays.order_by("date"):
        if (h.date, h.title) not in seen:  # the same day in several divisions shows once
            seen.add((h.date, h.title))
            days_off.append({"starts_on": h.date, "ends_on": h.date, "title": h.title, "kind": "holiday",
                             "cohort_name": None})  # fmt: skip
    days_off += [
        {"starts_on": x.starts_on, "ends_on": x.ends_on, "title": x.reason, "kind": "closure",
         "cohort_name": x.cohort.name if x.cohort else None}
        for x in closures.order_by("starts_on")[:200]
    ]  # fmt: skip
    return {"events": events[:MAX_EVENTS], "days_off": days_off, "truncated": truncated}


# ---------------------------------------------------------------- placement
class ConsoleDeliveryUnplacedOut(Schema):
    enrollment_id: UUID
    user_id: UUID
    name: str
    email: str
    programme_id: UUID
    programme_title: str
    company: str | None  # a company seat; None = the learner's own place
    enrolled_at: datetime


class ConsoleDeliveryUnplacedPageOut(Schema):
    items: list[ConsoleDeliveryUnplacedOut]
    next_cursor: str | None
    total: int | None  # first page only
    programmes: list[ConsoleDeliveryProgrammeOptOut]  # first page only


class ConsoleDeliveryPlaceIn(Schema):
    group_id: UUID
    enrollment_ids: list[UUID] = Field(..., min_length=1, max_length=MAX_PLACE)


class ConsoleDeliveryPlacedOut(Schema):
    placed: int


@router.get("/delivery/placement", response=ConsoleDeliveryUnplacedPageOut)
def delivery_unplaced(
    request, q: str = "", programme_id: UUID | None = None, cursor: str | None = None, limit: int = 50
):
    """Learners on a programme who hold a place but have no group, newest first."""
    _manager(request)  # names and emails: cohort managers only
    limit = clamp(limit, 200)
    qs = _unplaced().select_related("user", "course", "org")
    if programme_id:
        qs = qs.filter(course_id=programme_id)
    if term := q.strip()[:80]:
        qs = qs.filter(Q(user__email__icontains=term) | Q(user__full_name__icontains=term))
    total = qs.count() if not cursor else None
    if after := _after(cursor, 2, datetime.fromisoformat):
        at, last = after
        qs = qs.filter(Q(enrolled_at__lt=at) | Q(enrolled_at=at, id__lt=last))
    rows = list(qs.order_by("-enrolled_at", "-id")[: limit + 1])
    page = rows[:limit]
    programmes = []
    if not cursor:
        ids = set(_unplaced().values_list("course_id", flat=True).distinct())
        programmes = [p for p in _programme_options() if p["id"] in ids]
    return {
        "items": [
            {"enrollment_id": e.id, "user_id": e.user_id, "name": e.user.full_name or e.user.email,
             "email": e.user.email, "programme_id": e.course_id, "programme_title": e.course.title,
             "company": e.org.name if e.org_id else None, "enrolled_at": e.enrolled_at}
            for e in page
        ],
        "next_cursor": keyset.encode(page[-1].enrolled_at.isoformat(), page[-1].id) if len(rows) > limit else None,
        "total": total,
        "programmes": programmes,
    }  # fmt: skip


@router.post("/delivery/placement", response=ConsoleDeliveryPlacedOut)
def delivery_place(request, body: ConsoleDeliveryPlaceIn):
    """Put learners (by enrolment) into a group: someone with no group is placed, someone in
    another group is moved. Capacity and company seats follow learning.placement."""
    _manager(request)
    group = get_object_or_404(Group.objects.select_related("cohort"), pk=body.group_id)
    ids = list(dict.fromkeys(body.enrollment_ids))
    enrolments = list(Enrollment.objects.filter(holds_place(), pk__in=ids).select_related("user"))
    if len(enrolments) != len(ids):
        raise ServiceError("not_found", "Some of these learners no longer hold a place.", status=404)
    if len({e.user_id for e in enrolments}) != len(enrolments):
        raise ServiceError("same_learner", "The same learner is listed twice. Pick one of their places.")
    if any(e.course_id != group.cohort.program_id for e in enrolments):
        raise ServiceError("wrong_programme", "Everyone you place must be on this group's programme.")
    by_org: dict = {}
    for e in enrolments:
        by_org.setdefault(e.org_id, []).append(e.user)
    placed = 0
    with transaction.atomic():
        for org_id, users in by_org.items():
            placed += len(placement.place(group_id=group.id, users=users, org_id=org_id))
    audit_request(request, "group.place", "group", group.id, {"enrollment_ids": [str(i) for i in ids]})
    return {"placed": placed}
