"""Private intakes for businesses (M40; live intakes plan L5, L9).

    request      a company owner or admin asks for its own intake of a programme: a live offer
                 (the whole programme or one module), seats, the earliest start and the days and
                 times that suit them
    build        staff build the private intake: a delivery Cohort with private_org set. It is
                 never announced and only this company sees it (commerce.programs.intakes)
    quote        staff quote a total or a per-seat price, valid until a date
    accept       the company accepts: a ProgramSeatOrder (status "quote", so it never clashes
                 with the company's one open draft) with one live line at the quoted price
    pay          by card (Stripe Checkout, handled by program_seats.paid like any seat order) or
                 by Stripe invoice (kind "private_intake", handled by invoice_paid below)
    decline / withdraw / refuse
                 the company says no to the quote, takes its request back, or staff can't run it

Money rules are the same as everywhere: the browser sends ids and the quote is read from the
database. Once paid, the seats are ordinary programme seats (allocate, slots, swaps, refunds).
"""

from __future__ import annotations

import logging
from datetime import date, timedelta

from django.conf import settings
from django.db import transaction
from django.utils import timezone

from apps.commerce import gateway
from apps.commerce.models import Currency, ProgramOffer
from apps.commerce.pricing import format_money
from apps.delivery.models import Cohort
from apps.org.models import Organization
from apps.platform.services import audit
from core.errors import ServiceError
from core.html import plain

from . import program_seats as seats
from .models import IntakeRequest as Req
from .models import ProgramSeatLine as Line
from .models import ProgramSeatOrder as Order

log = logging.getLogger(__name__)

KIND = "private_intake"  # Stripe invoice metadata kind
MAX_OPEN = 5  # open requests per company
OPEN = (Req.Status.SUBMITTED, Req.Status.QUOTED)
STAFF_URL = "/curriculum/intake-requests"
COMPANY_URL = "/business/intake-requests"
LIVE_COHORT = (Cohort.Status.PLANNED, Cohort.Status.OPEN)


def _exponent(code: str) -> int:
    return Currency.objects.filter(code=code).values_list("exponent", flat=True).first() or 2


def _money(minor: int, code: str) -> str:
    return format_money(minor, code, _exponent(code))


def _day(d: date) -> str:
    return f"{d.day} {d:%B %Y}"


def _tell_staff(code: str, req: Req, ctx: dict) -> None:
    from apps.engagement.notify import notify_staff

    notify_staff(code, ctx, url=f"{STAFF_URL}?open={req.id}", dedupe=f"{code}:{req.id}:{req.status}",
                 perms=("companies.manage",))  # fmt: skip


def _tell_company(code: str, req: Req, ctx: dict) -> None:
    from apps.engagement.notify import notify

    notify(seats._company_approvers(req.org_id), code, ctx, url=COMPANY_URL,
           dedupe=f"{code}:{req.id}:{req.quoted_at or req.status}")  # fmt: skip


def _locked(request_id, *, org_id=None) -> Req:
    qs = Req.objects.select_for_update().filter(pk=request_id)  # no join: RLS and the lock stay on one table
    if org_id is not None:
        qs = qs.filter(org_id=org_id)
    req = qs.first()
    if req is None:
        raise ServiceError("not_found", "Request not found.", status=404)
    return req


# ================================================================ the company
def offers(org: Organization) -> list[dict]:
    """The live offers a company may ask its own intake for: the seat catalogue's live offers."""
    rows = []
    for p in seats.catalogue(org)["programs"]:
        for o in p["offers"]:
            if o["mode"] == ProgramOffer.Mode.LIVE:
                rows.append({"offer_id": o["id"], "program_id": p["id"], "program_title": p["title"],
                             "module_title": o["module_title"], "min_seats": p["min_seats"]})  # fmt: skip
    return rows


