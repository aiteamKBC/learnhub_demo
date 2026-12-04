"""Console > Corporate Cancellations & Departure Policies."""

from datetime import datetime
from uuid import UUID

from ninja import Field, Schema

from apps.corporate.models import CancellationRequest, DeparturePolicy

from .common import ConsoleOkOut, clamp, router, staff

# ---- Schemas ----


class ConsoleCancellationBookingOut(Schema):
    """The live-training booking a postponement is about: where the places are now."""

    cohort_id: UUID
    cohort_title: str
    course_id: UUID
    course_title: str
    starts: str | None = None
    approved_seats: int
    unused_seats: int  # paid places with nobody named yet: only these can move


class ConsoleCancellationOut(Schema):
    id: UUID
    org_id: UUID
    org_name: str
    type: str
    status: str
    requester_email: str
    reason: str
    admin_notes: str
    reviewed_by_email: str | None = None
    reviewed_at: datetime | None = None
    refund_amount_minor: int | None = None
    refund_currency: str
    stripe_refund_id: str
    refunded_at: datetime | None = None
    created_at: datetime
    # M27: what was paid, so the refund is typed in that currency; invoice payments (quotes,
    # instalment plans) are refunded in Stripe by staff and then recorded here
    purchase_currency: str | None = None
    purchase_exponent: int = 2
    purchase_total_minor: int | None = None
    paid_by_invoice: bool = False
    booking: ConsoleCancellationBookingOut | None = None


class ConsoleCancellationReview(Schema):
    approve: bool
    admin_notes: str = ""


class ConsolePostponementIn(Schema):
    target_cohort_id: UUID
    seats: int = Field(..., ge=1)
    admin_notes: str = ""


class ConsoleRefundIn(Schema):
    amount_minor: int = Field(..., ge=1)
    currency: str = Field("GBP", max_length=3)
    manual: bool = False  # already refunded in Stripe by staff: record it only
    reference: str = Field("", max_length=255)  # the Stripe refund id, if they have it


class ConsoleDeparturePolicyOut(Schema):
    id: UUID
    org_id: UUID
    org_name: str
    action: str
    notes: str
    set_by_email: str | None = None
    created_at: datetime
    updated_at: datetime


class ConsoleDeparturePolicyIn(Schema):
    action: str = Field(..., pattern=r"^(revoke_all|preserve_completed|admin_decides)$")
    notes: str = ""


class ConsoleDepartureApplyIn(Schema):
    user_id: UUID


# ---- Cancellation Endpoints ----


@router.get("/corporate/cancellations", response=list[ConsoleCancellationOut])
def list_cancellations(
    request,
    org_id: UUID | None = None,
    status: str | None = None,
    type: str | None = None,
    limit: int = 50,
    offset: int = 0,
):
    staff(request, "companies")
    qs = CancellationRequest.objects.select_related(
        "org", "requester", "reviewed_by", "seat_purchase", "cohort_company__cohort__course"
    ).order_by("-created_at")
    if org_id:
        qs = qs.filter(org_id=org_id)
    if status:
        qs = qs.filter(status=status)
    if type:
        qs = qs.filter(type=type)
    items = list(qs[offset : offset + clamp(limit)])
    from apps.commerce.models import Currency

    exponents = dict(Currency.objects.values_list("code", "exponent"))
    named = _named_counts([c.cohort_company_id for c in items if c.cohort_company_id])
    return [
        {
            "id": c.id,
            "org_id": c.org_id,
            "org_name": c.org.name,
            "type": c.type,
            "status": c.status,
            "requester_email": c.requester.email,
            "reason": c.reason,
            "admin_notes": c.admin_notes,
            "reviewed_by_email": c.reviewed_by.email if c.reviewed_by else None,
            "reviewed_at": c.reviewed_at,
            "refund_amount_minor": c.refund_amount_minor,
            "refund_currency": c.refund_currency,
            "stripe_refund_id": c.stripe_refund_id,
            "refunded_at": c.refunded_at,
            "created_at": c.created_at,
            **_purchase(c.seat_purchase, exponents),
            "booking": _booking(c.cohort_company, named),
        }
        for c in items
    ]


