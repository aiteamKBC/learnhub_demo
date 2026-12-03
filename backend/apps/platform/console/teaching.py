"""Teaching area (M32, docs/milestones/M32-teaching-area.md): a tutor's own groups.

Every endpoint needs groups.teach and only ever reads groups whose tutor is the caller. Anything
outside that scope (another tutor's group, session, hand-in or attempt) is a 404, so nothing
confirms it exists. Cohort managers run every group from Curriculum; here they see only the groups
they tutor themselves. The session list, attendance and recording upload keep their endpoints in
program_live.py, which already let a group's tutor in. Schema names start with ConsoleTeaching.
"""

import uuid
from datetime import date, datetime, time, timedelta
from uuid import UUID

from django.db.models import (
    Count,
    DateTimeField,
    DurationField,
    Exists,
    ExpressionWrapper,
    F,
    OuterRef,
    Q,
    Sum,
    Value,
)
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Field, Schema

from apps.catalog.studio import EssayGradeIn, GradeIn, grading_rows
from apps.catalog.studio_schemas import (
    StudioEssayGradeOut,
    StudioGradeOut,
    StudioGradingQueueOut,
    StudioResourceDownloadOut,
)
from apps.delivery.models import Closure, Cohort, Group, Holiday, LiveSession, Workshop
from apps.learning import live
from apps.learning.models import (
    Enrollment,
    OtjEntry,
    QuizAttempt,
    SessionAttendance,
    Submission,
    SubmissionFile,
    holds_place,
)
from core import cursor as keyset
from core import html, storage
from core.errors import ServiceError
from core.staff_perms import has_perm
from core.tenancy import tenant_context

from ..services import audit_request
from .common import clamp, router, staff
from .delivery import MAX_DAYS, MAX_EVENTS, ConsoleDeliveryCalendarOut, _after, _divisions
from .program_live import _recording_state

TEACH = "groups.teach"
REGISTER_DAYS = 30  # "registers to take" looks this far back
NOT_FOUND = ("not_found", "Not found.")


def _tutor(request) -> None:
    staff(request)
    if not has_perm(request, TEACH):
        raise ServiceError("forbidden", "You don't have permission to do this.", status=403)


def _mine(request) -> Q:
    """Enrolments in the caller's groups."""
    return Q(group__tutor_id=request.user.id)


def _my_group(request, group_id) -> Group:
    _tutor(request)
    g = Group.objects.select_related("cohort__program").filter(pk=group_id, tutor_id=request.user.id).first()
    if g is None:
        raise ServiceError(*NOT_FOUND, status=404)
    return g


def _my_sessions(request):
    return LiveSession.objects.filter(group__tutor_id=request.user.id)


def _day_bounds(day: date) -> tuple[datetime, datetime]:
    from apps.delivery.sessions import provider_tz

    tz = provider_tz()
    lo = datetime.combine(day, time.min, tzinfo=tz)
    return lo, lo + timedelta(days=1)


def _today() -> date:
    from apps.delivery.sessions import provider_tz

    return timezone.now().astimezone(provider_tz()).date()


# ---------------------------------------------------------------- shared rows
class ConsoleTeachingSessionOut(Schema):
    id: UUID
    title: str
    starts_at: datetime
    ends_at: datetime
    status: str
    group_id: UUID
    group_name: str
    cohort_name: str
    programme_title: str
    join_url: str
    learners: int  # holding a place in the group now
    marked: int  # attendance rows saved (Teams or by hand)
    recording_state: str  # none / pending / processing / ready / failed


def _session_rows(sessions: list[LiveSession]) -> list[dict]:
    from apps.delivery.selectors import learner_counts

    counts = learner_counts(group_ids={s.group_id for s in sessions})
    return [
        {"id": s.id, "title": s.title, "starts_at": s.starts_at, "ends_at": live.ends_at(s), "status": s.status,
         "group_id": s.group_id, "group_name": s.group.name, "cohort_name": s.group.cohort.name,
         "programme_title": s.group.cohort.program.title, "join_url": s.join_url,
         "learners": counts.get(s.group_id, 0), "marked": getattr(s, "n_marked", 0),
         "recording_state": _recording_state(s)}
        for s in sessions
    ]  # fmt: skip


def _sessions_qs(request):
    return (
        _my_sessions(request)
        .select_related("group__cohort__program", "recording")
        .annotate(n_marked=Count("attendance", distinct=True))
    )