@transaction.atomic
def request_intake(*, org: Organization, user, offer_id, seats_wanted: int, earliest_start: date, times: str,
                   notes: str) -> Req:  # fmt: skip
    offer = seats._offers_qs().filter(pk=offer_id, mode=ProgramOffer.Mode.LIVE).first()
    if offer is None:
        raise ServiceError("not_for_sale", "That programme isn't taught live at the moment.")
    if offer.module_key is not None and (offer.program_id, offer.module_key) not in seats._titles(
        [offer.program]
    ):
        raise ServiceError("not_for_sale", "That module isn't for sale at the moment.")
    least = seats._settings([offer.program_id])[offer.program_id].min_seats_per_line
    if not least <= seats_wanted <= seats.MAX_SEATS:
        raise ServiceError("bad_seats", f"Ask for between {least} and {seats.MAX_SEATS} seats.")
    if earliest_start < timezone.localdate() + timedelta(days=7):
        raise ServiceError("too_soon", "Choose a start at least a week from today.")
    seats._lock(f"intake-requests:{org.id}")
    if Req.objects.filter(org_id=org.id, status__in=OPEN).count() >= MAX_OPEN:
        raise ServiceError(
            "too_many", f"You already have {MAX_OPEN} requests waiting. Wait for a quote first."
        )
    req = Req.objects.create(
        org_id=org.id, program_id=offer.program_id, offer=offer, seats=seats_wanted, earliest_start=earliest_start,
        times=plain(times)[:300], notes=plain(notes)[:2000], requested_by=user, currency=org.billing_currency,
    )  # fmt: skip
    _tell_staff("intake_requested", req, {"company": org.name, "program": offer.program.title,
                                          "seats": str(seats_wanted), "start": _day(earliest_start)})  # fmt: skip
    audit("intake_request.create", "intake_request", req.id, org_id=org.id, data={"seats": seats_wanted})
    return req


def company_requests(org_id) -> list[Req]:
    return list(
        Req.objects.filter(org_id=org_id)
        .select_related("program", "offer", "cohort", "order")
        .order_by("-created_at")[:50]
    )


@transaction.atomic
def withdraw(*, org_id, request_id, user) -> Req:
    req = _locked(request_id, org_id=org_id)
    if req.status not in OPEN:
        raise ServiceError("not_open", "Only a request still waiting for an answer can be withdrawn.")
    _end(req, Req.Status.WITHDRAWN, user)
    return req


@transaction.atomic
def decline(*, org_id, request_id, user) -> Req:
    req = _locked(request_id, org_id=org_id)
    if req.status != Req.Status.QUOTED:
        raise ServiceError("not_quoted", "There is no quote to decline.")
    _end(req, Req.Status.DECLINED, user)
    _tell_staff("intake_quote_answered", req, _answer_ctx(req, "declined"))
    return req


def _answer_ctx(req: Req, answer: str) -> dict:
    org = Organization.objects.only("name").get(pk=req.org_id)
    intake = Cohort.objects.filter(pk=req.cohort_id).values_list("name", flat=True).first() or ""
    return {"company": org.name, "program": req.program.title, "intake": intake, "answer": answer}


def _end(req: Req, status: str, user, note: str = "") -> None:
    """A request that ends before payment: its unpaid order, if any, can never be paid."""
    if req.order_id:
        order = Order.objects.select_for_update().get(pk=req.order_id)
        if order.status == Order.Status.PAID:
            raise ServiceError("already_paid", "This intake has been paid for. Refund it instead.")
        if order.stripe_session_id and gateway.expire_checkout_session(order.stripe_session_id) == "paid":
            raise ServiceError(
                "already_paid", "This intake has just been paid for. Refresh the page in a moment."
            )
        if req.stripe_invoice_id:
            _void(req.stripe_invoice_id)
        Order.objects.filter(pk=order.pk).update(status=Order.Status.EXPIRED, updated_at=timezone.now())
    req.status = status
    req.decided_by = user
    req.decided_at = timezone.now()
    if note:
        req.staff_note = note
    req.save(update_fields=["status", "decided_by", "decided_at", "staff_note", "updated_at"])
    _cancel_empty_intake(req)
    audit(f"intake_request.{status}", "intake_request", req.id, org_id=req.org_id)


