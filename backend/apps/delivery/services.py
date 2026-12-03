"""Delivery writes: cohorts, module start dates, groups, closures, bank holidays.

Callers check permissions first (console: cohorts.manage). These run with the staff RLS
key (console requests, or core.tenancy.tenant_context(staff=True) in jobs), because the
delivery tables are reference data: readable by all, written only by staff and jobs.
Every change that can move a date bumps the cached schedule.
"""

from __future__ import annotations

import logging
import secrets
from datetime import date, time, timedelta
from uuid import UUID

from django.conf import settings
from django.core.exceptions import ValidationError
from django.core.mail import EmailMessage, get_connection
from django.core.validators import validate_email
from django.db import IntegrityError, transaction
from django.db.models import Q
from django.db.models.functions import Lower
from django.utils import timezone

from apps.catalog.models import Course, Module
from core import html
from core.errors import ServiceError
from core.tenancy import tenant_context

from . import selectors
from .models import Closure, Cohort, CohortModule, Division, Group, Holiday, IntakeInterest

log = logging.getLogger(__name__)

MAX_RANGE_DAYS = 366  # one closure may cover at most a year


# ---------------------------------------------------------------- cohorts
def _program(program_id) -> Course:
    course = Course.objects.filter(pk=program_id, kind=Course.Kind.PROGRAM, deleted_at__isnull=True).first()
    if course is None:
        raise ServiceError("not_found", "Program not found.", status=404)
    return course


CLOSED = (Cohort.Status.FINISHED, Cohort.Status.CANCELLED)


def _refresh_end(cohort: Cohort) -> None:
    """Store the cohort's last teaching day, built fresh (not from the cache), and make the
    cached schedule stale once the transaction commits."""
    end = selectors.fresh_schedule(cohort).end_date
    if end != cohort.end_date:
        Cohort.objects.filter(pk=cohort.pk).update(end_date=end)
        cohort.end_date = end
    selectors.bump_schedule(cohort.id)


def refresh_end_dates(*, program_id=None) -> int:
    """Re-store the end date of every cohort still running or to come (optionally one
    program's), after a provider-wide change or a new program version. Returns how many
    changed. Bounded: finished and cancelled cohorts are skipped."""
    live = Cohort.objects.exclude(status__in=CLOSED).select_related("program")
    if program_id is not None:
        live = live.filter(program_id=program_id)
    changed = 0
    for cohort in live.iterator(chunk_size=200):
        before = cohort.end_date
        _refresh_end(cohort)
        changed += cohort.end_date != before
    return changed


def _open(cohort: Cohort) -> None:
    if cohort.status in CLOSED:
        raise ServiceError("cohort_closed", "A finished or cancelled cohort can't be changed.")


def _placed(*, cohort_id=None, group_id=None) -> int:
    if group_id is not None:
        return selectors.learner_counts(group_ids=[group_id]).get(group_id, 0)
    return selectors.learner_counts(cohort_ids=[cohort_id]).get(cohort_id, 0)


def _name(value: str) -> str:
    name = html.plain(value, 120).strip()
    if not name:
        raise ServiceError("missing_name", "Give it a name.")
    return name


INTAKE_FIELDS = ("booking_opens_on", "booking_closes_on", "min_learners", "slot_deadline")  # M37


def _check_intake(cohort: Cohort) -> None:
    """M37 (plan L6): the booking window, the minimum and the slot deadline. The database
    checks the window too; this gives a readable message first."""
    opens, closes, start = cohort.booking_opens_on, cohort.booking_closes_on, cohort.start_date
    if opens and closes and closes < opens:
        raise ServiceError("bad_booking_window", "Booking must close on or after the day it opens.")
    if closes and closes > start:
        raise ServiceError("bad_booking_window", "Booking must close on or before the start date.")
    if opens and opens > start:
        raise ServiceError("bad_booking_window", "Booking must open on or before the start date.")
    if cohort.min_learners is not None:
        if cohort.min_learners < 1:
            raise ServiceError("bad_minimum", "The minimum is at least 1 learner.")
        if cohort.capacity is not None and cohort.min_learners > cohort.capacity:
            raise ServiceError("bad_minimum", "The minimum can't be more than the places.")
    if cohort.slot_deadline and cohort.slot_deadline > start:
        raise ServiceError("bad_slot_deadline", "The slot deadline must be on or before the start date.")


