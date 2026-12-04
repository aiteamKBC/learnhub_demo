"""Live intakes, part 2 (M38; docs/features/live-intakes-v1/plan.md L1, L2, L6, L7, Q-L1, Q-L4).

Weekly slots, moving intake, and the minimum. This module sits in `corporate` because it works
on both kinds of booking: a personal live place (commerce OrderItem) and a company live seat
(ProgramSeatLine plus its allocations), and corporate is the app above both.

  * choose_slot       a learner (or the company admin, for a company seat) picks the weekly group
                      slot, until the intake starts
  * ask_for_slots     staff: the groups are ready, tell everyone booked without a slot
  * place_due_slots   daily: whoever has no slot after the deadline gets the group with most room
  * move_self         a personal learner moves to a later intake, until booking closes (L7)
  * minimum_due       daily: booking closed below the minimum; tell staff once
  * decide_minimum    staff: run anyway, move everyone, or cancel and refund in full (Q-L1)

Placement always goes through apps.learning.placement (capacity under a row lock)."""

from __future__ import annotations

import logging
from datetime import date

from django.db import transaction
from django.db.models import Q
from django.utils import timezone

from apps.catalog.models import Course
from apps.commerce import gateway
from apps.commerce import programs as selling
from apps.commerce.models import Currency, InstalmentPlan, Order, OrderItem, Payment, ProgramOffer, Refund
from apps.delivery.models import Cohort, Group
from apps.learning import placement
from apps.learning.models import Enrollment, EnrollmentModule
from apps.org.models import OrgMember
from apps.platform.services import audit
from core.errors import ServiceError
from core.tenancy import tenant_context

from .models import ProgramSeatAllocation as Allocation
from .models import ProgramSeatLine, ProgramSeatOrder

log = logging.getLogger(__name__)

COUNTED = placement.COUNTED
DAYS = ("Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday")
ADMIN_ROLES = (OrgMember.Role.OWNER, OrgMember.Role.ADMIN)


# ---------------------------------------------------------------- reads
def _clock(t) -> str:
    """6pm, 6:30pm, 12pm (British, no leading zero)."""
    h, m = t.hour, t.minute
    suffix = "am" if h < 12 else "pm"
    h12 = h % 12 or 12
    return f"{h12}{f':{m:02d}' if m else ''}{suffix}"


def slot_label(group: Group) -> str:
    """ "Tuesday 6pm to 8pm", or the group's name when its day or times aren't set."""
    if group.weekday is None or group.starts_at is None:
        return group.name
    day = DAYS[group.weekday]
    return (
        f"{day} {_clock(group.starts_at)} to {_clock(group.ends_at)}"
        if group.ends_at
        else f"{day} {_clock(group.starts_at)}"
    )


def members(cohort: Cohort):
    """Everyone holding a place in the intake (personal and company), with or without a group."""
    return Enrollment.objects.filter(cohort=cohort, status__in=COUNTED)


def waiting(cohort: Cohort):
    """Booked, but no weekly slot yet."""
    return members(cohort).filter(group__isnull=True)


def slot_open(cohort: Cohort, today: date | None = None) -> bool:
    """A slot can be chosen or changed until the intake starts."""
    today = today or timezone.localdate()
    return cohort.status in placement.PLACEABLE and today < cohort.start_date


def booking_closed(cohort: Cohort, today: date | None = None) -> bool:
    today = today or timezone.localdate()
    last = cohort.booking_closes_on or cohort.start_date
    return today > last


def below_minimum(cohort: Cohort, count: int | None = None) -> bool:
    if not cohort.min_learners:
        return False
    return (members(cohort).count() if count is None else count) < cohort.min_learners


def _slots(cohort: Cohort) -> list[dict]:
    """The intake's active groups with room, for a slot picker."""
    found = selling.intakes(cohort.program, cohort_id=cohort.id, org_id=cohort.private_org_id)
    pairs = found[0]["groups"] if found else []
    return [
        {"id": g.id, "label": slot_label(g), "weekday": g.weekday, "starts_at": g.starts_at,
         "ends_at": g.ends_at, "tutor_name": (g.tutor.full_name or None) if g.tutor_id else None,
         "full": spare == 0}
        for g, spare in pairs
    ]  # fmt: skip


def my_place(user, program: Course) -> dict | None:
    """A personal learner's live place in a programme: the intake, the slot, the choices left."""
    e = selling.personal_enrollment(user, program.id)
    if e is None or e.status not in COUNTED or e.cohort_id is None:
        return None
    cohort = Cohort.objects.get(pk=e.cohort_id)
    group = Group.objects.filter(pk=e.group_id).first() if e.group_id else None
    can_move = slot_open(cohort) and not booking_closed(cohort)
    later = []
    if can_move:
        later = [
            {"id": i["id"], "name": i["name"], "start_date": i["start_date"], "places_left": i["places_left"],
             "has_groups": i["has_groups"],
             "slots": [{"id": g.id, "label": slot_label(g), "full": spare == 0} for g, spare in i["groups"]]}
            for i in selling.intakes(program, announced=True)
            if i["id"] != cohort.id and i["booking_open"] and i["start_date"] > cohort.start_date
            and i["places_left"] != 0
        ]  # fmt: skip
    return {
        "enrollment_id": e.id,
        "cohort_id": cohort.id,
        "intake": cohort.name,
        "start_date": cohort.start_date,
        "slot_deadline": cohort.slot_deadline,
        "group_id": group.id if group else None,
        "slot": slot_label(group) if group else None,
        "can_choose": slot_open(cohort),
        "slots": _slots(cohort) if slot_open(cohort) else [],
        "can_move": can_move,
        "move_until": cohort.booking_closes_on or cohort.start_date,
        "later_intakes": later,
    }