def _cancel_empty_intake(req: Req) -> None:
    """The private intake of a request that ended unpaid is cancelled when nobody is on it and
    no paid seats point at it (M40 review), so it can't be booked or left lying around."""
    from apps.learning.models import Enrollment

    if not req.cohort_id:
        return
    if Enrollment.objects.filter(cohort_id=req.cohort_id).exists():
        return
    if Line.objects.filter(cohort_id=req.cohort_id, order__status=Order.Status.PAID).exists():
        return
    Cohort.objects.filter(pk=req.cohort_id, status__in=LIVE_COHORT).update(
        status=Cohort.Status.CANCELLED, updated_at=timezone.now()
    )


def _void(invoice_id: str) -> None:
    inv = gateway.retrieve_invoice(invoice_id)
    if inv.get("status") == "paid":
        raise ServiceError("already_paid", "The invoice for this intake has been paid. Refund it instead.")
    if inv.get("status") == "open":
        gateway.void_invoice(invoice_id)


@transaction.atomic
def accept(*, org: Organization, request_id, user, pay_by: str, quoted_at) -> Req:
    """The company accepts the quote. The order is made now, at the quoted price, so nothing
    the company does to its normal seat draft changes it. `quoted_at` is the quote the company
    saw: a newer one (staff re-quoted meanwhile) is refused, never accepted unseen."""
    req = _locked(request_id, org_id=org.id)
    if req.status != Req.Status.QUOTED:
        raise ServiceError("not_quoted", "There is no quote to accept.")
    if req.quoted_at is None or abs((req.quoted_at - quoted_at).total_seconds()) > 0.001:
        raise ServiceError("quote_changed", "We have sent you a new quote. Check it and accept again.")
    if pay_by not in Req.PayBy.values:
        raise ServiceError("bad_pay_by", "Choose card or invoice.")
    today = timezone.localdate()
    if req.quote_valid_until and req.quote_valid_until < today:
        raise ServiceError("quote_expired", "This quote has expired. Ask us for a new one.")
    cohort = Cohort.objects.get(pk=req.cohort_id)
    if cohort.status not in LIVE_COHORT or cohort.start_date <= today:
        raise ServiceError("intake_closed", "This intake can't be booked any more. Ask us for a new quote.")
    if org.billing_currency != req.currency:
        raise ServiceError(
            "currency_changed", "Your billing currency changed since the quote. Ask us for a new one."
        )
    order = Order.objects.create(
        org_id=org.id,
        buyer=user,
        status=Order.Status.QUOTE,
        currency=req.currency,
        total_minor=req.quote_minor,
    )
    unit = req.quote_minor // req.seats  # a per-seat quote divides exactly; a total is rounded down
    Line.objects.create(org_id=org.id, order=order, offer_id=req.offer_id, cohort=cohort, seats=req.seats,
                        unit_minor=unit, total_minor=req.quote_minor)  # fmt: skip
    req.status = Req.Status.ACCEPTED
    req.pay_by = pay_by
    req.order = order
    req.decided_by = user
    req.decided_at = timezone.now()
    req.save(update_fields=["status", "pay_by", "order", "decided_by", "decided_at", "updated_at"])
    if pay_by == Req.PayBy.INVOICE:
        rid = req.id
        transaction.on_commit(lambda: _send_invoice_quietly(rid))
    _tell_staff("intake_quote_answered", req, _answer_ctx(req, "accepted"))
    audit("intake_request.accepted", "intake_request", req.id, org_id=org.id,
          data={"pay_by": pay_by, "total_minor": req.quote_minor, "currency": req.currency})  # fmt: skip
    return req


def _item_name(req: Req, cohort: Cohort) -> str:
    title = req.program.title
    if req.offer.module_key:
        name = seats._titles([req.program]).get((req.program_id, req.offer.module_key))
        title = f"{title}: {name or 'module'}"
    return f"{title} (live, {cohort.name}), {req.seats} seats"[:250]


def _send_invoice_quietly(request_id) -> None:
    """After the acceptance has committed (so the order the invoice names exists for good).
    A Stripe failure leaves the request accepted without an invoice; the company page then
    offers "Send the invoice", which runs send_invoice again."""
    try:
        send_invoice(request_id)
    except Exception:  # noqa: BLE001 - the acceptance stands; the invoice can be sent again
        log.warning("private_intake: invoice for %s not sent", request_id, exc_info=True)


