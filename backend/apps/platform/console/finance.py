"""Finance › Overview, Company billing and Monthly plans (M35, docs/milestones/M35-finance-support.md).

Money: totals are GBP pence. Learner orders and company purchases paid in full keep the GBP value
fixed at checkout; company instalments and programme seat orders are converted at the latest rate
(reporting only, like the rest of the console). A company purchase paid by instalments counts each
instalment when it is paid, never the whole purchase, so nothing is counted twice. Learner monthly
plans are counted as the order (the course sale), as Sales & orders already does.

Read with `finance.view`; the company billing lists also open with `companies.manage` (the staff
who run company accounts). Every change stays on its own page (Company packages, Refunds and
departures), so these endpoints only read."""

from collections import defaultdict
from datetime import date, datetime, timedelta
from typing import Literal
from uuid import UUID

from django.db.models import Count, Q, Sum
from django.utils import timezone
from ninja import Schema

from apps.commerce.models import Currency, InstalmentPlan, Order, OrderItem
from apps.corporate.instalments import instalment_state
from apps.corporate.models import CancellationRequest, ProgramSeatOrder, SeatInstalment, SeatPurchase
from apps.payouts.models import PayoutRequest
from core import cursor as keyset
from core.staff_perms import has_perm

from . import metrics
from .common import (
    ConsoleKpiOut,
    ConsolePointOut,
    ConsoleRangeOut,
    clamp,
    kpi,
    parse_range,
    router,
    staff,
    staff_any,
)
from .delivery import _after

FINANCE, COMPANIES = "finance.view", "companies.manage"
SEAT_PAID = ("paid", "partial", "refunded")  # money came in (refunds are reported apart)
UNPAID = (SeatInstalment.Status.PENDING, SeatInstalment.Status.SENT, SeatInstalment.Status.FAILED)
REFUND_TYPES = ~Q(type=CancellationRequest.Type.POSTPONEMENT)
# Unpaid instalments of a refunded, voided or expired package are owed by nobody: nothing voids
# them when the package ends, so every "owed" figure and filter leaves them out.
DEAD_UNPAID = Q(status__in=UNPAID) & Q(seat_purchase__status__in=("refunded", "expired", "voided"))


def _billing_reader(request) -> None:
    staff_any(request, FINANCE, COMPANIES)


def _exponents() -> dict:
    return dict(Currency.objects.values_list("code", "exponent"))


# ---------------------------------------------------------------- company money
def company_revenue(start: datetime, end: datetime, cache: dict | None = None) -> dict:
    """Company money in [start, end), GBP pence: seat packages paid in full, instalments paid, and
    programme seat orders. Also a per-day series."""
    cache = {} if cache is None else cache
    per_day: dict = defaultdict(int)
    tz = timezone.get_current_timezone()
    full = 0
    for paid_at, gbp in SeatPurchase.objects.filter(
        payment_plan=SeatPurchase.PaymentPlan.FULL, status__in=SEAT_PAID, paid_at__gte=start, paid_at__lt=end
    ).values_list("paid_at", "gbp_total_minor"):
        full += gbp
        per_day[timezone.localtime(paid_at, tz).date()] += gbp
    instalments = 0
    for paid_at, code, minor in SeatInstalment.objects.filter(
        status=SeatInstalment.Status.PAID, paid_at__gte=start, paid_at__lt=end
    ).values_list("paid_at", "currency", "amount_minor"):
        gbp = metrics._to_gbp([(code, minor)], cache)
        instalments += gbp
        per_day[timezone.localtime(paid_at, tz).date()] += gbp
    programmes = 0
    for paid_at, code, minor in ProgramSeatOrder.objects.filter(
        status=ProgramSeatOrder.Status.PAID, paid_at__gte=start, paid_at__lt=end
    ).values_list("paid_at", "currency", "total_minor"):
        gbp = metrics._to_gbp([(code, minor)], cache)
        programmes += gbp
        per_day[timezone.localtime(paid_at, tz).date()] += gbp
    return {"packages": full + instalments, "programmes": programmes, "total": full + instalments + programmes,
            "per_day": per_day}  # fmt: skip