# ---------------------------------------------------------------- choosing a slot
@transaction.atomic
def choose_slot(*, enrollment: Enrollment, group_id, by) -> Enrollment:
    """Put the learner in one weekly group of their own intake (or move them to another group of
    it), until the intake starts. Capacity is checked under a lock by placement.place."""
    e = Enrollment.objects.select_for_update().get(pk=enrollment.pk)
    if e.status not in COUNTED or e.cohort_id is None:
        raise ServiceError("no_live_place", "This learner has no live place to choose a slot for.")
    cohort = Cohort.objects.get(pk=e.cohort_id)
    if not slot_open(cohort):
        raise ServiceError("intake_started", "This intake has started. Ask us to change the slot.")
    group = Group.objects.filter(pk=group_id, cohort=cohort, status=Group.Status.ACTIVE).first()
    if group is None:
        raise ServiceError("bad_slot", "That slot isn't part of this intake.")
    if e.group_id == group.id:
        return e
    placement.place(group_id=group.id, users=[e.user], org_id=e.org_id)
    audit("intake.slot_chosen", "enrollment", e.id, actor_id=by.id, org_id=e.org_id,
          data={"cohort": str(cohort.id), "group": str(group.id)})  # fmt: skip
    e.refresh_from_db()
    return e


def company_slots(org_id, enrollment_ids=None) -> list[dict]:
    """A company's people holding live seats on intakes that haven't started: their slot and
    the choices (Q-L4: the company admin picks for each named person). Seats on an intake
    whose groups aren't set yet are listed with no choices. One row per person and intake."""
    qs = (
        Allocation.objects.filter(org_id=org_id, status=Allocation.Status.ACTIVE, line__cohort__isnull=False,
                                  line__refunded_at__isnull=True)
        .select_related("user", "enrollment", "enrollment__group", "line__cohort", "line__cohort__program")
        .order_by("line__cohort__start_date", "user__full_name")
    )  # fmt: skip
    if enrollment_ids is not None:
        qs = qs.filter(enrollment_id__in=list(enrollment_ids))
    rows, slot_cache, seen = [], {}, set()
    for a in qs[:500]:
        e, c = a.enrollment, a.line.cohort
        if e.id in seen or e.cohort_id != c.id or not slot_open(c):
            continue
        seen.add(e.id)
        if c.id not in slot_cache:
            slot_cache[c.id] = _slots(c)
        rows.append({
            "enrollment_id": e.id, "user_id": a.user_id, "name": a.user.full_name or a.user.email, "email": a.user.email,
            "program_id": c.program_id, "program": c.program.title, "cohort_id": c.id, "intake": c.name,
            "start_date": c.start_date, "slot_deadline": c.slot_deadline,
            "group_id": e.group_id, "slot": slot_label(e.group) if e.group_id else None,
            "slots": slot_cache[c.id],
        })  # fmt: skip
    return rows


def company_choose_slot(*, org_id, enrollment_id, group_id, by) -> Enrollment:
    """The company admin picks a slot for one of the company's seat holders (Q-L4)."""
    if not company_slots(org_id, enrollment_ids=[enrollment_id]):
        raise ServiceError(
            "not_found", "That person doesn't hold a live seat you can choose a slot for.", status=404
        )
    return choose_slot(enrollment=Enrollment.objects.get(pk=enrollment_id), group_id=group_id, by=by)


# ---------------------------------------------------------------- asking, and the deadline
def _program_url(program: Course) -> str:
    return f"/courses/{program.slug}"


def _company_admins(org_ids) -> list:
    if not org_ids:
        return []
    with tenant_context(staff=True):
        return list(
            OrgMember.objects.filter(org_id__in=list(org_ids), role__in=ADMIN_ROLES, removed_at__isnull=True)
            .values_list("user_id", flat=True)
            .distinct()
        )