@transaction.atomic
def create_cohort(
    *, program_id, name: str, start_date: date, calendar: str | None, capacity: int | None, by, **intake
) -> Cohort:
    """`calendar` None takes the provider's default (setting learning.program_calendar).
    `intake` may hold the M37 fields (INTAKE_FIELDS)."""
    program = _program(program_id)
    if program.live_version_id is None:
        raise ServiceError("not_published", "Publish the program before opening a cohort.")
    if calendar is None:
        from apps.platform.services import get_setting

        calendar = get_setting("learning.program_calendar")
    if calendar not in Division.values:
        raise ServiceError("bad_calendar", "Choose a bank holiday calendar.")
    cohort = Cohort(
        program=program, name=_name(name), start_date=start_date, calendar=calendar, capacity=capacity,
        created_by=by, **{k: v for k, v in intake.items() if k in INTAKE_FIELDS},
    )  # fmt: skip
    _check_intake(cohort)
    try:
        with transaction.atomic():
            cohort.save(force_insert=True)
    except IntegrityError:
        raise ServiceError("duplicate", "This program already has a cohort with that name.") from None
    _refresh_end(cohort)
    return cohort


TRANSITIONS = {
    Cohort.Status.PLANNED: {Cohort.Status.OPEN, Cohort.Status.CANCELLED},
    Cohort.Status.OPEN: {Cohort.Status.PLANNED, Cohort.Status.RUNNING, Cohort.Status.CANCELLED},
    Cohort.Status.RUNNING: {Cohort.Status.FINISHED},
    Cohort.Status.FINISHED: set(),
    Cohort.Status.CANCELLED: set(),
}


@transaction.atomic
def update_cohort(*, cohort: Cohort, **changes) -> Cohort:
    cohort = Cohort.objects.select_for_update().select_related("program").get(pk=cohort.pk)
    _open(cohort)
    before = (cohort.start_date, cohort.booking_opens_on, cohort.booking_closes_on)
    if "name" in changes and changes["name"] is not None:
        cohort.name = _name(changes["name"])
    if changes.get("start_date") is not None:
        if cohort.status == Cohort.Status.RUNNING:
            raise ServiceError("cohort_running", "The start date can't change once the cohort is running.")
        cohort.start_date = changes["start_date"]
    if changes.get("calendar") is not None:
        if changes["calendar"] not in Division.values:
            raise ServiceError("bad_calendar", "Choose a bank holiday calendar.")
        cohort.calendar = changes["calendar"]
    if "capacity" in changes:
        capacity = changes["capacity"]
        if capacity is not None and capacity < (placed := _placed(cohort_id=cohort.pk)):
            raise ServiceError("capacity", f"{placed} learners are already in this cohort.")
        cohort.capacity = capacity
    status = changes.get("status")
    if status is not None and status != cohort.status:
        if status not in TRANSITIONS[cohort.status]:
            raise ServiceError("bad_status", "That status change isn't allowed.")
        cohort.status = status
    for field in INTAKE_FIELDS:  # None clears the field
        if field in changes:
            setattr(cohort, field, changes[field])
    _check_intake(cohort)
    try:
        with transaction.atomic():
            cohort.save()
    except IntegrityError:
        raise ServiceError("duplicate", "This program already has a cohort with that name.") from None
    _refresh_end(cohort)
    after = (cohort.start_date, cohort.booking_opens_on, cohort.booking_closes_on)
    if cohort.announced_at is not None and after != before:
        tell_dates_changed(cohort)
    return cohort


@transaction.atomic
def set_module_start(*, cohort: Cohort, module_key: UUID, starts_on: date | None) -> None:
    """D16: optional per-module start date; None goes back to the automatic date."""
    cohort = Cohort.objects.select_for_update().select_related("program").get(pk=cohort.pk)
    _open(cohort)
    if not Module.objects.filter(version_id=cohort.program.live_version_id, module_key=module_key).exists():
        raise ServiceError("not_found", "Module not found in this program.", status=404)
    if starts_on is None:
        CohortModule.objects.filter(cohort=cohort, module_key=module_key).delete()
    else:
        if starts_on < cohort.start_date:
            raise ServiceError("bad_date", "A module can't start before the cohort.")
        CohortModule.objects.update_or_create(
            cohort=cohort, module_key=module_key, defaults={"starts_on": starts_on}
        )
    _refresh_end(cohort)


