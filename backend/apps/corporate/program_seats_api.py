"""Company program seats (M22). Mounted at /api/v1/corporate/program-seats/.

Signup needs only a signed-in user. Setting up (catalogue, draft, checkout) is for the
company's owner or admins and works while the workspace is still locked. Everything else
needs an active workspace: owners and admins see the whole company, managers their units.
Schema names start with `Seat` (unique across the API).
"""

from __future__ import annotations

from datetime import date, datetime
from typing import Literal
from uuid import UUID

from ninja import Router, Schema
from pydantic import Field

from apps.org.models import Organization, OrgMember
from core.auth import session_auth
from core.permissions import OrgRole, org_scope, require_org, require_org_role

from . import program_seats as svc
from . import setup_wizard as wizard
from .models import ProgramSeatAllocation, ProgramSeatLine, ProgramSeatOrder, SeatSwapRequest

router = Router(tags=["corporate"], auth=session_auth)


# ---------------------------------------------------------------- schemas
class SeatAddressIn(Schema):
    line1: str = Field("", max_length=120)
    line2: str = Field("", max_length=120)
    city: str = Field("", max_length=120)
    state: str = Field("", max_length=120)
    postal_code: str = Field("", max_length=20)
    country: str = Field("", max_length=2)


class SeatSignupIn(Schema):
    name: str = Field(..., min_length=2, max_length=200)
    currency: str = Field("GBP", min_length=3, max_length=3)
    # M24 (W10): all optional
    legal_name: str = Field("", max_length=200)
    vat_number: str = Field("", max_length=40)
    billing_address: SeatAddressIn | None = None
    size_band: str = Field("", max_length=16)
    sector: str = Field("", max_length=80)
    logo_url: str = Field("", max_length=500)
    primary_color: str = Field("", max_length=7)
    # M26: optional too - the company's sites (branches) and departments, and its Breathe HR key
    sites: list[str] = Field(default_factory=list, max_length=50)
    departments: list[str] = Field(default_factory=list, max_length=50)
    hr_api_key: str = Field("", max_length=200)
    hr_environment: Literal["production", "sandbox"] = "production"


class SeatAddressOut(Schema):
    line1: str = ""
    line2: str = ""
    city: str = ""
    state: str = ""
    postal_code: str = ""
    country: str = ""


class SeatCompanyProfileOut(Schema):
    name: str
    legal_name: str
    vat_number: str
    billing_address: SeatAddressOut
    size_band: str
    sector: str
    email_domain: str
    domain_join: bool


class SeatCompanyProfileIn(Schema):
    legal_name: str | None = Field(None, max_length=200)
    vat_number: str | None = Field(None, max_length=40)
    billing_address: SeatAddressIn | None = None
    size_band: str | None = Field(None, max_length=16)
    sector: str | None = Field(None, max_length=80)
    domain_join: bool | None = None


class SeatInviteRowIn(Schema):
    email: str = Field(..., max_length=320)
    line_id: UUID | None = None


class SeatInviteTeamIn(Schema):
    rows: list[SeatInviteRowIn] = Field(..., min_length=1, max_length=200)


class SeatInviteResultOut(Schema):
    email: str
    result: str  # invited | seat_given | already_member


class SeatInviteTeamOut(Schema):
    results: list[SeatInviteResultOut]


class SeatTopUpIn(Schema):
    seats: int = Field(..., ge=1, le=500)
    back: Literal["seats", "setup"] = "seats"


class SeatChecklistItemOut(Schema):
    key: str
    done: bool
    url: str


class SeatChecklistOut(Schema):
    org_name: str
    done: bool
    items: list[SeatChecklistItemOut]


class SeatSignupOut(Schema):
    org_id: UUID
    name: str
    onboarding_state: str
    hr_connected: bool = False
    hr_error: str | None = None  # the company is made even when the HR key is refused


class SeatOpenOut(Schema):
    org_id: UUID
    onboarding_state: str


class SeatOfferOut(Schema):
    id: UUID
    module_key: UUID | None
    module_title: str | None
    mode: str
    unit_minor: int