@transaction.atomic
def ask_for_slots(*, cohort: Cohort, by) -> dict:
    """Staff: the groups are ready. Tell every booked learner without a slot (personal: the
    learner; company seats: the company's owners and admins) to choose by the slot deadline.
    Asking again the same day tells no one twice; the next day it reminds them."""
    from apps.engagement.notify import notify

    cohort = Cohort.objects.select_for_update().select_related("program").get(pk=cohort.pk)
    today = timezone.localdate()
    if not cohort.slot_deadline:
        raise ServiceError("no_slot_deadline", "Set a slot deadline first.")
    if cohort.slot_deadline < today or cohort.slot_deadline >= cohort.start_date:
        raise ServiceError(
            "bad_slot_deadline", "The slot deadline must be from today and before the start date."
        )
    if not Group.objects.filter(cohort=cohort, status=Group.Status.ACTIVE).exists():
        raise ServiceError("no_groups", "Add the groups (weekly slots) first.")
    rows = list(waiting(cohort).values_list("user_id", "org_id"))
    program = cohort.program
    ctx = {"program": program.title, "intake": cohort.name,
           "deadline": _long(cohort.slot_deadline)}  # fmt: skip
    dedupe = f"slots:{cohort.id}:{cohort.slot_deadline.isoformat()}:{today.isoformat()}"
    personal = [u for u, org in rows if org is None]
    orgs = {org for _, org in rows if org is not None}
    told = (
        notify(personal, "intake_choose_slot", ctx, url=_program_url(program), dedupe=dedupe)
        if personal
        else []
    )
    admins = _company_admins(orgs)
    told_admins = (
        notify(admins, "intake_choose_slot_company", ctx, url="/business/program-seats", dedupe=dedupe)
        if admins else []
    )  # fmt: skip
    Cohort.objects.filter(pk=cohort.pk).update(slots_asked_at=timezone.now(), updated_at=timezone.now())
    audit("intake.slots_asked", "cohort", cohort.id, actor_id=by.id,
          data={"learners": len(told), "company_admins": len(told_admins), "companies": len(orgs)})  # fmt: skip
    return {"learners": len(told), "company_admins": len(told_admins), "waiting": len(rows)}


def _long(d: date) -> str:
    return f"{d.day} {d.strftime('%B %Y')}"


def place_due_slots(today: date | None = None) -> int:
    """Daily: after an intake's slot deadline, give everyone still without a slot the group with
    the most room (L2), up to and including the start day. Someone who can't be placed (every
    group full) stays booked and the cohort managers are told, as at checkout. Returns how many
    were placed."""
    from apps.engagement.notify import notify

    today = today or timezone.localdate()
    placed = 0
    with tenant_context(staff=True):
        due = list(
            Cohort.objects.filter(slot_deadline__lt=today, start_date__gte=today, status__in=placement.PLACEABLE)
            .select_related("program")
        )  # fmt: skip
    for cohort in due:
        with tenant_context(staff=True):
            people = list(waiting(cohort).select_related("user"))
        for e in people:
            try:
                with tenant_context(staff=True):
                    selling._place(e, e.user, cohort, cohort.program)
                    e.refresh_from_db()
            except Exception:  # one learner never stops the rest
                log.warning("slot deadline: could not place enrolment %s", e.id, exc_info=True)
                continue
            if e.group_id:
                placed += 1
                group = Group.objects.get(pk=e.group_id)
                notify([e.user_id], "intake_slot_given",
                       {"program": cohort.program.title, "intake": cohort.name, "slot": slot_label(group)},
                       url=_program_url(cohort.program) if e.org_id is None else "/learn",
                       dedupe=f"slot_given:{e.id}:{cohort.id}")  # fmt: skip
    log.info("slot deadline: placed %s learners", placed)
    return placed


# ---------------------------------------------------------------- moving intake (L7)
@transaction.atomic
def move_self(*, user, program: Course, cohort_id, group_id=None) -> Enrollment:
    """A personal learner moves to a later announced intake with room, free of charge, until
    their intake's booking closes. Company seats move only through staff (seat swaps stay as
    they are)."""
    e = selling.personal_enrollment(user, program.id, lock=True)
    if e is None or e.status not in COUNTED or e.cohort_id is None:
        raise ServiceError("no_live_place", "You don't have a live place on this programme.")
    # an advisory lock, not FOR UPDATE: a learner may read an intake but never write it (RLS), so
    # FOR UPDATE would find no row (placement locks the same way)
    placement._advisory(f"placement-cohort:{e.cohort_id}")
    current = Cohort.objects.get(pk=e.cohort_id)
    if booking_closed(current) or not slot_open(current):
        raise ServiceError("move_closed", "Booking for your intake has closed. Contact us to move.")
    if str(current.id) == str(cohort_id):
        raise ServiceError("same_intake", "You're already on this intake.")
    found = selling.intakes(program, cohort_id=cohort_id, announced=True)
    if not found or not found[0]["booking_open"]:
        raise ServiceError("booking_closed", "Booking for that intake isn't open.")
    target = found[0]
    if target["start_date"] <= current.start_date:
        raise ServiceError("not_later", "You can only move to a later intake.")
    if target["places_left"] == 0:
        raise ServiceError("intake_full", "That intake is full. Choose another one.")
    group = selling.chosen_slot(target, group_id)
    if group is not None:
        placement.place(group_id=group.id, users=[user])
    else:  # the groups aren't set yet: booked on the intake (under its lock), slot chosen later
        placement.book_cohort(enrollment_ids=[e.pk], cohort_id=target["id"])
    _items_follow(cohort_from=current.id, cohort_to=target["id"], user_ids=[user.id])
    audit("intake.moved_self", "enrollment", e.id, actor_id=user.id,
          data={"from": str(current.id), "to": str(target["id"])})  # fmt: skip
    e.refresh_from_db()
    return e