def _ended(qs, now):
    """Sessions that have finished: a register is owed (and Teams attendance can sync) only once
    the session is over, not while it is still on."""
    ends = ExpressionWrapper(
        F("starts_at")
        + ExpressionWrapper(F("duration_min") * Value(timedelta(minutes=1)), output_field=DurationField()),
        output_field=DateTimeField(),
    )
    return qs.alias(ends_at=ends).filter(ends_at__lte=now)


def _unmarked():
    return ~Exists(SessionAttendance.objects.filter(session=OuterRef("pk")))


def _marking_scope(request) -> Q:
    return Q(enrollment__group__tutor_id=request.user.id)


def _hours_waiting(request) -> int:
    return (
        OtjEntry.objects.filter(
            status=OtjEntry.Status.PENDING,
            enrollment_id__in=Enrollment.objects.filter(_mine(request)).values("id"),
        )
        .exclude(user_id=request.user.id)
        .count()
    )


# ---------------------------------------------------------------- Today
class ConsoleTeachingFiguresOut(Schema):
    groups: int
    learners: int
    to_mark: int
    hours_waiting: int
    registers_to_take: int


class ConsoleTeachingTodayOut(Schema):
    figures: ConsoleTeachingFiguresOut
    today: list[ConsoleTeachingSessionOut]
    registers: list[ConsoleTeachingSessionOut]  # the oldest few to take
    upcoming: list[ConsoleTeachingSessionOut]  # the next 7 days after today


@router.get("/teaching/today", response=ConsoleTeachingTodayOut)
def teaching_today(request):
    _tutor(request)
    now = timezone.now()
    lo, hi = _day_bounds(_today())
    groups = Group.objects.filter(tutor_id=request.user.id, status=Group.Status.ACTIVE)
    base = _sessions_qs(request).filter(status=LiveSession.Status.SCHEDULED)
    to_take = _ended(base, now).filter(starts_at__gte=now - timedelta(days=REGISTER_DAYS)).filter(_unmarked())
    with tenant_context(user_id=request.user.id, staff=True):
        scope = _marking_scope(request)
        to_mark = (
            Submission.objects.filter(scope, status="submitted").count()
            + QuizAttempt.objects.filter(scope, status="needs_grading").count()
        )
    return {
        "figures": {
            "groups": groups.count(),
            "learners": Enrollment.objects.filter(holds_place(), group__in=groups).count(),
            "to_mark": to_mark,
            "hours_waiting": _hours_waiting(request),
            "registers_to_take": to_take.count(),
        },
        "today": _session_rows(
            list(base.filter(starts_at__gte=lo, starts_at__lt=hi).order_by("starts_at")[:20])
        ),
        "registers": _session_rows(list(to_take.order_by("starts_at")[:6])),
        "upcoming": _session_rows(
            list(
                base.filter(starts_at__gte=hi, starts_at__lt=hi + timedelta(days=7)).order_by("starts_at")[
                    :20
                ]
            )
        ),
    }


# ---------------------------------------------------------------- a group
class ConsoleTeachingGroupDetailOut(Schema):
    id: UUID
    name: str
    cohort_id: UUID
    cohort_name: str
    programme_title: str
    weekday: int | None
    starts_at: time | None
    ends_at: time | None
    capacity: int | None
    learners: int
    sessions_held: int
    next_session_at: datetime | None


@router.get("/teaching/groups/{group_id}", response=ConsoleTeachingGroupDetailOut)
def teaching_group(request, group_id: UUID):
    from apps.delivery.selectors import learner_counts

    g = _my_group(request, group_id)
    now = timezone.now()
    sessions = LiveSession.objects.filter(group=g, status=LiveSession.Status.SCHEDULED)
    nxt = (
        sessions.filter(starts_at__gte=now).order_by("starts_at").values_list("starts_at", flat=True).first()
    )
    return {
        "id": g.id, "name": g.name, "cohort_id": g.cohort_id, "cohort_name": g.cohort.name,
        "programme_title": g.cohort.program.title, "weekday": g.weekday, "starts_at": g.starts_at,
        "ends_at": g.ends_at, "capacity": g.capacity, "learners": learner_counts(group_ids=[g.id]).get(g.id, 0),
        "sessions_held": sessions.filter(starts_at__lt=now).count(), "next_session_at": nxt,
    }  # fmt: skip


class ConsoleTeachingOtjOut(Schema):
    rag: str | None  # on_track / behind / at_risk; None when the programme sets no target
    counted_min: int
    pending_min: int
    expected_min: int | None