def send_invoice(request_id, *, org_id=None) -> Req:
    """Create, finalise and send the Stripe invoice for an accepted quote. Every Stripe step is
    keyed on the request and its order, so a retry never makes a second invoice or line."""
    from core.tenancy import tenant_context

    with tenant_context(staff=True), transaction.atomic():
        req = _locked(request_id, org_id=org_id)
        if req.status != Req.Status.ACCEPTED or req.pay_by != Req.PayBy.INVOICE or not req.order_id:
            raise ServiceError("not_invoice", "This intake isn't waiting for an invoice.")
        if req.invoice_url:
            return req
        org = Organization.objects.get(pk=req.org_id)
        order = Order.objects.select_related("buyer").get(pk=req.order_id)
        cohort = Cohort.objects.get(pk=req.cohort_id)
        cur = Currency.objects.get(code=order.currency)
        key = f"private-intake-{req.id}-{order.id}"
        due = max(1, min(30, (cohort.start_date - timezone.localdate()).days - 1))
        meta = {"kind": KIND, "id": str(req.id), "order_id": str(order.id), "org_id": str(org.id)}
        inv = gateway.create_invoice(customer=seats.billing_customer(org, order.buyer), metadata=meta,
                                     collection_method="send_invoice", days_until_due=due, currency=cur.code,
                                     description=f"Private intake for {org.name}", idempotency_key=key)  # fmt: skip
        if req.stripe_invoice_id != inv["id"]:  # kept at once, so ending the request can void it
            Req.objects.filter(pk=req.pk).update(stripe_invoice_id=inv["id"], updated_at=timezone.now())
            req.stripe_invoice_id = inv["id"]
        if inv.get("status") == "draft":
            gateway.add_invoice_item(invoice_id=inv["id"], description=_item_name(req, cohort),
                                     amount=gateway.to_stripe_amount(order.total_minor, cur.code, cur.exponent),
                                     currency=cur.code, idempotency_key=f"{key}-item")  # fmt: skip
            gateway.finalize_invoice(inv["id"])
        sent = gateway.send_invoice(inv["id"])
        req.invoice_url = (sent.get("hosted_invoice_url") or "")[:500]
        Req.objects.filter(pk=req.pk).update(invoice_url=req.invoice_url, updated_at=timezone.now())
        return req


@transaction.atomic
def pay_by_card(*, org: Organization, request_id, user) -> dict:
    """A Stripe Checkout page for an accepted quote. A new page closes the old one, so the same
    order is never paid twice; program_seats.paid credits it like any seat order."""
    req = _locked(request_id, org_id=org.id)
    if req.status != Req.Status.ACCEPTED or req.pay_by != Req.PayBy.CARD or not req.order_id:
        raise ServiceError("not_card", "This intake isn't waiting for a card payment.")
    order = Order.objects.select_for_update().get(pk=req.order_id)
    if order.status != Order.Status.QUOTE:
        raise ServiceError("already_paid", "This intake has been paid for.")
    cohort = Cohort.objects.get(pk=req.cohort_id)
    if cohort.status not in LIVE_COHORT or cohort.start_date <= timezone.localdate():
        raise ServiceError("intake_closed", "This intake can't be booked any more. Please contact us.")
    if order.stripe_session_id and gateway.expire_checkout_session(order.stripe_session_id) == "paid":
        raise ServiceError(
            "already_paid", "This intake has just been paid for. Refresh the page in a moment."
        )
    cur = Currency.objects.filter(code=order.currency, is_active=True, stripe_supported=True).first()
    if cur is None:
        raise ServiceError("bad_currency", "This quote can't be paid by card. Please contact us.")
    now = timezone.now()
    session = gateway.create_checkout_session(
        mode="payment",
        line_items=[{"quantity": 1, "price_data": {
            "currency": cur.code.lower(), "unit_amount": gateway.to_stripe_amount(order.total_minor, cur.code, cur.exponent),
            "product_data": {"name": _item_name(req, cohort)}}}],
        metadata={"kind": seats.KIND, "id": str(order.id), "org_id": str(org.id)},
        idempotency_key=f"pso-quote-{order.id}-{int(now.timestamp() * 1000)}",
        customer_email=user.email,
        customer=seats.billing_customer(org, user),
        success_url=f"{settings.FRONTEND_URL}{COMPANY_URL}?paid=1",
        cancel_url=f"{settings.FRONTEND_URL}{COMPANY_URL}",
    )  # fmt: skip
    Order.objects.filter(pk=order.pk).update(stripe_session_id=session["id"], updated_at=now)
    return {"checkout_url": session["url"]}