# ---------------------------------------------------------------- the minimum (L6, Q-L1)
def minimum_due(today: date | None = None) -> int:
    """Daily: intakes whose booking has closed below their minimum and that staff haven't decided
    on yet. Staff who manage cohorts are told once per intake. Returns how many were flagged.
    "Closed" matches booking_closed(): the day after the closing date (or the start date)."""
    from apps.engagement.notify import notify_staff

    today = today or timezone.localdate()
    flagged = 0
    with tenant_context(staff=True):
        rows = list(
            Cohort.objects.filter(min_learners__isnull=False, minimum_decision="", status__in=placement.PLACEABLE)
            .filter(Q(booking_closes_on__lt=today) | Q(booking_closes_on__isnull=True, start_date__lt=today))
            .select_related("program")
        )  # fmt: skip
        for c in rows:
            count = members(c).count()
            if count >= c.min_learners:
                continue
            flagged += 1
            notify_staff("intake_below_minimum",
                         {"program": c.program.title, "intake": c.name, "count": str(count),
                          "minimum": str(c.min_learners)},
                         url=f"/curriculum/cohorts/{c.id}", dedupe=f"below_min:{c.id}",
                         perms=("cohorts.manage",))  # fmt: skip
    return flagged


def minimum_state(cohort: Cohort) -> dict:
    """For the staff cohort page: where the intake stands against its minimum."""
    count = members(cohort).count()
    return {
        "count": count,
        "minimum": cohort.min_learners,
        "below": below_minimum(cohort, count),
        "booking_closed": booking_closed(cohort),
        "decision": cohort.minimum_decision,
        "decided_at": cohort.minimum_decided_at,
        "moved_to_id": cohort.moved_to_id,
        "waiting_for_slot": waiting(cohort).count(),
    }


def move_targets(cohort: Cohort) -> list[dict]:
    """Other intakes of the same programme that could take everyone (public or this intake's own
    company), starting later."""
    count = members(cohort).count()
    out = []
    for i in selling.intakes(cohort.program, org_id=cohort.private_org_id, announced=True):
        if i["id"] == cohort.id or i["start_date"] <= cohort.start_date:
            continue
        out.append({"id": i["id"], "name": i["name"], "start_date": i["start_date"],
                    "places_left": i["places_left"],
                    "fits": i["places_left"] is None or i["places_left"] >= count})  # fmt: skip
    return out


def _combined(item: OrderItem) -> bool:
    """The live line shares its enrolment with other purchases or grants: the app can't tell
    what part of the access to end, so staff refund it by hand (as commerce.check_refund)."""
    try:
        selling.check_refund(item)
    except ServiceError:
        return True
    return False


def refund_preview(cohort: Cohort) -> list[dict]:
    """What cancelling would refund, booking by booking (personal lines and company lines), with
    why a booking still needs doing after a cancel ("" when it hasn't been tried)."""
    issues = cohort.refund_issues or {}
    rows = []
    for item in _personal_items(cohort):
        auto, amount = _item_refund_plan(item)
        rows.append({"kind": "personal", "id": item.id, "who": item.user.full_name or item.user.email,
                     "amount_minor": amount, "currency": item.order.currency_id,
                     "exponent": item.order.currency.exponent,
                     "automatic": auto and not _combined(item), "refunded": bool(item.refunded_at),
                     "why": issues.get(f"personal:{item.id}", "")})  # fmt: skip
    exponents = dict(Currency.objects.values_list("code", "exponent"))
    for line in _company_lines(cohort):
        rows.append({"kind": "company", "id": line.id, "who": line.org.name, "amount_minor": int(line.total_minor),
                     "currency": line.order.currency, "exponent": exponents.get(line.order.currency, 2),
                     "automatic": bool(line.order.payment_intent) or line.total_minor == 0,
                     "refunded": bool(line.refunded_at),
                     "why": issues.get(f"company:{line.id}", "")})  # fmt: skip
    return rows


def _personal_items(cohort: Cohort):
    return (
        OrderItem.objects.filter(cohort=cohort, offer__mode=ProgramOffer.Mode.LIVE,
                                 order__status__in=[Order.Status.PAID, Order.Status.PARTIALLY_REFUNDED])
        .select_related("order", "order__currency", "user", "offer")
        .order_by("created_at")
    )  # fmt: skip


def _company_lines(cohort: Cohort):
    return (
        ProgramSeatLine.objects.filter(cohort=cohort, order__status=ProgramSeatOrder.Status.PAID)
        .select_related("order", "org")
        .order_by("created_at")
    )


def _instalment_payments(order: Order):
    return Payment.objects.filter(order=order, status="succeeded")


def _item_refund_plan(item: OrderItem) -> tuple[bool, int]:
    """(automatic?, amount). A one-off payment refunds the line; a monthly plan refunds every
    payment made so far (Q-L1), each from its own Stripe payment (stored by payment intent, or
    by invoice, whose payment intent is looked up when refunding)."""
    order = item.order
    if InstalmentPlan.objects.filter(order=order).exists():
        pays = list(_instalment_payments(order))
        return all(p.provider_ref.startswith(("pi_", "in_")) for p in pays), sum(p.amount_minor for p in pays)
    return bool(order.stripe_payment_intent_id) or item.gross_minor == 0, int(item.gross_minor)