def company_refunds_gbp(start: datetime, end: datetime, cache: dict) -> int:
    rows = CancellationRequest.objects.filter(
        REFUND_TYPES, refunded_at__gte=start, refunded_at__lt=end, refund_amount_minor__gt=0
    ).values_list("refund_currency", "refund_amount_minor")
    return metrics._to_gbp(list(rows), cache)


def company_waiting(cache: dict) -> dict:
    """What waits in company billing now (also on the Finance overview)."""
    now = timezone.now()
    unpaid = SeatInstalment.objects.filter(status__in=UNPAID).exclude(DEAD_UNPAID)
    outstanding = metrics._to_gbp(list(unpaid.values_list("currency", "amount_minor")), cache)
    counts = unpaid.aggregate(
        failed=Count("id", filter=Q(status=SeatInstalment.Status.FAILED)),
        overdue=Count("id", filter=~Q(status=SeatInstalment.Status.FAILED) & Q(due_at__lt=now)),
        n=Count("id"),
    )
    cases = CancellationRequest.objects.filter(REFUND_TYPES).aggregate(
        to_refund=Count("id", filter=Q(status=CancellationRequest.Status.APPROVED)),
        to_review=Count("id", filter=Q(status__in=(CancellationRequest.Status.SUBMITTED,
                                                   CancellationRequest.Status.UNDER_REVIEW))),
    )  # fmt: skip
    return {
        "instalments_unpaid": counts["n"],
        "outstanding_gbp_minor": outstanding,
        "instalments_failed": counts["failed"],
        "instalments_overdue": counts["overdue"],
        "awaiting_payment": SeatPurchase.objects.filter(status=SeatPurchase.Status.PENDING).count()
        + ProgramSeatOrder.objects.filter(status=ProgramSeatOrder.Status.PENDING).count(),
        "refunds_to_process": cases["to_refund"],
        "refunds_to_review": cases["to_review"],
    }


# ---------------------------------------------------------------- overview
class ConsoleFinanceStreamOut(Schema):
    key: str
    label: str
    value: ConsoleKpiOut


class ConsoleFinanceWaitingOut(Schema):
    payouts_pending: int
    payouts_gbp_minor: int
    learner_plans_past_due: int
    company_instalments_failed: int
    company_instalments_overdue: int
    company_outstanding_gbp_minor: int
    company_refunds_to_process: int
    company_refunds_to_review: int
    failed_payments_7d: int


class ConsoleFinanceAttentionOut(Schema):
    key: str
    count: int
    title: str
    detail: str
    url: str
    tone: Literal["warning", "danger", "info"]


class ConsoleFinanceOverviewOut(Schema):
    range: ConsoleRangeOut
    revenue: ConsoleKpiOut  # every stream, GBP pence
    refunds: ConsoleKpiOut  # learner and company refunds made in the window
    streams: list[ConsoleFinanceStreamOut]
    series: list[ConsolePointOut]  # daily revenue, every stream
    waiting: ConsoleFinanceWaitingOut
    attention: list[ConsoleFinanceAttentionOut]


def _plural(n: int, one: str, many: str | None = None) -> str:
    return f"{n} {one if n == 1 else (many or one + 's')}"