def _named_counts(cohort_company_ids: list) -> dict:
    """Attendees named on each booking, in one query."""
    if not cohort_company_ids:
        return {}
    from django.db.models import Count

    from apps.corporate.models import LiveAttendee

    return dict(
        LiveAttendee.objects.filter(
            cohort_company_id__in=cohort_company_ids, status=LiveAttendee.Status.ACTIVE
        )
        .values("cohort_company_id")
        .annotate(n=Count("id"))
        .values_list("cohort_company_id", "n")
    )


def _booking(cc, named: dict) -> dict | None:
    if cc is None:
        return None
    cohort = cc.cohort
    return {
        "cohort_id": cohort.id,
        "cohort_title": cohort.title or cohort.intake or cohort.course.title,
        "course_id": cohort.course_id,
        "course_title": cohort.course.title,
        "starts": str(cohort.scheduled_start) if cohort.scheduled_start else None,
        "approved_seats": cc.approved_seats,
        "unused_seats": max(0, cc.approved_seats - named.get(cc.id, 0)),
    }


def _purchase(sp, exponents: dict) -> dict:
    if sp is None:
        return {}
    return {
        "purchase_currency": sp.currency,
        "purchase_exponent": exponents.get(sp.currency, 2),
        "purchase_total_minor": sp.total_minor,
        "paid_by_invoice": not sp.payment_intent,
    }


@router.post("/corporate/cancellations/{cancellation_id}/review", response=ConsoleOkOut)
def review_cancellation(request, cancellation_id: UUID, body: ConsoleCancellationReview):
    staff(request, "companies")
    from apps.corporate.cancellations import review_cancellation as _review

    _review(request, str(cancellation_id), approve=body.approve, admin_notes=body.admin_notes)
    return {"ok": True}


@router.post("/corporate/cancellations/{cancellation_id}/postpone", response=ConsoleOkOut)
def process_postponement(request, cancellation_id: UUID, body: ConsolePostponementIn):
    """Execute a live postponement; approval alone never changes a booking."""
    staff(request, "companies")
    from apps.corporate.cancellations import process_postponement as _postpone

    _postpone(
        request,
        str(cancellation_id),
        target_cohort_id=str(body.target_cohort_id),
        seats=body.seats,
        admin_notes=body.admin_notes,
    )
    return {"ok": True}


@router.post("/corporate/cancellations/{cancellation_id}/refund", response=ConsoleOkOut)
def process_refund(request, cancellation_id: UUID, body: ConsoleRefundIn):
    staff(request, "companies")
    from apps.corporate.cancellations import process_refund as _refund

    _refund(request, str(cancellation_id), amount_minor=body.amount_minor, currency=body.currency,
            manual=body.manual, reference=body.reference)  # fmt: skip
    return {"ok": True}


# ---- Departure Policy Endpoints ----


@router.get("/corporate/departure-policies", response=list[ConsoleDeparturePolicyOut])
def list_departure_policies(request, org_id: UUID | None = None, limit: int = 50, offset: int = 0):
    staff(request, "companies")
    qs = DeparturePolicy.objects.select_related("org", "set_by").order_by("-updated_at")
    if org_id:
        qs = qs.filter(org_id=org_id)
    items = qs[offset : offset + clamp(limit)]
    return [
        {
            "id": p.id,
            "org_id": p.org_id,
            "org_name": p.org.name,
            "action": p.action,
            "notes": p.notes,
            "set_by_email": p.set_by.email if p.set_by else None,
            "created_at": p.created_at,
            "updated_at": p.updated_at,
        }
        for p in items
    ]


@router.put("/corporate/departure-policies/{org_id}", response=ConsoleOkOut)
def set_departure_policy(request, org_id: UUID, body: ConsoleDeparturePolicyIn):
    staff(request, "companies")
    from apps.corporate.departure import set_policy

    set_policy(request, str(org_id), body.action, body.notes)
    return {"ok": True}


class ConsoleDepartureCourseOut(Schema):
    course_title: str
    enrollment_status: str
    access_expires_at: datetime | None = None  # None: no end date


class ConsoleDepartureResultOut(Schema):
    action: str
    left_at: datetime
    revoked: int
    preserved: int
    courses: list[ConsoleDepartureCourseOut]


@router.post("/corporate/departure-policies/{org_id}/apply", response=ConsoleDepartureResultOut)
def apply_departure(request, org_id: UUID, body: ConsoleDepartureApplyIn):
    """Remove a leaver and release company-owned training places for reuse."""
    staff(request, "companies")
    from apps.corporate.departure import apply_departure as _apply

    return _apply(request, str(org_id), str(body.user_id))