@transaction.atomic
def decide_minimum(*, cohort: Cohort, decision: str, by, target_id=None, reason: str = "") -> dict:
    """Staff decide on an intake that closed below its minimum: "run" (it runs anyway), "move"
    (everyone goes to a later intake of the same programme), or "cancel" (the intake won't run;
    everything paid for a place is refunded in full, Q-L1).

    Cancelling only records the decision here. The refunds run after it is committed
    (run_cancel_refunds, through a task), each booking in its own transaction, so a refund that
    Stripe accepted is never lost to a later failure and is never made twice. Cancelling again
    retries only the bookings still to do."""
    cohort = Cohort.objects.select_for_update().select_related("program").get(pk=cohort.pk)
    retry = decision == "cancel" and cohort.minimum_decision == "cancelled"
    if cohort.minimum_decision and not retry:
        raise ServiceError("already_decided", "A decision has already been made for this intake.")
    if decision not in ("run", "move", "cancel"):
        raise ServiceError("bad_decision", "Choose run, move or cancel.")
    if not retry and (not cohort.min_learners or not booking_closed(cohort) or not below_minimum(cohort)):
        raise ServiceError("not_below_minimum", "This intake isn't below its minimum after booking closed.")
    result: dict = {"decision": decision, "moved": 0, "refunds_started": False}
    stored = {"run": "run", "move": "moved", "cancel": "cancelled"}[decision]
    if decision == "move":
        result["moved"] = _move_everyone(cohort, target_id, by)
    if not retry:
        now = timezone.now()
        fields = {
            "minimum_decision": stored,
            "minimum_decided_at": now,
            "minimum_decided_by": by,
            "updated_at": now,
        }
        if decision in ("move", "cancel"):
            fields["status"] = Cohort.Status.CANCELLED
            _close_open_checkouts(cohort)
            if cohort.private_org_id:  # M40: its unpaid quote ends too
                from .private_intakes import intake_closed

                intake_closed(cohort, by)
        if decision == "move":
            fields["moved_to_id"] = target_id
        Cohort.objects.filter(pk=cohort.pk).update(**fields)
    if decision == "cancel":
        from .tasks import refund_cancelled_intake

        cohort_id, by_id = cohort.id, by.id
        note = (reason or "Intake cancelled below its minimum")[:300]
        transaction.on_commit(lambda: refund_cancelled_intake.delay(str(cohort_id), str(by_id), note))
        result["refunds_started"] = True
    audit("intake.minimum_decision", "cohort", cohort.id, actor_id=by.id,
          data={"decision": stored, "target": str(target_id or ""), "moved": result["moved"],
                "retry": retry})  # fmt: skip
    return result


def _close_open_checkouts(cohort: Cohort) -> None:
    """Nobody can still pay for a place on an intake that won't run: open Stripe checkout pages
    for it are closed. One paid a moment ago is caught when its payment lands (fulfil_item and
    program_seats.paid send it on, or tell staff)."""
    sessions = set(
        OrderItem.objects.filter(cohort=cohort, order__status=Order.Status.PENDING,
                                 order__stripe_session_id__isnull=False)
        .values_list("order__stripe_session_id", flat=True)
    )  # fmt: skip
    with tenant_context(staff=True):
        sessions |= set(
            ProgramSeatLine.objects.filter(
                cohort=cohort, order__status__in=(ProgramSeatOrder.Status.PENDING, ProgramSeatOrder.Status.QUOTE)
            )
            .exclude(order__stripe_session_id="")
            .values_list("order__stripe_session_id", flat=True)
        )  # fmt: skip
    for sid in sessions:
        try:
            gateway.expire_checkout_session(sid)
        except Exception:  # never blocks the decision; the late payment is still caught
            log.warning("intake closed: could not expire checkout %s", sid, exc_info=True)


def _items_follow(*, cohort_from, cohort_to, user_ids) -> None:
    """A personal live order line follows its learner to the new intake, so a later refund or
    cancellation finds it there (the slot chosen at checkout no longer applies)."""
    OrderItem.objects.filter(
        cohort_id=cohort_from, user_id__in=user_ids, offer__mode=ProgramOffer.Mode.LIVE
    ).update(cohort_id=cohort_to, group_id=None, updated_at=timezone.now())