class SeatIntakeOut(Schema):
    id: UUID
    name: str
    start_date: date
    end_date: date | None
    places_left: int | None


class SeatModuleOut(Schema):
    module_key: UUID
    title: str
    position: int
    weeks: int


class SeatProgramOut(Schema):
    id: UUID
    title: str
    slug: str
    min_seats: int
    modules: list[SeatModuleOut]  # the programme's modules in order (M24 order page)
    offers: list[SeatOfferOut]
    intakes: list[SeatIntakeOut]


class SeatCatalogueOut(Schema):
    currency: str
    exponent: int
    programs: list[SeatProgramOut]


class SeatLineOut(Schema):
    id: UUID
    offer_id: UUID
    program_id: UUID
    program_title: str
    module_key: UUID | None
    module_title: str | None
    mode: str
    cohort_id: UUID | None
    cohort_name: str | None
    cohort_start: date | None
    seats: int
    used: int  # given + held for open invites
    held: int  # kept for people invited with a seat (M24)
    unit_minor: int
    total_minor: int
    refunded_at: datetime | None = None  # M38: refunded in full (its intake was cancelled)


class SeatOrderOut(Schema):
    id: UUID
    status: str
    currency: str
    total_minor: int
    created_at: datetime
    paid_at: datetime | None
    lines: list[SeatLineOut]


class SeatSetupOut(Schema):
    org_name: str
    onboarding_state: str
    currency: str
    exponent: int
    draft: SeatOrderOut | None


class SeatOrdersOut(Schema):
    exponent: int
    can_buy: bool
    items: list[SeatOrderOut]


class SeatDraftLineIn(Schema):
    offer_id: UUID
    cohort_id: UUID | None = None
    seats: int = Field(..., ge=1, le=500)


class SeatDraftIn(Schema):
    lines: list[SeatDraftLineIn] = Field(..., min_length=1, max_length=20)


class SeatCheckoutOut(Schema):
    checkout_url: str


class SeatAllocateIn(Schema):
    line_id: UUID
    user_id: UUID


class SeatHolderOut(Schema):
    id: UUID
    line_id: UUID
    user_id: UUID
    name: str
    email: str
    status: str
    progress_pct: float
    started: bool
    past_cutoff: bool
    open_swap_id: UUID | None
    allocated_at: datetime


class SeatHoldersOut(Schema):
    items: list[SeatHolderOut]
    can_release: bool


class SeatSwapIn(Schema):
    to_user_id: UUID
    reason: str = Field("", max_length=2000)


class SeatDecideIn(Schema):
    approve: bool
    note: str = Field("", max_length=2000)


class SeatSwapOut(Schema):
    id: UUID
    status: str
    program_title: str
    module_title: str | None
    from_name: str
    from_email: str
    to_name: str
    to_email: str
    reason: str
    after_cutoff: bool
    requested_by_name: str
    created_at: datetime
    decision_note: str
    can_decide: bool
    can_cancel: bool


class SeatSwapsOut(Schema):
    items: list[SeatSwapOut]


class SeatTeamRowOut(Schema):
    enrollment_id: UUID
    user_id: UUID
    name: str
    email: str
    program_title: str
    slug: str
    live: bool
    cohort_name: str | None
    group_name: str | None
    progress_pct: float
    ksb_met: int
    ksb_total: int
    otj_rag: str | None
    otj_counted_min: int
    otj_expected_min: int | None
    sessions_past: int
    sessions_attended: int


class SeatTeamOut(Schema):
    items: list[SeatTeamRowOut]
    next_cursor: str | None


# ---------------------------------------------------------------- helpers
def _org(request, *, allow_setup: bool) -> Organization:
    require_org_role(request, OrgRole.ADMIN, allow_setup=allow_setup)
    return Organization.objects.get(pk=require_org(request))


def _exponent(code: str) -> int:
    from apps.commerce.models import Currency

    return (Currency.objects.filter(code=code).values_list("exponent", flat=True).first()) or 2


def _name(user) -> str:
    return user.full_name or user.email