@router.get("/finance/overview", response=ConsoleFinanceOverviewOut)
def finance_overview(request, range: str = "30d", start: date | None = None, end: date | None = None):
    """Finance home (plan §2): revenue by stream against the previous period, and what waits."""
    staff(request, "finance")
    r = parse_range(range, start, end)
    cache: dict = {}
    learners, learners_before = metrics.sales(r.start, r.end), metrics.sales(r.previous_start, r.previous_end)
    subs = metrics.subscription_revenue_gbp(r.start, r.end)
    subs_before = metrics.subscription_revenue_gbp(r.previous_start, r.previous_end)
    company = company_revenue(r.start, r.end, cache)
    company_before = company_revenue(r.previous_start, r.previous_end, cache)
    total = learners["gbp"] + subs + company["total"]
    total_before = learners_before["gbp"] + subs_before + company_before["total"]
    refunds = metrics.refunds_gbp(r.start, r.end) + company_refunds_gbp(r.start, r.end, cache)
    refunds_before = metrics.refunds_gbp(r.previous_start, r.previous_end) + company_refunds_gbp(
        r.previous_start, r.previous_end, cache
    )
    subs_days = {p["day"]: p["value"] for p in metrics.subscription_series(r.start, r.end)}
    series = [
        {
            "day": p["day"],
            "value": p["value"] + subs_days.get(p["day"], 0) + company["per_day"].get(p["day"], 0),
        }
        for p in metrics.revenue_series(r.start, r.end)
    ]

    pending = PayoutRequest.objects.filter(status="pending").aggregate(
        n=Count("id"), gbp=Sum("amount_gbp_minor")
    )
    past_due = InstalmentPlan.objects.filter(status=InstalmentPlan.Status.PAST_DUE).count()
    week = timezone.now() - timedelta(days=7)
    # orders only: the row links to Sales' failed orders, so the number matches that page
    # (failed monthly plans have their own row; subscriptions retry through Stripe)
    failed = Order.objects.filter(status="failed", created_at__gte=week).count()
    co = company_waiting(cache)
    waiting = {
        "payouts_pending": pending["n"], "payouts_gbp_minor": pending["gbp"] or 0,
        "learner_plans_past_due": past_due,
        "company_instalments_failed": co["instalments_failed"],
        "company_instalments_overdue": co["instalments_overdue"],
        "company_outstanding_gbp_minor": co["outstanding_gbp_minor"],
        "company_refunds_to_process": co["refunds_to_process"],
        "company_refunds_to_review": co["refunds_to_review"],
        "failed_payments_7d": failed,
    }  # fmt: skip
    rows = [
        ("payouts", pending["n"], _plural(pending["n"], "payout request"), "Instructors waiting to be paid.",
         "/finance/payouts?tab=requests", "warning"),
        ("company_failed", co["instalments_failed"], _plural(co["instalments_failed"], "failed company instalment"),
         "Stripe could not take the payment.", "/finance/company-billing?tab=instalments&state=failed", "danger"),
        ("company_overdue", co["instalments_overdue"], _plural(co["instalments_overdue"], "overdue company instalment"),
         "Past their due date and not paid.", "/finance/company-billing?tab=instalments&state=overdue", "warning"),
        ("plans_past_due", past_due, _plural(past_due, "learner monthly plan") + " overdue",
         "A monthly payment failed; access pauses after the grace period.", "/finance/monthly-plans?status=past_due",
         "danger"),
        ("refunds", co["refunds_to_process"], _plural(co["refunds_to_process"], "company refund") + " to make",
         "Approved, waiting for the refund.", "/finance/company-billing?tab=refunds&state=to_refund", "warning"),
        ("cases", co["refunds_to_review"], _plural(co["refunds_to_review"], "company request") + " to decide",
         "Cancellations and refunds asked for by companies.",
         # deciding is Company accounts' page; Finance alone can only see the list
         "/finance/refunds" if has_perm(request, COMPANIES)
         else "/finance/company-billing?tab=refunds&state=to_review", "info"),
        ("failed", failed, _plural(failed, "failed payment"), "Orders in the last 7 days.",
         "/finance/sales?tab=orders&status=failed", "danger"),
    ]  # fmt: skip
    return {
        "range": r.out(),
        "revenue": kpi(total, total_before),
        "refunds": kpi(refunds, refunds_before),
        "streams": [
            {
                "key": "courses",
                "label": "Learner orders",
                "value": kpi(learners["gbp"], learners_before["gbp"]),
            },
            {"key": "subscriptions", "label": "Subscriptions", "value": kpi(subs, subs_before)},
            {
                "key": "packages",
                "label": "Company packages",
                "value": kpi(company["packages"], company_before["packages"]),
            },
            {
                "key": "programmes",
                "label": "Company programme seats",
                "value": kpi(company["programmes"], company_before["programmes"]),
            },
        ],  # fmt: skip
        "series": series,
        "waiting": waiting,
        "attention": [
            {"key": k, "count": n, "title": t, "detail": d, "url": u, "tone": tone}
            for k, n, t, d, u, tone in rows
            if n
        ],
    }