def _move_everyone(cohort: Cohort, target_id, by) -> int:
    from apps.engagement.notify import notify

    target = (
        Cohort.objects.select_for_update()
        .filter(pk=target_id, program=cohort.program, status__in=placement.PLACEABLE)
        .first()
    )
    if target is None or target.id == cohort.id:
        raise ServiceError("bad_target", "Choose another intake of the same programme.")
    if target.private_org_id and target.private_org_id != cohort.private_org_id:
        raise ServiceError("bad_target", "That intake belongs to another company.")
    if target.start_date <= cohort.start_date:
        raise ServiceError("not_later", "Choose an intake that starts later.")
    people = list(members(cohort).select_related("user"))
    fits = next((t for t in move_targets(cohort) if t["id"] == target.id), None)
    if fits is None or not fits["fits"]:
        raise ServiceError("target_too_small", f"That intake hasn't room for all {len(people)} learners.")
    # booked on the target under its lock, so its capacity holds against checkouts in flight
    placement.book_cohort(enrollment_ids=[e.pk for e in people], cohort_id=target.id)
    # company seats follow their learners: the line now names the new intake
    ProgramSeatLine.objects.filter(cohort=cohort).update(cohort=target, updated_at=timezone.now())
    _items_follow(cohort_from=cohort.id, cohort_to=target.id, user_ids=[e.user_id for e in people])
    has_groups = Group.objects.filter(cohort=target, status=Group.Status.ACTIVE).exists()
    no_time = target.slot_deadline is None or target.slot_deadline < timezone.localdate()
    for e in people:
        e.cohort_id, e.group_id = target.id, None
        if has_groups and no_time:
            selling._place(e, e.user, target, cohort.program)  # no time left to choose: most room
    if not has_groups:
        personal_action = company_action = "We'll ask you to choose your weekly slot before it starts."
    elif no_time:
        personal_action = company_action = "We've put you in the weekly group with the most room."
    else:
        personal_action = "Choose your weekly slot on the programme page."
        company_action = "Your company will choose your weekly slot."
    ctx = {"program": cohort.program.title, "old": cohort.name, "intake": target.name,
           "start": _long(target.start_date)}  # fmt: skip
    for e in people:
        notify([e.user_id], "intake_moved",
               {**ctx, "action": personal_action if e.org_id is None else company_action},
               url=_program_url(cohort.program) if e.org_id is None else "/learn",
               dedupe=f"moved:{cohort.id}:{e.id}")  # fmt: skip
    orgs = {e.org_id for e in people if e.org_id}
    if orgs and has_groups and not no_time:  # the company admins choose the slots (Q-L4)
        notify(_company_admins(orgs), "intake_choose_slot_company",
               {"program": cohort.program.title, "intake": target.name, "deadline": _long(target.slot_deadline)},
               url="/business/program-seats", dedupe=f"moved_slots:{cohort.id}:{target.id}")  # fmt: skip
    return len(people)


# ---------------------------------------------------------------- cancel and refund (Q-L1)
MANUAL_COMBINED = "This place shares its access with other purchases. Refund it by hand."
STRIPE_FAILED = "Stripe didn't accept the refund. Try again, or refund it by hand."


def run_cancel_refunds(cohort_id, by_id, note: str = "") -> dict:
    """The refunds of a cancelled intake. Each booking is its own transaction: Stripe first (a
    refund keyed to the booking or payment, so repeating it never refunds twice), then the
    records, committed before the next booking. A booking that can't be refunded automatically
    is kept in cohort.refund_issues with the reason, for staff to retry or mark done by hand."""
    from apps.engagement.notify import notify
    from apps.identity.models import User

    with tenant_context(staff=True):
        cohort = Cohort.objects.select_related("program").get(pk=cohort_id)
        by = User.objects.get(pk=by_id)
        items = [i.pk for i in _personal_items(cohort) if not i.refunded_at]
        lines = [ln.pk for ln in _company_lines(cohort) if not ln.refunded_at]
    program = cohort.program
    refunded, issues = [], {}
    for pk in items:
        key = f"personal:{pk}"
        try:
            with tenant_context(staff=True):
                item = OrderItem.objects.select_related("order", "order__currency").get(pk=pk)
                amount = _refund_personal(item, by, note)
                notify([item.user_id], "intake_cancelled",
                       {"program": program.title, "intake": cohort.name,
                        "refund": "We've refunded everything you paid for this place in full."},
                       url=_program_url(program), dedupe=f"cancelled:{cohort.id}:{pk}")  # fmt: skip
            refunded.append({"kind": "personal", "id": str(pk), "amount_minor": amount})
        except ServiceError as err:
            issues[key] = err.message
        except Exception:
            log.warning("intake cancel: refund failed for item %s", pk, exc_info=True)
            issues[key] = STRIPE_FAILED
    for pk in lines:
        key = f"company:{pk}"
        try:
            with tenant_context(staff=True):
                line = ProgramSeatLine.objects.get(pk=pk)
                learners = _refund_company_line(line, by)
                if learners:
                    notify(learners, "intake_cancelled",
                           {"program": program.title, "intake": cohort.name,
                            "refund": "Your company has been refunded for your place."},
                           url="/learn", dedupe=f"cancelled:{cohort.id}:line:{pk}")  # fmt: skip
            refunded.append({"kind": "company", "id": str(pk), "amount_minor": int(line.total_minor)})
        except ServiceError as err:
            issues[key] = err.message
        except Exception:
            log.warning("intake cancel: refund failed for seat line %s", pk, exc_info=True)
            issues[key] = STRIPE_FAILED
    with tenant_context(staff=True):
        # anyone left on the intake without a paid line (staff placements, free places) loses the place only
        members(cohort).update(cohort_id=None, group_id=None, updated_at=timezone.now())
        Cohort.objects.filter(pk=cohort.pk).update(refund_issues=issues, updated_at=timezone.now())
        audit("intake.cancel_refunds", "cohort", cohort.id, actor_id=by.id,
              data={"refunded": len(refunded), "to_do": len(issues)})  # fmt: skip
    return {"refunded": refunded, "to_do": [{"key": k, "why": v} for k, v in issues.items()]}