# ================================================================ staff
def staff_requests(*, status: str | None = None, request_id=None) -> list[Req]:
    qs = Req.objects.select_related("program", "offer", "cohort", "org", "requested_by", "order")
    if request_id is not None:
        qs = qs.filter(pk=request_id)
    if status == "open":
        qs = qs.filter(status__in=OPEN)
    elif status:
        qs = qs.filter(status=status)
    return list(qs.order_by("-created_at")[:200])


def open_count() -> int:
    return Req.objects.filter(status=Req.Status.SUBMITTED).count()


@transaction.atomic
def build_intake(*, request_id, by, name: str, start_date: date, booking_closes_on: date | None,
                 slot_deadline: date | None) -> Cohort:  # fmt: skip
    """Staff build the private intake for a request: a cohort of the programme that only this
    company can see. Its capacity is the seats asked for; staff add its weekly groups on the
    intake's own page."""
    from apps.delivery import services as delivery

    req = _locked(request_id)
    if req.status not in OPEN:
        raise ServiceError("not_open", "This request is closed.")
    if req.cohort_id:
        raise ServiceError("already_built", "This request already has its intake.")
    if start_date <= timezone.localdate():
        raise ServiceError("bad_start", "The intake must start after today.")
    cohort = delivery.create_cohort(
        program_id=req.program_id, name=name, start_date=start_date, calendar=None, capacity=req.seats, by=by,
        booking_opens_on=timezone.localdate(), booking_closes_on=booking_closes_on, slot_deadline=slot_deadline,
    )  # fmt: skip
    Cohort.objects.filter(pk=cohort.pk).update(private_org_id=req.org_id, updated_at=timezone.now())
    req.cohort = cohort
    req.save(update_fields=["cohort", "updated_at"])
    audit(
        "intake_request.built",
        "intake_request",
        req.id,
        org_id=req.org_id,
        data={"cohort_id": str(cohort.id)},
    )
    return cohort


@transaction.atomic
def send_quote(*, request_id, by, amount_minor: int, per_seat: bool, valid_until: date, note: str) -> Req:
    """Staff quote (or quote again, before the company answers)."""
    req = _locked(request_id)
    if req.status not in OPEN:
        raise ServiceError("not_open", "This request is closed.")
    if not req.cohort_id:
        raise ServiceError("no_intake", "Build the private intake first.")
    cohort = Cohort.objects.get(pk=req.cohort_id)
    today = timezone.localdate()
    if cohort.status not in LIVE_COHORT or cohort.start_date <= today:
        raise ServiceError("intake_closed", "The private intake has started or been cancelled.")
    if not today <= valid_until < cohort.start_date:
        raise ServiceError(
            "bad_valid_until", "The quote must be valid from today until before the intake starts."
        )
    if amount_minor <= 0:
        raise ServiceError("bad_amount", "Enter a price above zero.")
    total = amount_minor * req.seats if per_seat else amount_minor
    if total > 10**12:
        raise ServiceError("bad_amount", "That price is too large.")
    req.quote_minor = total
    req.quote_per_seat = per_seat
    req.quote_valid_until = valid_until
    req.quote_note = plain(note)[:2000]
    req.quoted_by = by
    req.quoted_at = timezone.now()
    req.status = Req.Status.QUOTED
    req.save(update_fields=["quote_minor", "quote_per_seat", "quote_valid_until", "quote_note", "quoted_by",
                            "quoted_at", "status", "updated_at"])  # fmt: skip
    _tell_company("intake_quoted", req, {
        "program": req.program.title, "intake": cohort.name, "start": _day(cohort.start_date),
        "seats": str(req.seats), "total": _money(total, req.currency), "valid_until": _day(valid_until),
    })  # fmt: skip
    audit("intake_request.quoted", "intake_request", req.id, org_id=req.org_id,
          data={"total_minor": total, "currency": req.currency, "per_seat": per_seat})  # fmt: skip
    return req