# ---------------------------------------------------------------- groups
def _check_times(weekday, starts_at: time | None, ends_at: time | None) -> None:
    if weekday is not None and not 0 <= weekday <= 6:
        raise ServiceError("bad_weekday", "Choose a day of the week.")
    if starts_at and ends_at and ends_at <= starts_at:
        raise ServiceError("bad_time", "The end time must be after the start time.")


def _check_tutor(tutor_id) -> None:
    if tutor_id is None:
        return
    from apps.identity.models import User
    from core.staff_perms import user_permissions

    tutor = User.objects.filter(pk=tutor_id, is_active=True).first()
    if tutor is None or "groups.teach" not in user_permissions(tutor):
        raise ServiceError("bad_tutor", "Choose a staff member who can teach groups.")


@transaction.atomic
def save_group(*, cohort: Cohort, group: Group | None = None, **fields) -> Group:
    _open(cohort)
    # lock an existing group: learning.placement.place locks it too, so a capacity change
    # and a placement can't both pass their checks at once
    group = Group.objects.select_for_update().get(pk=group.pk) if group else Group(cohort=cohort)
    if "name" in fields and fields["name"] is not None:
        group.name = html.plain(fields["name"], 80).strip()
    if not group.name:
        raise ServiceError("missing_name", "Give the group a name.")
    for f in ("weekday", "starts_at", "ends_at", "capacity", "tutor_id"):
        if f in fields:
            setattr(group, f, fields[f])
    if fields.get("status") is not None:
        if fields["status"] not in Group.Status.values:
            raise ServiceError("bad_status", "Unknown group status.")
        group.status = fields["status"]
    _check_times(group.weekday, group.starts_at, group.ends_at)
    if "tutor_id" in fields:
        _check_tutor(group.tutor_id)
    if not group._state.adding and group.capacity is not None:  # new rows: pk is still the db default
        placed = _placed(group_id=group.pk)
        if group.capacity < placed:
            raise ServiceError("capacity", f"{placed} learners are already in this group.")
    try:
        with transaction.atomic():
            group.save()
    except IntegrityError:
        raise ServiceError("duplicate", "This cohort already has a group with that name.") from None
    return group


@transaction.atomic
def delete_group(*, group: Group) -> None:
    """Only an empty group: ANY enrolment pointing at it (even an ended one, which keeps the
    record of where the learner studied) blocks the delete."""
    from apps.learning.models import Enrollment

    group = Group.objects.select_for_update().get(pk=group.pk)
    if Enrollment.objects.filter(group_id=group.pk).exists():
        raise ServiceError("not_empty", "This group has learners, past or present. Close it instead.")
    group.delete()


# ---------------------------------------------------------------- closures and holidays
@transaction.atomic
def add_closure(*, cohort: Cohort | None, starts_on: date, ends_on: date, reason: str, by) -> Closure:
    if cohort is not None:
        _open(cohort)
    if ends_on < starts_on:
        raise ServiceError("bad_range", "The end date must be on or after the start date.")
    if (ends_on - starts_on).days > MAX_RANGE_DAYS:
        raise ServiceError("bad_range", "A closure can cover at most a year.")
    reason = html.plain(reason, 200).strip()
    if not reason:
        raise ServiceError("missing_reason", "Say why the provider is closed.")
    closure = Closure.objects.create(
        cohort=cohort, starts_on=starts_on, ends_on=ends_on, reason=reason, created_by=by
    )
    _after_closure_change(cohort)
    return closure


@transaction.atomic
def delete_closure(*, closure: Closure) -> None:
    cohort = closure.cohort
    if cohort is not None:
        _open(cohort)
    closure.delete()
    _after_closure_change(cohort)