class ConsoleTeachingLearnerOut(Schema):
    enrollment_id: UUID
    name: str
    email: str
    progress_pct: float
    attended: int  # sessions attended (present for long enough)
    held: int  # this group's sessions so far
    otj: ConsoleTeachingOtjOut
    company: str | None


class ConsoleTeachingLearnersOut(Schema):
    items: list[ConsoleTeachingLearnerOut]
    next_cursor: str | None


@router.get("/teaching/groups/{group_id}/learners", response=ConsoleTeachingLearnersOut)
def teaching_learners(request, group_id: UUID, cursor: str | None = None, limit: int = 100):
    """Learners holding a place in my group: progress, attendance and OTJ, in a fixed number of
    queries per page."""
    from apps.learning.records import otj_summary, setting

    g = _my_group(request, group_id)
    limit = clamp(limit, 200)
    now = timezone.now()
    with tenant_context(user_id=request.user.id, staff=True):
        qs = Enrollment.objects.filter(holds_place(), group=g).select_related("user", "org", "cohort")
        if after := _after(cursor, 1, UUID):
            qs = qs.filter(id__gt=after[0])
        rows = list(qs.order_by("id")[: limit + 1])
        page = rows[:limit]
        ids = [e.id for e in page]
        held_ids = list(
            LiveSession.objects.filter(
                group=g, status=LiveSession.Status.SCHEDULED, starts_at__lt=now
            ).values_list("id", flat=True)
        )
        present = live.present_min()
        attended = dict(
            SessionAttendance.objects.filter(
                enrollment_id__in=ids, session_id__in=held_ids, minutes__gte=present
            )
            .values("enrollment_id")
            .annotate(n=Count("id"))
            .values_list("enrollment_id", "n")
        )
        otj: dict = {}
        for r in (
            OtjEntry.objects.filter(enrollment_id__in=ids)
            .values("enrollment_id", "status")
            .annotate(m=Sum("minutes"))
        ):
            otj.setdefault(r["enrollment_id"], {})[r["status"]] = r["m"]
        s = setting(g.cohort.program_id)
        items = []
        for e in page:
            e.course = g.cohort.program
            summary = otj_summary(e, by_status=otj.get(e.id, {}), program_setting=s)
            items.append({
                "enrollment_id": e.id, "name": e.user.full_name or e.user.email, "email": e.user.email,
                "progress_pct": float(e.progress_pct), "attended": attended.get(e.id, 0), "held": len(held_ids),
                "otj": {k: summary[k] for k in ("rag", "counted_min", "pending_min", "expected_min")},
                "company": e.org.name if e.org_id else None,
            })  # fmt: skip
    return {"items": items, "next_cursor": keyset.encode(page[-1].id) if len(rows) > limit else None}


class ConsoleTeachingMessageIn(Schema):
    title: str = Field(..., min_length=3, max_length=120)
    message: str = Field(..., min_length=1, max_length=2000)
    # made by the dialog when it opens: a retried or double-clicked send never reaches anyone twice
    key: UUID | None = None


class ConsoleTeachingMessageOut(Schema):
    sent: int


@router.post("/teaching/groups/{group_id}/message", response=ConsoleTeachingMessageOut)
def teaching_message(request, group_id: UUID, body: ConsoleTeachingMessageIn):
    """A notification (and email, by the template's switch) to every learner holding a place in
    my group, and nobody else."""
    from apps.engagement.notify import notify

    g = _my_group(request, group_id)
    title, message = html.plain(body.title, 120), html.plain(body.message, 2000)
    if len(title) < 3 or not message:
        raise ServiceError("invalid", "Add a title and a message.")
    with tenant_context(user_id=request.user.id, staff=True):
        learners = list(
            Enrollment.objects.filter(holds_place(), group=g).values_list("user_id", flat=True).distinct()
        )
    sent = notify(
        learners,
        "group_message",
        {
            "group": g.name,
            "title": title,
            "message": message,
            "tutor": request.user.full_name or "Your tutor",
        },
        url=f"/learn/{g.cohort.program.slug}/sessions",
        dedupe=f"group_message:{g.id}:{body.key or uuid.uuid4()}",
    )
    audit_request(request, "group.message", "group", g.id, {"title": title, "learners": len(learners)})
    return {"sent": len(sent)}