def _order_out(o: ProgramSeatOrder, lines: list) -> dict:
    return {
        "id": o.id, "status": o.status, "currency": o.currency, "total_minor": o.total_minor,
        "created_at": o.created_at, "paid_at": o.paid_at,
        "lines": [_line_out(ln, title, used, held) for ln, title, used, held in lines],
    }  # fmt: skip


def _line_out(ln: ProgramSeatLine, module_title, used: int, held: int = 0) -> dict:
    o = ln.offer
    return {
        "id": ln.id, "offer_id": o.id, "program_id": o.program_id, "program_title": o.program.title,
        "module_key": o.module_key, "module_title": module_title, "mode": o.mode, "cohort_id": ln.cohort_id,
        "cohort_name": ln.cohort.name if ln.cohort_id else None,
        "cohort_start": ln.cohort.start_date if ln.cohort_id else None,
        "seats": ln.seats, "used": used, "held": held, "unit_minor": ln.unit_minor, "total_minor": ln.total_minor,
        "refunded_at": ln.refunded_at,
    }  # fmt: skip


# ---------------------------------------------------------------- signup and setup (D8, D9)
@router.post("/signup", response=SeatSignupOut)
def signup(request, body: SeatSignupIn):
    details = {k: getattr(body, k) for k in ("legal_name", "vat_number", "size_band", "sector")}
    if body.billing_address is not None:
        details["billing_address"] = body.billing_address.dict()
    org = svc.signup(user=request.user, name=body.name, currency=body.currency, details=details,
                     branding={"logo_url": body.logo_url, "primary_color": body.primary_color},
                     units={"sites": body.sites, "departments": body.departments})  # fmt: skip
    out = {"org_id": org.id, "name": org.name, "onboarding_state": org.onboarding_state}
    if getattr(org, "repeated", False):  # the same form sent twice: the first request connects HR
        return out
    if body.hr_api_key.strip():
        out.update(_connect_hr(request, org, body.hr_api_key, body.hr_environment))
    return out


def _connect_hr(request, org: Organization, api_key: str, environment: str) -> dict:
    """M26: the Breathe HR key given at sign-up. Checked with Breathe after the company is saved,
    so a refused key never loses the company; the owner fixes it on the HR system page."""
    from apps.integrations import services as hr
    from apps.platform.services import audit_request
    from core.errors import ServiceError
    from core.tenancy import tenant_context

    try:
        with tenant_context(org_id=org.id, user_id=request.user.id):
            conn = hr.connect(org_id=org.id, api_key=api_key, environment=environment,
                              features=list(hr.HrConnection.FEATURES), by=request.user)  # fmt: skip
            audit_request(request, "hr.connect", "hr_connection", conn.id,
                          {"account": conn.external_account_id, "environment": environment, "at": "signup"})  # fmt: skip
    except ServiceError as e:
        return {"hr_connected": False, "hr_error": e.message}
    try:
        with tenant_context(org_id=org.id, user_id=request.user.id):
            hr.queue_sync(conn=conn, trigger="connect", by=request.user)  # the first import starts at once
    except ServiceError:  # connected; the hourly sync or "Sync now" picks it up
        pass
    return {"hr_connected": True, "hr_error": None}


@router.post("/open", response=SeatOpenOut)
def open_setup(request):
    """M26: a company stuck in the old setup (no first order paid) opens when its owner returns."""
    org = svc.open_setup(org=_org(request, allow_setup=True), user=request.user)
    return {"org_id": org.id, "onboarding_state": org.onboarding_state}


@router.get("/setup", response=SeatSetupOut)
def setup(request):
    org = _org(request, allow_setup=True)
    found = [x for x in svc.orders(org.id) if x["order"].status in ("draft", "pending")]
    draft = _order_out(found[0]["order"], found[0]["lines"]) if found else None
    return {"org_name": org.name, "onboarding_state": org.onboarding_state, "currency": org.billing_currency,
            "exponent": _exponent(org.billing_currency), "draft": draft}  # fmt: skip


@router.get("/catalogue", response=SeatCatalogueOut)
def catalogue(request):
    return svc.catalogue(_org(request, allow_setup=True))