def _after_closure_change(cohort: Cohort | None) -> None:
    if cohort is not None:
        _refresh_end(cohort)
        return
    selectors.bump_schedule(None)  # provider-wide: every cohort's dates may move
    refresh_end_dates()  # inline: no worker needed, and the change and dates commit together


@transaction.atomic
def sync_holidays(payload: dict) -> int:
    """Upsert GOV.UK bank holidays (the bank-holidays.json shape) in ONE statement.
    Returns rows written. Only adds or updates days: a day GOV.UK drops is kept (it may
    already explain a break in a running cohort)."""
    rows: dict[tuple[str, date], Holiday] = {}
    for division in Division.values:
        for e in (payload.get(division) or {}).get("events") or []:
            try:
                day = date.fromisoformat(str(e["date"]))
            except (KeyError, TypeError, ValueError):
                continue
            title = html.plain(str(e.get("title") or "Bank holiday"), 120).strip() or "Bank holiday"
            rows[(division, day)] = Holiday(division=division, date=day, title=title)
    if rows:
        Holiday.objects.bulk_create(
            rows.values(), update_conflicts=True, unique_fields=["division", "date"], update_fields=["title"]
        )
        selectors.bump_schedule(None)
        refresh_end_dates()
    return len(rows)


# ---------------------------------------------------------------- program settings (M19)
@transaction.atomic
def save_program_settings(*, program_id, by, **fields):
    """Create or change a program's delivery settings. Only the given fields change."""
    from apps.catalog.models import KsbStandard

    from .models import ProgramSetting

    _program(program_id)
    setting, _ = ProgramSetting.objects.select_for_update().get_or_create(program_id=program_id)
    if "ksb_standard_id" in fields:
        sid = fields["ksb_standard_id"]
        if sid is not None and not KsbStandard.objects.filter(pk=sid).exists():
            raise ServiceError("not_found", "KSB standard not found.", status=404)
        setting.ksb_standard_id = sid
    if fields.get("otj_target_mode") is not None:
        if fields["otj_target_mode"] not in ProgramSetting.OtjTarget.values:
            raise ServiceError("bad_target", "Choose how the off-the-job target is measured.")
        setting.otj_target_mode = fields["otj_target_mode"]
    if fields.get("swap_cutoff_mode") is not None:
        if fields["swap_cutoff_mode"] not in ProgramSetting.SwapCutoff.values:
            raise ServiceError("bad_cutoff", "Choose how the seat swap cut-off is measured.")
        setting.swap_cutoff_mode = fields["swap_cutoff_mode"]
    for name in ("otj_target_value", "otj_amber_pct", "otj_daily_cap_min", "min_seats_per_line",
                 "swap_cutoff_value"):  # fmt: skip
        if fields.get(name) is not None:
            setattr(setting, name, fields[name])
    if setting.swap_cutoff_mode == ProgramSetting.SwapCutoff.PROGRESS and setting.swap_cutoff_value > 100:
        raise ServiceError("bad_cutoff", "A progress cut-off is a percentage, up to 100.")
    if setting.swap_cutoff_mode != ProgramSetting.SwapCutoff.NONE and not setting.swap_cutoff_value:
        raise ServiceError("missing_cutoff", "Give the seat swap cut-off a value.")
    if setting.otj_target_mode != ProgramSetting.OtjTarget.NONE and not setting.otj_target_value:
        raise ServiceError("missing_target", "Give the off-the-job target a value.")
    setting.updated_by = by
    setting.save()
    return setting


# ---------------------------------------------------------------- live intakes (M37, live intakes plan)
INTEREST_KEEP_DAYS = 730  # Q-L3: 24 months after the last email (or the sign-up, if never told)
TELL_BATCH = 500


def _day(d: date) -> str:
    return f"{d.day} {d:%B %Y}"  # "12 January 2027" (strftime's %-d isn't portable)


def _booking_sentence(cohort: Cohort, today: date) -> str:
    if cohort.booking_opens_on and cohort.booking_opens_on > today:
        return f"Booking opens on {_day(cohort.booking_opens_on)}."
    if cohort.booking_closes_on:
        return f"Booking closes on {_day(cohort.booking_closes_on)}."
    return ""