# ---------------------------------------------------------------- company billing
class ConsoleCompanyBillingOut(Schema):
    paid_12m_gbp_minor: int
    instalments_unpaid: int
    outstanding_gbp_minor: int
    instalments_failed: int
    instalments_overdue: int
    awaiting_payment: int
    refunds_to_process: int
    refunds_to_review: int


@router.get("/finance/company-billing", response=ConsoleCompanyBillingOut)
def company_billing(request):
    _billing_reader(request)
    cache: dict = {}
    now = timezone.now()
    return {
        "paid_12m_gbp_minor": company_revenue(now - timedelta(days=365), now, cache)["total"],
        **company_waiting(cache),
    }


class ConsoleCompanyOrderOut(Schema):
    id: UUID
    kind: Literal["package", "programme"]
    org_id: UUID
    org_name: str
    title: str
    seats: int
    currency: str
    exponent: int
    total_minor: int
    status: str
    payment_plan: str  # full | instalments (programme seat orders are always paid in full)
    paid_at: datetime | None
    created_at: datetime


class ConsoleCompanyOrderPageOut(Schema):
    items: list[ConsoleCompanyOrderOut]
    next_cursor: str | None


ORDER_STATES = {
    "paid": (Q(status__in=("paid", "partial")), Q(status="paid")),
    "pending": (Q(status="pending"), Q(status="pending")),
    "refunded": (Q(status="refunded"), Q(pk__in=[])),
    "expired": (Q(status__in=("expired", "voided")), Q(status="expired")),
}


@router.get("/finance/company-orders", response=ConsoleCompanyOrderPageOut)
def company_orders(
    request,
    state: Literal["", "paid", "pending", "refunded", "expired"] = "",
    kind: Literal["", "package", "programme"] = "",
    org_id: UUID | None = None,
    cursor: str | None = None,
    limit: int = 25,
):
    """Every company order, newest first: seat packages (courses) and programme seat orders (M22).
    Two tables, one keyset: each gives its next `limit` rows and the merge keeps the newest."""
    _billing_reader(request)
    limit = clamp(limit, 50)
    after = _after(cursor, 2, datetime.fromisoformat)
    older = Q(created_at__lt=after[0]) | Q(created_at=after[0], id__lt=after[1]) if after else Q()
    rows: list[dict] = []
    if kind in ("", "package"):
        qs = SeatPurchase.objects.filter(older).select_related("org", "offering__course")
        if state:
            qs = qs.filter(ORDER_STATES[state][0])
        if org_id:
            qs = qs.filter(org_id=org_id)
        rows += [
            {"id": p.id, "kind": "package", "org_id": p.org_id, "org_name": p.org.name,
             "title": p.offering.course.title, "seats": p.quantity, "currency": p.currency,
             "total_minor": p.total_minor, "status": p.status, "payment_plan": p.payment_plan,
             "paid_at": p.paid_at, "created_at": p.created_at}
            for p in qs.order_by("-created_at", "-id")[: limit + 1]
        ]  # fmt: skip
    if kind in ("", "programme"):
        qs = (
            ProgramSeatOrder.objects.filter(older)
            .exclude(status=ProgramSeatOrder.Status.DRAFT)
            .select_related("org")
            .prefetch_related("lines__offer__program")
        )
        if state:
            qs = qs.filter(ORDER_STATES[state][1])
        if org_id:
            qs = qs.filter(org_id=org_id)
        for o in qs.order_by("-created_at", "-id")[: limit + 1]:
            lines = list(o.lines.all())
            titles = list(dict.fromkeys(line.offer.program.title for line in lines))
            rows.append({
                "id": o.id, "kind": "programme", "org_id": o.org_id, "org_name": o.org.name,
                "title": ", ".join(titles) or "Programme seats", "seats": sum(line.seats for line in lines),
                "currency": o.currency, "total_minor": o.total_minor, "status": o.status,
                "payment_plan": "full", "paid_at": o.paid_at, "created_at": o.created_at,
            })  # fmt: skip
    rows.sort(key=lambda x: (x["created_at"], x["id"]), reverse=True)
    page = rows[:limit]
    exp = _exponents()
    for x in page:
        x["exponent"] = exp.get(x["currency"], 2)
    last = page[-1] if page else None
    more = len(rows) > limit
    return {
        "items": page,
        "next_cursor": keyset.encode(last["created_at"].isoformat(), last["id"]) if more else None,
    }