# ---------------------------------------------------------------- timetable
@router.get("/teaching/calendar", response=ConsoleDeliveryCalendarOut)
def teaching_calendar(request, start: date, end: date, group_id: UUID | None = None):
    """My groups' sessions and the workshops of their cohorts (or programme-wide) from `start`
    to `end` (inclusive, at most 42 days), with bank holidays and closures."""
    from apps.delivery.sessions import provider_tz

    _tutor(request)
    if end < start or (end - start).days >= MAX_DAYS:
        raise ServiceError("bad_range", f"Choose a range of 1 to {MAX_DAYS} days.")
    tz = provider_tz()
    lo = datetime.combine(start, time.min, tzinfo=tz)
    hi = datetime.combine(end + timedelta(days=1), time.min, tzinfo=tz)
    groups = Group.objects.filter(tutor_id=request.user.id)
    if group_id:
        groups = groups.filter(pk=group_id)
    cohort_ids = set(groups.values_list("cohort_id", flat=True))
    programme_ids = set(Cohort.objects.filter(pk__in=cohort_ids).values_list("program_id", flat=True))
    sessions = (
        LiveSession.objects.filter(group__in=groups, starts_at__gte=lo, starts_at__lt=hi)
        .select_related("group__cohort__program", "group__tutor")
        .order_by("starts_at", "id")[: MAX_EVENTS + 1]
    )
    events = [
        {"id": s.id, "kind": "session", "title": s.title, "starts_at": s.starts_at, "duration_min": s.duration_min,
         "status": s.status, "programme_title": s.group.cohort.program.title, "cohort_id": s.group.cohort_id,
         "cohort_name": s.group.cohort.name, "group_name": s.group.name,
         "tutor_name": request.user.full_name or request.user.email, "online": bool(s.join_url),
         "url": f"/teaching/groups/{s.group_id}"}
        for s in sessions
    ]  # fmt: skip
    workshops = (
        Workshop.objects.filter(starts_at__gte=lo, starts_at__lt=hi)
        .filter(Q(cohort_id__in=cohort_ids) | Q(cohort__isnull=True, program_id__in=programme_ids))
        .select_related("program", "cohort")
        .order_by("starts_at", "id")[: MAX_EVENTS + 1]
    )
    events += [
        {"id": w.id, "kind": "workshop", "title": w.title, "starts_at": w.starts_at, "duration_min": w.duration_min,
         "status": w.status, "programme_title": w.program.title, "cohort_id": w.cohort_id,
         "cohort_name": w.cohort.name if w.cohort else None, "group_name": None, "tutor_name": None,
         "online": bool(w.join_url), "url": "/teaching/workshops"}
        for w in workshops
    ]  # fmt: skip
    events.sort(key=lambda e: (e["starts_at"], str(e["id"])))
    divisions = _divisions(Cohort.objects.filter(pk__in=cohort_ids))
    seen: set = set()
    days_off = []
    for h in Holiday.objects.filter(date__gte=start, date__lte=end, division__in=divisions).order_by("date"):
        if (h.date, h.title) not in seen:
            seen.add((h.date, h.title))
            days_off.append({"starts_on": h.date, "ends_on": h.date, "title": h.title, "kind": "holiday",
                             "cohort_name": None})  # fmt: skip
    closures = Closure.objects.filter(starts_on__lte=end, ends_on__gte=start).filter(
        Q(cohort__isnull=True) | Q(cohort_id__in=cohort_ids)
    )
    days_off += [
        {"starts_on": x.starts_on, "ends_on": x.ends_on, "title": x.reason, "kind": "closure",
         "cohort_name": x.cohort.name if x.cohort else None}
        for x in closures.select_related("cohort").order_by("starts_on")[:200]
    ]  # fmt: skip
    return {"events": events[:MAX_EVENTS], "days_off": days_off, "truncated": len(events) > MAX_EVENTS}


# ---------------------------------------------------------------- registers and recordings
class ConsoleTeachingSessionPageOut(Schema):
    items: list[ConsoleTeachingSessionOut]
    next_cursor: str | None
    total: int | None  # first page only


def _past_page(qs, cursor, limit) -> dict:
    total = qs.count() if not cursor else None
    if after := _after(cursor, 2, datetime.fromisoformat):
        at, last = after
        qs = qs.filter(Q(starts_at__lt=at) | Q(starts_at=at, id__lt=last))
    rows = list(qs.order_by("-starts_at", "-id")[: limit + 1])
    page = rows[:limit]
    return {
        "items": _session_rows(page),
        "next_cursor": keyset.encode(page[-1].starts_at.isoformat(), page[-1].id)
        if len(rows) > limit
        else None,
        "total": total,
    }