def _intake_context(cohort: Cohort) -> dict:
    return {
        "program": cohort.program.title,
        "intake": cohort.name,
        "start": _day(cohort.start_date),
        "booking": _booking_sentence(cohort, timezone.localdate()),
    }


@transaction.atomic
def announce_intake(*, cohort: Cohort, by) -> Cohort:
    """WP2: make a public intake visible and queue the messages (once only). The messages go
    out from a Celery task after commit, so the request stays fast."""
    cohort = Cohort.objects.select_for_update().select_related("program").get(pk=cohort.pk)
    if cohort.announced_at is not None:
        raise ServiceError("already_announced", "This intake has already been announced.")
    if cohort.private_org_id is not None:
        raise ServiceError("private_intake", "A private intake is never announced to the public.")
    if cohort.status not in (Cohort.Status.PLANNED, Cohort.Status.OPEN):
        raise ServiceError("cohort_not_open", "Only a planned or open intake can be announced.")
    if cohort.start_date is None:
        raise ServiceError("no_start_date", "Give the intake a start date first.")
    if cohort.start_date < timezone.localdate():
        raise ServiceError(
            "intake_started", "This intake has already started. Set a new start date to announce it."
        )
    now = timezone.now()
    Cohort.objects.filter(pk=cohort.pk).update(announced_at=now, announced_by=by, updated_at=now)
    cohort.announced_at, cohort.announced_by = now, by
    from .tasks import announce_intake_task

    cohort_id = str(cohort.id)
    transaction.on_commit(lambda: announce_intake_task.delay(cohort_id))
    return cohort


def _accounts(emails: list[str]) -> dict:
    """{lower-case email: user id} for active accounts with these emails (one query)."""
    from apps.identity.models import User

    if not emails:
        return {}
    rows = User.objects.annotate(addr=Lower("email")).filter(addr__in=emails, is_active=True)
    return dict(rows.values_list("addr", "id"))


class IntakeMailNotSent(Exception):
    """Some interest-list emails failed: their claim was released, so a retry sends only those."""


def _interest_wording(context: dict) -> tuple[str, str] | None:
    """The editable intake_announced wording for an email-only row, or None when email is
    switched off (platform switch, or the wording itself)."""
    from apps.engagement.models import NotificationTemplate
    from apps.engagement.notify import render
    from apps.platform.services import get_setting

    if not get_setting("notifications.email_enabled"):
        return None
    tpl = NotificationTemplate.objects.filter(code="intake_announced", is_active=True).first()
    if tpl is None or not tpl.email_enabled:
        return None
    context = {"platform": get_setting("general.platform_name"), **context}
    return render(tpl.title, context)[:200], render(tpl.body, context)[:5000]


def _interest_email(row: IntakeInterest, cohort: Cohort, wording: tuple[str, str]) -> EmailMessage:
    title, body = wording
    site = settings.FRONTEND_URL
    text = (
        f"{body}\n\n{site}/courses/{cohort.program.slug}\n\n"
        f"You asked us to tell you about new intakes of {cohort.program.title}. "
        f"To stop these emails, open {site}/interest/unsubscribe?token={row.unsubscribe_token}"
    )
    return EmailMessage(title, text, None, [row.email])


def _send_claimed(claimed: list, cohort: Cohort, wording: tuple[str, str]) -> tuple[int, list]:
    """Send the already-claimed email-only rows one by one, OUTSIDE any transaction (no row locks
    held during the mail calls). Returns (sent, the claims of the messages that failed)."""
    sent, failed = 0, []
    connection = get_connection(fail_silently=False)
    try:
        connection.open()
        for row, before in claimed:
            try:
                sent += connection.send_messages([_interest_email(row, cohort, wording)]) or 0
            except Exception:  # noqa: BLE001 - one address failing never stops the rest
                failed.append((row, before))
    finally:
        try:
            connection.close()
        except Exception:  # noqa: BLE001
            log.warning("mail connection did not close cleanly")
    return sent, failed