@router.put("/draft", response=SeatSetupOut)
def save_draft(request, body: SeatDraftIn):
    org = _org(request, allow_setup=True)
    svc.save_draft(org=org, user=request.user, lines=[ln.dict() for ln in body.lines])
    return setup(request)


@router.post("/draft/checkout", response=SeatCheckoutOut)
def checkout(request):
    org = _org(request, allow_setup=True)
    return svc.checkout(org=org, user=request.user)


# ---------------------------------------------------------------- orders and seats
@router.get("/orders", response=SeatOrdersOut)
def orders(request):
    scope = org_scope(request)
    org = Organization.objects.only("billing_currency").get(pk=scope.org_id)
    return {"exponent": _exponent(org.billing_currency), "can_buy": scope.is_admin,
            "items": [_order_out(x["order"], x["lines"]) for x in svc.orders(scope.org_id)]}  # fmt: skip


@router.get("/lines/{line_id}/holders", response=SeatHoldersOut)
def holders(request, line_id: UUID):
    scope = org_scope(request)
    line = svc._paid_line(scope.org_id, line_id, lock=False)
    rule = svc.records.setting(line.offer.program_id)
    in_area = scope.members(OrgMember.objects.all()).values("id")
    rows = list(
        ProgramSeatAllocation.objects.filter(line=line, member_id__in=in_area)
        .select_related("user", "enrollment", "line__offer", "line__cohort")
        .order_by("-created_at")[:500]
    )
    rows.sort(key=lambda a: a.status != ProgramSeatAllocation.Status.ACTIVE)  # held seats first, newest first
    open_swaps = dict(
        SeatSwapRequest.objects.filter(allocation__in=rows, status__in=svc.OPEN_SWAP).values_list(
            "allocation_id", "id"
        )
    )
    return {"can_release": scope.is_admin, "items": [{
        "id": a.id, "line_id": a.line_id, "user_id": a.user_id, "name": _name(a.user), "email": a.user.email,
        "status": a.status, "progress_pct": float(a.enrollment.progress_pct),
        "started": a.enrollment.last_accessed_at is not None or a.enrollment.progress_pct > 0,
        "past_cutoff": a.status == "active" and svc.past_cutoff(a, rule), "open_swap_id": open_swaps.get(a.id),
        "allocated_at": a.created_at,
    } for a in rows]}  # fmt: skip


@router.post("/allocate", response=SeatHolderOut)
def allocate(request, body: SeatAllocateIn):
    scope = org_scope(request)
    a = svc.allocate(request=request, scope=scope, line_id=body.line_id, user_id=body.user_id)
    a.enrollment.refresh_from_db()
    return {"id": a.id, "line_id": a.line_id, "user_id": a.user_id, "name": _name(a.user), "email": a.user.email,
            "status": a.status, "progress_pct": float(a.enrollment.progress_pct), "started": False,
            "past_cutoff": False, "open_swap_id": None, "allocated_at": a.created_at}  # fmt: skip


class SeatOkOut(Schema):
    ok: bool


@router.post("/allocations/{allocation_id}/release", response=SeatOkOut)
def release(request, allocation_id: UUID):
    svc.release(request=request, scope=org_scope(request), allocation_id=allocation_id)
    return {"ok": True}


# ---------------------------------------------------------------- swaps (D11)
def _swap_out(s: SeatSwapRequest, *, can_decide: bool, can_cancel: bool, titles: dict | None = None) -> dict:
    a = s.allocation
    offer = a.line.offer
    return {
        "id": s.id, "status": s.status, "program_title": offer.program.title,
        "module_title": (titles or {}).get((offer.program_id, offer.module_key)) if offer.module_key else None,
        "from_name": _name(a.user), "from_email": a.user.email,
        "to_name": _name(s.to_member.user), "to_email": s.to_member.user.email, "reason": s.reason,
        "after_cutoff": s.after_cutoff, "requested_by_name": _name(s.requested_by), "created_at": s.created_at,
        "decision_note": s.decision_note, "can_decide": can_decide, "can_cancel": can_cancel,
    }  # fmt: skip