class ConsoleCompanyInstalmentOut(Schema):
    id: UUID
    purchase_id: UUID
    org_id: UUID
    org_name: str
    title: str
    sequence: int
    amount_minor: int
    currency: str
    exponent: int
    due_at: datetime
    state: str  # pending | sent | paid | failed | void | overdue
    paid_at: datetime | None


class ConsoleCompanyInstalmentPageOut(Schema):
    items: list[ConsoleCompanyInstalmentOut]
    next_cursor: str | None


@router.get("/finance/company-instalments", response=ConsoleCompanyInstalmentPageOut)
def company_instalments(
    request,
    state: Literal["", "upcoming", "overdue", "failed", "paid"] = "",
    cursor: str | None = None,
    limit: int = 25,
):
    """Company instalments across every purchase, by due date (oldest first: the most pressing).
    upcoming = not sent or sent, not yet due; overdue = unpaid past its due date."""
    _billing_reader(request)
    limit = clamp(limit, 50)
    now = timezone.now()
    qs = (
        SeatInstalment.objects.exclude(status=SeatInstalment.Status.VOID)
        .exclude(DEAD_UNPAID)
        .select_related("org", "seat_purchase__offering__course")
    )
    waiting = Q(status__in=(SeatInstalment.Status.PENDING, SeatInstalment.Status.SENT))
    qs = {
        "upcoming": qs.filter(waiting, due_at__gte=now),
        "overdue": qs.filter(waiting, due_at__lt=now),
        "failed": qs.filter(status=SeatInstalment.Status.FAILED),
        "paid": qs.filter(status=SeatInstalment.Status.PAID),
        "": qs,
    }[state]
    if after := _after(cursor, 2, datetime.fromisoformat):
        qs = qs.filter(Q(due_at__gt=after[0]) | Q(due_at=after[0], id__gt=after[1]))
    fetched = list(qs.order_by("due_at", "id")[: limit + 1])
    page = fetched[:limit]
    exp = _exponents()
    last = page[-1] if page else None
    return {
        "items": [
            {
                "id": i.id,
                "purchase_id": i.seat_purchase_id,
                "org_id": i.org_id,
                "org_name": i.org.name,
                "title": i.seat_purchase.offering.course.title,
                "sequence": i.sequence,
                "amount_minor": i.amount_minor,
                "currency": i.currency,
                "exponent": exp.get(i.currency, 2),
                "due_at": i.due_at,
                "state": instalment_state(i),
                "paid_at": i.paid_at,
            }
            for i in page
        ],  # fmt: skip
        "next_cursor": keyset.encode(last.due_at.isoformat(), last.id) if len(fetched) > limit else None,
    }


class ConsoleCompanyRefundOut(Schema):
    id: UUID
    org_id: UUID
    org_name: str
    type: str
    status: str
    reason: str
    amount_minor: int | None  # the refund made, or None before it is made
    currency: str
    exponent: int
    created_at: datetime
    refunded_at: datetime | None


class ConsoleCompanyRefundPageOut(Schema):
    items: list[ConsoleCompanyRefundOut]
    next_cursor: str | None