def _refund_personal(item: OrderItem, by, note: str) -> int:
    """Refund one personal live line in full and end what it bought. Returns the amount."""
    item = OrderItem.objects.select_for_update().select_related("order", "order__currency").get(pk=item.pk)
    if item.refunded_at:
        return 0
    if _combined(item):
        raise ServiceError("manual_refund", MANUAL_COMBINED)
    order = Order.objects.select_for_update().select_related("currency").get(pk=item.order_id)
    cur = order.currency
    plan = InstalmentPlan.objects.select_for_update().filter(order=order).first()
    refs = []
    if plan is not None:
        pays = list(_instalment_payments(order).select_for_update())
        intents = {p.id: gateway.invoice_payment_intent(p.provider_ref) for p in pays}
        if not all(intents.values()):
            raise ServiceError(
                "manual_refund",
                "Some monthly payments have no Stripe payment to refund. Refund them by hand.",
            )
        amount = sum(p.amount_minor for p in pays)
        for p in pays:
            refs.append(gateway.refund_once(payment_intent=intents[p.id],
                                            amount=gateway.to_stripe_amount(p.amount_minor, cur.code, cur.exponent),
                                            key=f"intake-refund-pay-{p.id}"))  # fmt: skip
        Payment.objects.filter(pk__in=[p.pk for p in pays]).update(
            status="refunded", updated_at=timezone.now()
        )
        if plan.stripe_subscription_id and plan.status not in (InstalmentPlan.Status.COMPLETED,
                                                               InstalmentPlan.Status.CANCELLED):  # fmt: skip
            gateway.cancel_subscription(plan.stripe_subscription_id)
        InstalmentPlan.objects.filter(pk=plan.pk).update(status=InstalmentPlan.Status.CANCELLED,
                                                         updated_at=timezone.now())  # fmt: skip
    else:
        amount = int(item.gross_minor)
        if amount > 0:
            if not order.stripe_payment_intent_id:
                raise ServiceError(
                    "manual_refund", "This payment has no Stripe reference. Refund it by hand."
                )
            refs.append(gateway.refund_once(payment_intent=order.stripe_payment_intent_id,
                                            amount=gateway.to_stripe_amount(amount, cur.code, cur.exponent),
                                            key=f"intake-refund-item-{item.id}"))  # fmt: skip
    _close_personal(item, order, by, note, amount, refs)
    return amount


def _close_personal(item: OrderItem, order: Order, by, note: str, amount: int, refs: list) -> None:
    """The records once the money is back (by Stripe or by hand): the refund, the order's status,
    and the place itself."""
    from apps.commerce.signals import notify_item_refunded

    now = timezone.now()
    Refund.objects.update_or_create(
        item=item,
        defaults={"user_id": item.user_id, "amount_minor": amount, "reason": note, "requested_by": by,
                  "status": Refund.Status.SUCCEEDED, "provider_ref": ",".join(refs)[:64]},
    )  # fmt: skip
    OrderItem.objects.filter(pk=item.pk).update(refunded_at=now, updated_at=now)
    remaining = order.items.filter(refunded_at__isnull=True).exclude(pk=item.pk).exists()
    Order.objects.filter(pk=order.pk).update(
        status=Order.Status.PARTIALLY_REFUNDED if remaining else Order.Status.REFUNDED, updated_at=now
    )
    _end_personal_place(item, now)
    notify_item_refunded(item.id)
    audit("intake.item_refunded", "order_item", item.id, actor_id=by.id,
          data={"amount_minor": amount, "refs": refs})  # fmt: skip


def _end_personal_place(item: OrderItem, now) -> None:
    """The live place ends. The enrolment keeps whatever else the learner paid for (another line,
    tokens, a staff grant); with nothing else it is revoked (progress kept)."""
    if item.is_upgrade:  # M39: only the live place (or that module's live) ends; recorded stays
        selling.refunded(item)
        return
    EnrollmentModule.objects.filter(source_ref=item.id).delete()
    e = Enrollment.objects.filter(pk=item.enrollment_id).first() if item.enrollment_id else None
    if e is None:
        return
    others = (
        OrderItem.objects.filter(user_id=item.user_id, course_id=item.course_id, offer__isnull=False,
                                 refunded_at__isnull=True,
                                 order__status__in=[Order.Status.PAID, Order.Status.PARTIALLY_REFUNDED])
        .exclude(pk=item.pk).exists()
        or EnrollmentModule.objects.filter(enrollment=e).exists()
    )  # fmt: skip
    fields = {"cohort_id": None, "group_id": None, "updated_at": now}
    revoke = not others and e.source_ref == item.id
    if revoke:
        fields["status"] = Enrollment.Status.REVOKED
    Enrollment.objects.filter(pk=e.pk).update(**fields)
    if revoke:
        from apps.learning import live

        live.cancel_future_bookings(e.id)


def _refund_company_line(line: ProgramSeatLine, by) -> list:
    """Refund a company's live seat line in full, release its seats and end those places.
    Returns the learners who held the seats."""
    line = ProgramSeatLine.objects.select_for_update().select_related("order").get(pk=line.pk)
    if line.refunded_at:
        return []
    order = line.order
    ref = ""
    if line.total_minor > 0:
        if not order.payment_intent:
            raise ServiceError(
                "manual_refund", "This company payment has no Stripe reference. Refund it by hand."
            )
        found = Currency.objects.filter(code=order.currency).values_list("exponent", flat=True).first()
        ref = gateway.refund_once(payment_intent=order.payment_intent,
                                  amount=gateway.to_stripe_amount(int(line.total_minor), order.currency,
                                                                  2 if found is None else found),
                                  key=f"intake-refund-line-{line.id}")  # fmt: skip
    return _close_company_line(line, by, ref)