SWAP_RELATED = ("allocation__user", "allocation__line__offer__program", "to_member__user", "requested_by")


@router.post("/allocations/{allocation_id}/swap", response=SeatSwapOut)
def request_swap(request, allocation_id: UUID, body: SeatSwapIn):
    scope = org_scope(request)
    s = svc.request_swap(request=request, scope=scope, allocation_id=allocation_id, to_user_id=body.to_user_id,
                         reason=body.reason)  # fmt: skip
    s = SeatSwapRequest.objects.select_related(*SWAP_RELATED).get(pk=s.pk)
    return _swap_out(s, can_decide=False, can_cancel=True)


@router.get("/swaps", response=SeatSwapsOut)
def swaps(request, open: bool = True):
    """Swaps touching the caller's area (the seat holder or the new person), newest first."""
    scope = org_scope(request)
    in_area = scope.members(OrgMember.objects.all()).values("id")
    qs = SeatSwapRequest.objects.filter(org_id=scope.org_id).select_related(*SWAP_RELATED)
    if scope.unit_paths is not None:
        from django.db.models import Q

        qs = qs.filter(Q(allocation__member_id__in=in_area) | Q(to_member_id__in=in_area))
    if open:
        qs = qs.filter(status__in=svc.OPEN_SWAP)
    rows = list(qs.order_by("-created_at")[:100])
    mine = set(
        scope.members(OrgMember.objects.filter(id__in=[s.to_member_id for s in rows])).values_list(
            "id", flat=True
        )
    )
    titles = svc._titles({s.allocation.line.offer.program for s in rows})
    return {"items": [_swap_out(
        s, titles=titles,
        can_decide=s.status == "pending_company" and (scope.is_admin or s.to_member_id in mine),
        can_cancel=s.status in svc.OPEN_SWAP and (scope.is_admin or s.requested_by_id == request.user.id),
    ) for s in rows]}  # fmt: skip


@router.post("/swaps/{swap_id}/decide", response=SeatOkOut)
def company_decide(request, swap_id: UUID, body: SeatDecideIn):
    svc.company_decide(request=request, scope=org_scope(request), swap_id=swap_id, approve=body.approve,
                       note=body.note)  # fmt: skip
    return {"ok": True}


@router.post("/swaps/{swap_id}/cancel", response=SeatOkOut)
def cancel_swap(request, swap_id: UUID):
    svc.cancel_swap(request=request, scope=org_scope(request), swap_id=swap_id)
    return {"ok": True}


# ---------------------------------------------------------------- line manager view (D22)
@router.get("/team", response=SeatTeamOut)
def team(request, cursor: UUID | None = None, limit: int = 25):
    scope = org_scope(request)
    page = svc.team(scope, cursor=cursor, limit=limit)
    items = []
    for r in page["rows"]:
        e, otj = r["enrollment"], r["otj"]
        items.append({
            "enrollment_id": e.id, "user_id": e.user_id, "name": _name(e.user), "email": e.user.email,
            "program_title": e.course.title, "slug": e.course.slug, "live": r["live"],
            "cohort_name": e.cohort.name if e.cohort_id else None, "group_name": e.group.name if e.group_id else None,
            "progress_pct": float(e.progress_pct), "ksb_met": r["ksb_met"], "ksb_total": r["ksb_total"],
            "otj_rag": otj["rag"], "otj_counted_min": otj["counted_min"], "otj_expected_min": otj["expected_min"],
            "sessions_past": r["sessions_past"], "sessions_attended": r["sessions_attended"],
        })  # fmt: skip
    return {"items": items, "next_cursor": page["next"]}


# ---------------------------------------------------------------- M24: the setup wizard
def _profile_out(org: Organization) -> dict:
    return {"name": org.name, "legal_name": org.legal_name, "vat_number": org.vat_number,
            "billing_address": org.billing_address or {}, "size_band": org.size_band, "sector": org.sector,
            "email_domain": org.email_domain, "domain_join": org.domain_join}  # fmt: skip


@router.get("/profile", response=SeatCompanyProfileOut)
def profile(request):
    return _profile_out(_org(request, allow_setup=True))