@transaction.atomic
def refuse(*, request_id, by, note: str) -> Req:
    """Staff can't run it (also ends an accepted quote that hasn't been paid). The private
    intake, if built, is cancelled when nobody is on it."""
    req = _locked(request_id)
    if req.status not in (*OPEN, Req.Status.ACCEPTED):
        raise ServiceError("not_open", "This request is closed.")
    note = plain(note).strip()[:2000]
    if len(note) < 10:
        raise ServiceError("note_required", "Tell the company why, in a sentence.")
    _end(req, Req.Status.REFUSED, by, note)
    _tell_company("intake_request_refused", req, {"program": req.program.title, "note": note})
    return req


def intake_closed(cohort: Cohort, by) -> None:
    """M38 cancelled or moved this private intake: a quote not yet paid for ends (its checkout
    page closes and its invoice is voided), so nobody can pay for a place that won't run. One
    paid a moment ago is caught when the payment lands (program_seats._follow_moved_intakes)."""
    for rid in Req.objects.filter(cohort=cohort, status__in=(*OPEN, Req.Status.ACCEPTED)).values_list(
        "id", flat=True
    ):
        try:
            with transaction.atomic():
                req = _locked(rid)
                _end(req, Req.Status.REFUSED, by, "The intake was cancelled. Ask us for new dates.")
        except ServiceError:
            log.warning("private_intake: request %s not ended (already paid)", rid, exc_info=True)


# ================================================================ payment (webhooks, staff context)
def order_paid(order: Order) -> None:
    """Called by program_seats.paid for every seat order: a quote order marks its request paid."""
    Req.objects.filter(order_id=order.id, status=Req.Status.ACCEPTED).update(
        status=Req.Status.PAID, updated_at=timezone.now()
    )


@transaction.atomic
def invoice_paid(inv: dict) -> None:
    """Stripe `invoice.paid` for a private intake invoice. A failed check raises: the webhook
    stores the error for the console and Stripe retries."""
    meta = inv.get("metadata") or {}
    req = Req.objects.select_for_update().filter(pk=meta.get("id")).first()
    if req is None or not req.order_id or str(req.order_id) != meta.get("order_id"):
        raise ServiceError(
            "unknown_invoice",
            f"Invoice {inv.get('id')} for private intake request {meta.get('id')} matches no order. Refund it in Stripe.",
        )
    order = Order.objects.select_for_update().get(pk=req.order_id)
    if order.status == Order.Status.PAID:
        return  # a retried webhook
    if inv.get("id") != req.stripe_invoice_id:
        raise ServiceError(
            "old_invoice", f"Request {req.id} was paid through an old invoice. Refund it in Stripe."
        )
    cur = Currency.objects.get(code=order.currency)
    expected = gateway.to_stripe_amount(order.total_minor, cur.code, cur.exponent)
    if inv.get("amount_paid") != expected or (inv.get("currency") or "").upper() != cur.code:
        raise ServiceError("amount_mismatch", f"Request {req.id}: the paid amount doesn't match the quote.")
    if order.status != Order.Status.QUOTE:
        # ended (refused) after the invoice went out: keep the money visible for staff to refund
        raise ServiceError(
            "ended", f"Request {req.id} was closed before its invoice was paid. Refund it in Stripe."
        )
    pi = inv.get("payment_intent") or ""
    if not pi:
        try:
            pi = gateway.invoice_payment_intent(inv.get("id") or "")
        except Exception:  # noqa: BLE001 - the reference is for refunds; the payment itself stands
            log.warning("private_intake: no payment intent for invoice %s", inv.get("id"))
            pi = ""  # a later refund then tells staff to refund by hand
    seats.settle(order, payment_intent=pi)