def _close_company_line(line: ProgramSeatLine, by, ref: str) -> list:
    """The records once a company line's money is back: the line is refunded, its seats are
    released (places end), seats kept for open invites are freed and open swaps are cancelled."""
    from .models import ProgramSeatHold, SeatSwapRequest
    from .program_seats import _resync

    now = timezone.now()
    ProgramSeatLine.objects.filter(pk=line.pk).update(refunded_at=now, refund_ref=ref[:64], updated_at=now)
    seats = list(
        Allocation.objects.filter(line=line, status=Allocation.Status.ACTIVE).select_related("enrollment")
    )
    SeatSwapRequest.objects.filter(
        allocation__line=line,
        status__in=(SeatSwapRequest.Status.PENDING_COMPANY, SeatSwapRequest.Status.PENDING_PROVIDER),
    ).update(
        status=SeatSwapRequest.Status.CANCELLED, decision_note="The intake was cancelled.", updated_at=now
    )
    ProgramSeatHold.objects.filter(line=line, claimed_at__isnull=True, released_at__isnull=True).update(
        released_at=now, updated_at=now
    )
    Allocation.objects.filter(pk__in=[a.pk for a in seats]).update(
        status=Allocation.Status.RELEASED, released_at=now, released_by=by, updated_at=now
    )
    for a in seats:
        _resync(a.enrollment)
    audit("program_seats.intake_refund", "program_seat_line", line.id, actor_id=by.id, org_id=line.org_id,
          data={"amount_minor": int(line.total_minor), "seats": len(seats), "ref": ref})  # fmt: skip
    return [a.user_id for a in seats]


@transaction.atomic
def mark_refunded_by_hand(*, cohort: Cohort, kind: str, booking_id, by, note: str = "") -> dict:
    """Staff refunded a booking of a cancelled intake outside the app (in Stripe, or by bank
    transfer): record it and end the place, without calling Stripe for the money. A monthly
    plan's subscription is still stopped, so no further payment is taken."""
    from apps.engagement.notify import notify

    cohort = Cohort.objects.select_for_update().select_related("program").get(pk=cohort.pk)
    if cohort.minimum_decision != "cancelled":
        raise ServiceError("not_cancelled", "Only bookings of a cancelled intake are refunded here.")
    note = (note or "Refunded by hand after the intake was cancelled")[:300]
    program = cohort.program
    if kind == "personal":
        item = (
            OrderItem.objects.select_for_update().select_related("order", "order__currency")
            .filter(pk=booking_id, cohort=cohort).first()
        )  # fmt: skip
        if item is None:
            raise ServiceError("not_found", "That booking isn't on this intake.", status=404)
        if not item.refunded_at:
            order = Order.objects.select_for_update().get(pk=item.order_id)
            plan = InstalmentPlan.objects.select_for_update().filter(order=order).first()
            if plan is not None:
                pays = list(_instalment_payments(order))
                amount = sum(p.amount_minor for p in pays)
                Payment.objects.filter(pk__in=[p.pk for p in pays]).update(
                    status="refunded", updated_at=timezone.now()
                )
                if plan.stripe_subscription_id and plan.status not in (InstalmentPlan.Status.COMPLETED,
                                                                       InstalmentPlan.Status.CANCELLED):  # fmt: skip
                    gateway.cancel_subscription(plan.stripe_subscription_id)
                InstalmentPlan.objects.filter(pk=plan.pk).update(status=InstalmentPlan.Status.CANCELLED,
                                                                 updated_at=timezone.now())  # fmt: skip
            else:
                amount = int(item.gross_minor)
            _close_personal(item, order, by, note, amount, ["by_hand"])
            notify([item.user_id], "intake_cancelled",
                   {"program": program.title, "intake": cohort.name,
                    "refund": "We've refunded everything you paid for this place in full."},
                   url=_program_url(program), dedupe=f"cancelled:{cohort.id}:{item.id}")  # fmt: skip
    elif kind == "company":
        line = ProgramSeatLine.objects.select_for_update().filter(pk=booking_id, cohort=cohort).first()
        if line is None:
            raise ServiceError("not_found", "That booking isn't on this intake.", status=404)
        if not line.refunded_at:
            learners = _close_company_line(line, by, "by_hand")
            if learners:
                notify(learners, "intake_cancelled",
                       {"program": program.title, "intake": cohort.name,
                        "refund": "Your company has been refunded for your place."},
                       url="/learn", dedupe=f"cancelled:{cohort.id}:line:{line.id}")  # fmt: skip
    else:
        raise ServiceError("bad_kind", "Choose a personal or a company booking.")
    issues = dict(cohort.refund_issues or {})
    issues.pop(f"{kind}:{booking_id}", None)
    Cohort.objects.filter(pk=cohort.pk).update(refund_issues=issues, updated_at=timezone.now())
    audit("intake.refunded_by_hand", "cohort", cohort.id, actor_id=by.id,
          data={"kind": kind, "id": str(booking_id), "note": note})  # fmt: skip
    return {"kind": kind, "id": str(booking_id), "to_do": len(issues)}