@router.patch("/profile", response=SeatCompanyProfileOut)
def update_profile(request, body: SeatCompanyProfileIn):
    _org(request, allow_setup=True)
    data = body.dict(exclude_none=True)
    return _profile_out(
        wizard.update_profile(request=request, scope=org_scope(request, allow_setup=True), data=data)
    )


@router.post("/invite-team", response=SeatInviteTeamOut)
def invite_team(request, body: SeatInviteTeamIn):
    rows = [{"email": r.email, "line_id": r.line_id} for r in body.rows]
    return {"results": wizard.invite_team(request=request, scope=org_scope(request), rows=rows)}


@router.post("/lines/{line_id}/top-up", response=SeatCheckoutOut)
def top_up(request, line_id: UUID, body: SeatTopUpIn):
    return wizard.top_up(
        request=request, scope=org_scope(request), line_id=line_id, seats_wanted=body.seats, back=body.back
    )


@router.get("/checklist", response=SeatChecklistOut)
def checklist(request):
    scope = org_scope(request, OrgRole.ADMIN)
    return wizard.checklist(scope.org_id)


# ---------------------------------------------------------------- weekly slots (M38, Q-L4)
class SeatSlotChoiceOut(Schema):
    id: UUID
    label: str
    tutor_name: str | None = None
    full: bool


class SeatSlotRowOut(Schema):
    enrollment_id: UUID
    name: str
    email: str
    program_id: UUID
    program: str
    cohort_id: UUID
    intake: str
    start_date: date
    slot_deadline: date | None
    group_id: UUID | None
    slot: str | None
    slots: list[SeatSlotChoiceOut]


class SeatSlotsOut(Schema):
    can_choose: bool
    items: list[SeatSlotRowOut]


class SeatSlotIn(Schema):
    enrollment_id: UUID
    group_id: UUID


@router.get("/slots", response=SeatSlotsOut)
def slots(request):
    """The company's people on live intakes that haven't started, with their weekly slot."""
    from . import live_intakes

    scope = org_scope(request)
    in_area = scope.members(OrgMember.objects.all()).values_list("user_id", flat=True)
    rows = live_intakes.company_slots(scope.org_id)
    if not scope.is_admin:
        allowed = set(in_area)  # a manager sees the people in their units, read only
        rows = [r for r in rows if r["user_id"] in allowed]
    return {"can_choose": scope.is_admin, "items": rows}


@router.post("/slots", response=SeatSlotsOut)
def choose_slot(request, body: SeatSlotIn):
    from . import live_intakes

    scope = org_scope(request, OrgRole.ADMIN)
    live_intakes.company_choose_slot(org_id=scope.org_id, enrollment_id=body.enrollment_id, group_id=body.group_id,
                                     by=request.user)  # fmt: skip
    return {"can_choose": True, "items": live_intakes.company_slots(scope.org_id)}


# ---------------------------------------------------------------- private intakes (M40, plan L5, L9)
class SeatIntakeOfferOut(Schema):
    offer_id: UUID
    program_id: UUID
    program_title: str
    module_title: str | None
    min_seats: int


class SeatIntakeRequestOut(Schema):
    id: UUID
    program_title: str
    module_title: str | None
    seats: int
    earliest_start: date
    times: str
    notes: str
    status: str
    created_at: datetime
    currency: str
    exponent: int
    cohort_name: str | None
    cohort_start: date | None
    quote_minor: int | None
    quote_per_seat: bool
    quote_valid_until: date | None
    quoted_at: datetime | None
    quote_expired: bool
    quote_note: str
    pay_by: str
    invoice_url: str
    staff_note: str


class SeatIntakeRequestsOut(Schema):
    currency: str
    exponent: int
    offers: list[SeatIntakeOfferOut]
    items: list[SeatIntakeRequestOut]


class SeatIntakeRequestIn(Schema):
    offer_id: UUID
    seats: int = Field(..., ge=1, le=500)
    earliest_start: date
    times: str = Field("", max_length=300)
    notes: str = Field("", max_length=2000)