def tell_intake_announced(cohort_id) -> dict:
    """WP4: tell everyone who should hear about one announced public intake. Runs as a platform
    job: each step opens its own staff transaction. Each person hears once per intake:
    notify() dedupes on "intake:<id>", and interest rows remember the intake they were told about.
    Returns (and logs) counts only.

        1. the programme's interest list: accounts get a notification (with its email copy);
           rows without an account get an email with an unsubscribe link. Those rows are CLAIMED
           first (marked told, committed), then the emails go out; a failed message releases its
           claim and the job raises IntakeMailNotSent, so a retry sends only what failed
           (the pattern of engagement.notify.email_notifications);
        2. learners with an active personal recorded enrolment on the programme (any module);
        3. owners and admins of companies that have paid for seats on the programme."""
    from apps.corporate.models import ProgramSeatLine, ProgramSeatOrder
    from apps.engagement.notify import notify
    from apps.learning.models import Enrollment
    from apps.org.models import OrgMember

    with tenant_context(staff=True):
        cohort = (
            Cohort.objects.select_related("program")
            .filter(pk=cohort_id, announced_at__isnull=False, private_org__isnull=True)
            .first()
        )
        if cohort is None:
            return {}
        program = cohort.program
        base = _intake_context(cohort)
        learner = {**base, "action": "See the dates and book a place on the programme page."}
        # accounts on the interest list are told how to leave it (email-only rows get a link instead)
        stop = " To stop these messages, choose Stop telling me on that page."
        listed = {**learner, "action": learner["action"] + stop}
        wording = _interest_wording(learner)
    page, dedupe = f"/courses/{program.slug}", f"intake:{cohort.id}"
    done = {"interest_notified": 0, "interest_emailed": 0, "learners": 0, "company_admins": 0}
    told: set[str] = set()
    failures: list = []

    # 1. the interest list, in batches (keyset by id; rows another run holds are skipped)
    after = None
    while True:
        with tenant_context(staff=True):  # one short transaction per batch: claim, then commit
            qs = IntakeInterest.objects.select_for_update(skip_locked=True).filter(program=program)
            qs = qs.exclude(last_told_cohort_id=cohort.id)
            if after is not None:
                qs = qs.filter(id__gt=after)
            rows = list(qs.order_by("id")[:TELL_BATCH])
            if not rows:
                break
            after = rows[-1].id
            accounts = _accounts([r.email for r in rows if r.user_id is None])
            with_account = [r for r in rows if r.user_id or r.email in accounts]
            users = {str(r.user_id or accounts[r.email]) for r in with_account}
            done["interest_notified"] += len(
                notify(users, "intake_announced", listed, url=page, dedupe=dedupe)
            )
            told |= users
            email_only = [r for r in rows if not r.user_id and r.email not in accounts] if wording else []
            claimed = [(r, (r.last_told_cohort_id, r.last_told_at)) for r in email_only]
            now = timezone.now()
            IntakeInterest.objects.filter(id__in=[r.id for r in with_account + email_only]).update(
                last_told_at=now, last_told_cohort=cohort, updated_at=now
            )
        if claimed:  # committed: now send, holding no locks
            sent, failed = _send_claimed(claimed, cohort, wording)
            done["interest_emailed"] += sent
            failures += failed

    if failures:  # give the failed rows back, so a retry sends exactly those
        with tenant_context(staff=True):
            for row, (prev_cohort, prev_at) in failures:
                IntakeInterest.objects.filter(pk=row.pk, last_told_cohort_id=cohort.id).update(
                    last_told_cohort_id=prev_cohort, last_told_at=prev_at, updated_at=timezone.now()
                )

    with tenant_context(staff=True):
        # 2. recorded learners (personal access, not placed in an intake)
        learners = {
            str(u)
            for u in Enrollment.objects.filter(
                course_id=program.id, org__isnull=True, status=Enrollment.Status.ACTIVE, cohort__isnull=True
            ).values_list("user_id", flat=True)
        } - told
        done["learners"] = len(notify(learners, "intake_announced", learner, url=page, dedupe=dedupe))
        told |= learners

        # 3. admins of companies that bought seats on this programme (they book from the dashboard)
        buyers = ProgramSeatLine.objects.filter(
            offer__program_id=program.id, order__status=ProgramSeatOrder.Status.PAID
        ).values("org_id")
        admins = {
            str(u)
            for u in OrgMember.objects.filter(
                org_id__in=buyers, role__in=("owner", "admin"), removed_at__isnull=True
            ).values_list("user_id", flat=True)
        } - told
        company = {**base, "action": "Book seats for your team from your company dashboard."}
        done["company_admins"] = len(
            notify(admins, "intake_announced", company, url="/business", dedupe=dedupe)
        )
    log.info("intake %s announced: %s (%s emails failed)", cohort.id, done, len(failures))
    if failures:
        raise IntakeMailNotSent(f"{len(failures)} interest-list emails failed")
    return done