@router.get("/finance/company-refunds", response=ConsoleCompanyRefundPageOut)
def company_refunds(
    request,
    state: Literal["", "to_refund", "to_review", "refunded", "rejected"] = "",
    cursor: str | None = None,
    limit: int = 25,
):
    """Company cancellations and refunds (not postponements), newest first. Decisions and refunds
    are made in Finance › Refunds and departures (companies.manage)."""
    _billing_reader(request)
    limit = clamp(limit, 50)
    S = CancellationRequest.Status
    qs = CancellationRequest.objects.filter(REFUND_TYPES).select_related("org", "seat_purchase")
    qs = {
        "to_refund": qs.filter(status=S.APPROVED),
        "to_review": qs.filter(status__in=(S.SUBMITTED, S.UNDER_REVIEW)),
        "refunded": qs.filter(status=S.PROCESSED),
        "rejected": qs.filter(status=S.REJECTED),
        "": qs,
    }[state]
    if after := _after(cursor, 2, datetime.fromisoformat):
        qs = qs.filter(Q(created_at__lt=after[0]) | Q(created_at=after[0], id__lt=after[1]))
    fetched = list(qs.order_by("-created_at", "-id")[: limit + 1])
    page = fetched[:limit]
    exp = _exponents()

    def currency(c) -> str:
        return c.refund_currency or (c.seat_purchase.currency if c.seat_purchase_id else "GBP")

    last = page[-1] if page else None
    return {
        "items": [
            {
                "id": c.id,
                "org_id": c.org_id,
                "org_name": c.org.name,
                "type": c.type,
                "status": c.status,
                "reason": c.reason,
                "amount_minor": c.refund_amount_minor if c.refunded_at else None,
                "currency": currency(c),
                "exponent": exp.get(currency(c), 2),
                "created_at": c.created_at,
                "refunded_at": c.refunded_at,
            }
            for c in page
        ],  # fmt: skip
        "next_cursor": keyset.encode(last.created_at.isoformat(), last.id) if len(fetched) > limit else None,
    }


# ---------------------------------------------------------------- learner monthly plans
class ConsoleMonthlyPlanOut(Schema):
    id: UUID
    order_id: UUID
    name: str
    email: str
    titles: list[str]
    count: int
    paid_count: int
    amount_minor: int
    currency: str
    exponent: int
    status: str
    grace_until: datetime | None
    last_failed_at: datetime | None
    created_at: datetime


class ConsoleMonthlyPlanPageOut(Schema):
    items: list[ConsoleMonthlyPlanOut]
    next_cursor: str | None


@router.get("/finance/monthly-plans", response=ConsoleMonthlyPlanPageOut)
def monthly_plans(
    request,
    status: Literal["", "pending", "active", "past_due", "completed", "cancelled"] = "",
    cursor: str | None = None,
    limit: int = 25,
):
    """Learners paying a programme place monthly (M21), newest first; `status=past_due` lists the
    overdue ones (the Overview links there)."""
    staff(request, "finance")
    limit = clamp(limit, 50)
    qs = InstalmentPlan.objects.select_related("order__user")
    if status:
        qs = qs.filter(status=status)
    if after := _after(cursor, 2, datetime.fromisoformat):
        qs = qs.filter(Q(created_at__lt=after[0]) | Q(created_at=after[0], id__lt=after[1]))
    fetched = list(qs.order_by("-created_at", "-id")[: limit + 1])
    page = fetched[:limit]
    titles: dict = defaultdict(list)
    for order_id, title in OrderItem.objects.filter(order_id__in=[p.order_id for p in page]).values_list(
        "order_id", "course__title"
    ):
        titles[order_id].append(title)
    exp = _exponents()
    last = page[-1] if page else None
    return {
        "items": [
            {
                "id": p.id,
                "order_id": p.order_id,
                "name": p.order.user.full_name if p.order.user else "",
                "email": p.order.user.email if p.order.user else "",
                "titles": titles[p.order_id],
                "count": p.count,
                "paid_count": p.paid_count,
                "amount_minor": p.amount_minor,
                "currency": p.order.currency_id,
                "exponent": exp.get(p.order.currency_id, 2),
                "status": p.status,
                "grace_until": p.grace_until,
                "last_failed_at": p.last_failed_at,
                "created_at": p.created_at,
            }
            for p in page
        ],  # fmt: skip
        "next_cursor": keyset.encode(last.created_at.isoformat(), last.id) if len(fetched) > limit else None,
    }