class SeatIntakeAcceptIn(Schema):
    pay_by: Literal["card", "invoice"]
    quoted_at: datetime  # the quote the company saw (a newer one is refused)


def _intake_requests(org: Organization) -> dict:
    from django.utils import timezone

    from . import private_intakes

    items = private_intakes.company_requests(org.id)
    titles = svc._titles({r.program for r in items}) if items else {}
    today = timezone.localdate()
    return {
        "currency": org.billing_currency, "exponent": _exponent(org.billing_currency),
        "offers": private_intakes.offers(org),
        "items": [{
            "id": r.id, "program_title": r.program.title,
            "module_title": titles.get((r.program_id, r.offer.module_key)) if r.offer.module_key else None,
            "seats": r.seats, "earliest_start": r.earliest_start, "times": r.times, "notes": r.notes,
            "status": r.status, "created_at": r.created_at, "currency": r.currency,
            "exponent": _exponent(r.currency),
            "cohort_name": r.cohort.name if r.cohort_id and r.status != "submitted" else None,
            "cohort_start": r.cohort.start_date if r.cohort_id and r.status != "submitted" else None,
            "quote_minor": r.quote_minor if r.quoted_at else None, "quote_per_seat": r.quote_per_seat,
            "quote_valid_until": r.quote_valid_until, "quoted_at": r.quoted_at,
            "quote_expired": bool(r.status == "quoted" and r.quote_valid_until and r.quote_valid_until < today),
            "quote_note": r.quote_note, "pay_by": r.pay_by, "invoice_url": r.invoice_url, "staff_note": r.staff_note,
        } for r in items],
    }  # fmt: skip


@router.get("/intake-requests", response=SeatIntakeRequestsOut)
def intake_requests(request):
    return _intake_requests(_org(request, allow_setup=False))


@router.post("/intake-requests", response=SeatIntakeRequestsOut)
def request_intake(request, body: SeatIntakeRequestIn):
    from . import private_intakes

    org = _org(request, allow_setup=False)
    private_intakes.request_intake(org=org, user=request.user, offer_id=body.offer_id, seats_wanted=body.seats,
                                   earliest_start=body.earliest_start, times=body.times, notes=body.notes)  # fmt: skip
    return _intake_requests(org)


@router.post("/intake-requests/{request_id}/withdraw", response=SeatIntakeRequestsOut)
def withdraw_intake_request(request, request_id: UUID):
    from . import private_intakes

    org = _org(request, allow_setup=False)
    private_intakes.withdraw(org_id=org.id, request_id=request_id, user=request.user)
    return _intake_requests(org)


@router.post("/intake-requests/{request_id}/decline", response=SeatIntakeRequestsOut)
def decline_intake_quote(request, request_id: UUID):
    from . import private_intakes

    org = _org(request, allow_setup=False)
    private_intakes.decline(org_id=org.id, request_id=request_id, user=request.user)
    return _intake_requests(org)


@router.post("/intake-requests/{request_id}/accept", response=SeatIntakeRequestsOut)
def accept_intake_quote(request, request_id: UUID, body: SeatIntakeAcceptIn):
    from . import private_intakes

    org = _org(request, allow_setup=False)
    private_intakes.accept(org=org, request_id=request_id, user=request.user, pay_by=body.pay_by,
                           quoted_at=body.quoted_at)  # fmt: skip
    return _intake_requests(org)


@router.post("/intake-requests/{request_id}/send-invoice", response=SeatIntakeRequestsOut)
def send_intake_invoice(request, request_id: UUID):
    """An accepted invoice quote whose invoice didn't go out (Stripe was down): send it again."""
    from . import private_intakes

    org = _org(request, allow_setup=False)
    private_intakes.send_invoice(request_id, org_id=org.id)
    return _intake_requests(org)


@router.post("/intake-requests/{request_id}/pay", response=SeatCheckoutOut)
def pay_intake_quote(request, request_id: UUID):
    from . import private_intakes

    org = _org(request, allow_setup=False)
    return private_intakes.pay_by_card(org=org, request_id=request_id, user=request.user)
