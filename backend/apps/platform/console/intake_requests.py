"""Console > Delivery > Private intakes (M40; live intakes plan L5, L9).

Companies ask for their own intake of a programme. Staff with companies.manage read the
requests, quote and refuse; building the private intake also needs cohorts.manage, as any
intake does.
"""

from datetime import date, datetime
from uuid import UUID

from ninja import Field, Schema

from apps.corporate import private_intakes as svc
from apps.corporate.models import IntakeRequest
from core.staff_perms import has_perm, require_perm

from ..services import audit_request
from .common import ConsoleIdOut, router, staff


class ConsoleIntakeRequestOut(Schema):
    id: UUID
    org_id: UUID
    org_name: str
    program_id: UUID
    program_title: str
    module_title: str | None
    seats: int
    earliest_start: date
    times: str
    notes: str
    status: str
    requested_by: str
    created_at: datetime
    currency: str
    exponent: int
    cohort_id: UUID | None
    cohort_name: str | None
    cohort_start: date | None
    quote_minor: int | None
    quote_per_seat: bool
    quote_valid_until: date | None
    quote_note: str
    pay_by: str
    staff_note: str
    decided_at: datetime | None


class ConsoleIntakeRequestsOut(Schema):
    can_build: bool
    items: list[ConsoleIntakeRequestOut]


class ConsoleIntakeBuildIn(Schema):
    name: str = Field(..., min_length=2, max_length=120)
    start_date: date
    booking_closes_on: date | None = None
    slot_deadline: date | None = None


class ConsoleIntakeQuoteIn(Schema):
    amount_minor: int = Field(..., gt=0)
    per_seat: bool = False
    valid_until: date
    note: str = Field("", max_length=2000)


class ConsoleIntakeRefuseIn(Schema):
    note: str = Field(..., min_length=10, max_length=2000)


class ConsoleIntakeRequestOneOut(Schema):
    item: ConsoleIntakeRequestOut


def _row(r: IntakeRequest, titles: dict, exponents: dict) -> dict:
    return {
        "id": r.id, "org_id": r.org_id, "org_name": r.org.name, "program_id": r.program_id,
        "program_title": r.program.title,
        "module_title": titles.get((r.program_id, r.offer.module_key)) if r.offer.module_key else None,
        "seats": r.seats, "earliest_start": r.earliest_start, "times": r.times, "notes": r.notes,
        "status": r.status, "requested_by": r.requested_by.full_name or r.requested_by.email,
        "created_at": r.created_at, "currency": r.currency, "exponent": exponents.get(r.currency, 2),
        "cohort_id": r.cohort_id, "cohort_name": r.cohort.name if r.cohort_id else None,
        "cohort_start": r.cohort.start_date if r.cohort_id else None,
        "quote_minor": r.quote_minor, "quote_per_seat": r.quote_per_seat, "quote_valid_until": r.quote_valid_until,
        "quote_note": r.quote_note, "pay_by": r.pay_by, "staff_note": r.staff_note, "decided_at": r.decided_at,
    }  # fmt: skip


def _rows(items: list[IntakeRequest]) -> list[dict]:
    from apps.commerce.models import Currency
    from apps.corporate.program_seats import _titles

    titles = _titles({r.program for r in items}) if items else {}
    exponents = dict(Currency.objects.values_list("code", "exponent"))
    return [_row(r, titles, exponents) for r in items]


def _one(request_id) -> dict:
    found = svc.staff_requests(request_id=request_id)
    return {"item": _rows(found)[0]}


@router.get("/intake-requests", response=ConsoleIntakeRequestsOut)
def intake_requests(request, status: str | None = None):
    staff(request, "companies")
    return {
        "can_build": has_perm(request, "cohorts.manage"),
        "items": _rows(svc.staff_requests(status=status)),
    }


@router.post("/intake-requests/{request_id}/build", response=ConsoleIdOut)
def build_intake(request, request_id: UUID, body: ConsoleIntakeBuildIn):
    staff(request, "companies")
    require_perm(request, "cohorts.manage")
    cohort = svc.build_intake(request_id=request_id, by=request.user, name=body.name, start_date=body.start_date,
                              booking_closes_on=body.booking_closes_on, slot_deadline=body.slot_deadline)  # fmt: skip
    audit_request(
        request, "intake_request.build", "intake_request", request_id, {"cohort_id": str(cohort.id)}
    )
    return {"id": cohort.id}


@router.post("/intake-requests/{request_id}/quote", response=ConsoleIntakeRequestOneOut)
def quote(request, request_id: UUID, body: ConsoleIntakeQuoteIn):
    staff(request, "companies")
    svc.send_quote(request_id=request_id, by=request.user, amount_minor=body.amount_minor, per_seat=body.per_seat,
                   valid_until=body.valid_until, note=body.note)  # fmt: skip
    audit_request(
        request, "intake_request.quote", "intake_request", request_id, {"amount_minor": body.amount_minor}
    )
    return _one(request_id)


@router.post("/intake-requests/{request_id}/refuse", response=ConsoleIntakeRequestOneOut)
def refuse(request, request_id: UUID, body: ConsoleIntakeRefuseIn):
    staff(request, "companies")
    svc.refuse(request_id=request_id, by=request.user, note=body.note)
    audit_request(request, "intake_request.refuse", "intake_request", request_id, {})
    return _one(request_id)