def tell_dates_changed(cohort: Cohort) -> list:
    """WP2: the start date or booking window of an announced intake moved: tell the people
    already booked on it (once per intake and day)."""
    from apps.engagement.notify import notify
    from apps.learning.models import Enrollment

    with tenant_context(staff=True):
        ids = set(
            Enrollment.objects.filter(cohort_id=cohort.id, status__in=("active", "completed")).values_list(
                "user_id", flat=True
            )
        )
    if not ids:
        return []
    today = timezone.localdate()
    return notify(ids, "intake_dates_changed", _intake_context(cohort), url=f"/learn/{cohort.program.slug}",
                  dedupe=f"intake_dates:{cohort.id}:{today.isoformat()}")  # fmt: skip


def join_interest(*, program_id, user=None, email: str = "", consent: bool = False) -> None:
    """WP3: "Tell me about the next intake". A signed-in person joins with their account's
    email; anyone else gives an email and must tick the consent box. Joining twice changes
    nothing, and the caller always answers the same way, so the list can't be probed."""
    program = Course.objects.filter(
        pk=program_id, kind=Course.Kind.PROGRAM, status="published", live_version__isnull=False,
        deleted_at__isnull=True, owner_org__isnull=True,
    ).first()  # fmt: skip
    if program is None:
        raise ServiceError("not_found", "Programme not found.", status=404)
    account = user if user is not None and user.is_authenticated else None
    if account is None and not consent:
        raise ServiceError("consent_required", "Tick the box to say we may email you.")
    address = ((account.email if account else email) or "").strip().lower()
    try:
        validate_email(address)
    except ValidationError:
        raise ServiceError("bad_email", "Enter a valid email address.") from None
    now = timezone.now()
    row = IntakeInterest(program=program, email=address, user=account, consent_at=now,
                         unsubscribe_token=secrets.token_urlsafe(32))  # fmt: skip
    with tenant_context(staff=True):  # the list is staff-only: this one insert runs as the platform
        IntakeInterest.objects.bulk_create([row], ignore_conflicts=True)
        if account is not None:  # an earlier email-only sign-up now belongs to the account
            IntakeInterest.objects.filter(program=program, email=address, user__isnull=True).update(
                user=account, updated_at=now
            )


def leave_interest(*, program_id, user) -> int:
    """A signed-in person leaves a programme's interest list ("Stop telling me"): their own row,
    matched by account or by their email. Returns how many rows were removed (0 or 1)."""
    with tenant_context(staff=True):
        removed, _ = IntakeInterest.objects.filter(
            Q(user=user) | Q(email=(user.email or "").lower()), program_id=program_id
        ).delete()
    return removed


def unsubscribe_interest(token: str) -> str | None:
    """Remove the interest row behind an unsubscribe link. Returns the programme's title, or None
    when the link is unknown or already used."""
    if not token or len(token) > 64:
        return None
    with tenant_context(staff=True):
        row = IntakeInterest.objects.select_related("program").filter(unsubscribe_token=token).first()
        if row is None:
            return None
        title = row.program.title
        row.delete()
    return title


def prune_interest(*, now=None) -> int:
    """WP6 (Q-L3): remove interest rows 24 months after the last email, or after the sign-up when
    they were never told. Returns how many were removed."""
    cutoff = (now or timezone.now()) - timedelta(days=INTEREST_KEEP_DAYS)
    with tenant_context(staff=True):
        old = IntakeInterest.objects.filter(
            Q(last_told_at__lt=cutoff) | Q(last_told_at__isnull=True, created_at__lt=cutoff)
        )
        return old.delete()[1].get(IntakeInterest._meta.label, 0)