@router.get("/teaching/registers", response=ConsoleTeachingSessionPageOut)
def teaching_registers(
    request, state: str = "to_take", group_id: UUID | None = None, cursor: str | None = None, limit: int = 30
):
    """My groups' sessions that have started, newest first. "to_take": nobody marked yet; "done":
    marked (by hand or from Teams)."""
    _tutor(request)
    qs = _ended(_sessions_qs(request).filter(status=LiveSession.Status.SCHEDULED), timezone.now())
    if group_id:
        qs = qs.filter(group_id=group_id)
    qs = qs.filter(_unmarked()) if state != "done" else qs.exclude(_unmarked())
    return _past_page(qs, cursor, clamp(limit, 100))


@router.get("/teaching/recordings", response=ConsoleTeachingSessionPageOut)
def teaching_recordings(
    request, state: str = "", group_id: UUID | None = None, cursor: str | None = None, limit: int = 30
):
    """My groups' sessions that have started, with their recording state. "missing": no recording
    yet (or the copy failed)."""
    _tutor(request)
    qs = _sessions_qs(request).filter(status=LiveSession.Status.SCHEDULED, starts_at__lt=timezone.now())
    if group_id:
        qs = qs.filter(group_id=group_id)
    if state == "missing":
        qs = qs.filter(recording__isnull=True).exclude(recording_status="pending")
    return _past_page(qs, cursor, clamp(limit, 100))


# ---------------------------------------------------------------- marking
@router.get("/teaching/marking", response=StudioGradingQueueOut)
def teaching_marking(request):
    """Hand-ins and essay answers from learners in my groups, oldest first."""
    _tutor(request)
    with tenant_context(user_id=request.user.id, staff=True):
        return grading_rows(_marking_scope(request))


def _my_submission(request, submission_id) -> Submission:
    _tutor(request)
    with tenant_context(user_id=request.user.id, staff=True):
        return get_object_or_404(
            Submission.objects.select_related("enrollment").filter(_marking_scope(request)), pk=submission_id
        )


@router.post("/teaching/marking/submissions/{submission_id}/grade", response=StudioGradeOut)
def teaching_grade_submission(request, submission_id: UUID, body: GradeIn):
    from apps.learning import services as learning

    sub = _my_submission(request, submission_id)
    with tenant_context(user_id=request.user.id, staff=True):
        sub = learning.grade_submission(submission=sub, score=body.score, grader=request.user,
                                        feedback=html.clean(body.feedback, 20000),
                                        rubric_scores=[{"criterion": html.plain(r.criterion, 200), "points": r.points}
                                                       for r in body.rubric_scores],
                                        return_for_resubmission=body.return_for_resubmission)  # fmt: skip
    audit_request(request, "submission.grade", "submission", sub.id, {"score": body.score})
    return {"status": sub.status, "passed": sub.passed}


@router.post("/teaching/marking/attempts/{attempt_id}/grade", response=StudioEssayGradeOut)
def teaching_grade_essay(request, attempt_id: UUID, body: EssayGradeIn):
    from apps.learning import services as learning

    _tutor(request)
    with tenant_context(user_id=request.user.id, staff=True):
        attempt = get_object_or_404(
            QuizAttempt.objects.select_related("enrollment").filter(_marking_scope(request)), pk=attempt_id
        )
        attempt = learning.grade_manual(attempt=attempt, question_id=body.question_id, points=body.points,
                                        feedback=html.plain(body.feedback, 5000), grader=request.user)  # fmt: skip
    audit_request(request, "attempt.grade", "quiz_attempt", attempt.id, {"question_id": body.question_id})
    return {"status": attempt.status, "passed": attempt.passed, "score_pct": float(attempt.score_pct or 0)}


@router.get("/teaching/marking/files/{file_id}", response=StudioResourceDownloadOut)
def teaching_submission_file(request, file_id: UUID):
    """A short-lived read link for a hand-in from my group."""
    import os

    _tutor(request)
    with tenant_context(user_id=request.user.id, staff=True):
        f = get_object_or_404(
            SubmissionFile.objects.select_related("asset").filter(
                submission__enrollment__group__tutor_id=request.user.id
            ),
            pk=file_id,
        )
    if not storage.configured():
        raise ServiceError("files_unavailable", "File storage is not configured.", status=503)
    key = f.asset.storage_key
    return {"url": storage.download_url(key, os.path.basename(key)), "expires_in": 3600}
