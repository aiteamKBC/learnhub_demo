"""Instructor revenue screens (studio). RLS limits every query to the instructor's own rows."""

from django.db.models import Max, Min, Q, Sum
from django.db.models.functions import TruncMonth
from django.utils import timezone

from .models import Earning, Payout


def balance(*, user_id) -> dict:
    """One query: payable now, still in the refund window, paid out to date."""
    now = timezone.now()
    unpaid = Q(payout__isnull=True)
    agg = Earning.objects.filter(user_id=user_id).aggregate(
        available=Sum("amount_gbp_minor", filter=unpaid & Q(available_at__lte=now), default=0),
        pending=Sum("amount_gbp_minor", filter=unpaid & Q(available_at__gt=now), default=0),
        paid=Sum("amount_gbp_minor", filter=Q(payout__status=Payout.Status.PAID), default=0),
        in_payout=Sum(
            "amount_gbp_minor", filter=Q(payout__isnull=False) & ~Q(payout__status__in=SETTLED), default=0
        ),
    )
    return agg


SETTLED = (Payout.Status.PAID, Payout.Status.FAILED)


def balances(*, q: str = "", limit: int = 200) -> list[dict]:
    """Console > Payouts > Balances: one aggregate over the ledger, per instructor."""
    now = timezone.now()
    unpaid = Q(payout__isnull=True)
    qs = Earning.objects.all()
    if q:
        qs = qs.filter(Q(user__full_name__icontains=q) | Q(user__email__icontains=q))
    rows = (
        qs.values("user_id", "user__full_name", "user__email")
        .annotate(
            available=Sum("amount_gbp_minor", filter=unpaid & Q(available_at__lte=now), default=0),
            pending=Sum("amount_gbp_minor", filter=unpaid & Q(available_at__gt=now), default=0),
            in_payout=Sum("amount_gbp_minor", filter=Q(payout__isnull=False) & ~Q(payout__status__in=SETTLED),
                          default=0),
            paid=Sum("amount_gbp_minor", filter=Q(payout__status=Payout.Status.PAID), default=0),
            total=Sum("amount_gbp_minor", default=0),
        )
        .order_by("-available", "user__full_name")
    )  # fmt: skip
    return list(rows[:limit])


def totals_by_user(user_ids) -> dict:
    """{user_id: all-time earnings} for a page of instructors (one query)."""
    return dict(
        Earning.objects.filter(user_id__in=list(user_ids))
        .values("user_id")
        .annotate(t=Sum("amount_gbp_minor"))
        .values_list("user_id", "t")
    )


def by_month(*, user_id, months: int = 12) -> list[dict]:
    since = timezone.now() - timezone.timedelta(days=31 * months)
    return list(
        Earning.objects.filter(user_id=user_id, earned_at__gte=since)
        .annotate(month=TruncMonth("earned_at"))
        .values("month", "channel")
        .annotate(amount=Sum("amount_gbp_minor"))
        .order_by("month", "channel")
    )


def by_course(*, user_id):
    return (
        Earning.objects.filter(user_id=user_id)
        .values("course_id", "course__title")
        .annotate(amount=Sum("amount_gbp_minor"))
        .order_by("-amount")
    )


# ---------------------------------------------------------------- the period a payout covers
# A payout settles ledger lines; the earliest and latest of them say which earnings it is
# for (mockup 31: "1-31 Oct 2026"). A negative "carried over" adjustment is dated when the
# payout was made, not when anything was earned, so it doesn't count.
def _earned_lines():
    return Earning.objects.exclude(kind=Earning.Kind.ADJUSTMENT, amount_gbp_minor__lt=0)


def _day(dt):
    return timezone.localtime(dt).date() if dt else None


def payout_periods(payout_ids) -> dict:
    """{payout_id: (first day, last day)} of the earnings each payout settles (one query)."""
    rows = (
        _earned_lines()
        .filter(payout_id__in=list(payout_ids))
        .values("payout_id")
        .annotate(start=Min("earned_at"), end=Max("earned_at"))
    )
    return {r["payout_id"]: (_day(r["start"]), _day(r["end"])) for r in rows}


def open_period(*, user_id):
    """The earnings a request made now would settle: every available line not yet paid."""
    agg = (
        _earned_lines()
        .filter(user_id=user_id, payout__isnull=True, available_at__lte=timezone.now())
        .aggregate(start=Min("earned_at"), end=Max("earned_at"))
    )
    return _day(agg["start"]), _day(agg["end"])


def request_periods(requests, *, user_id) -> dict:
    """{request_id: (from, to)} for a page of one instructor's payout requests (two queries
    at most): a request that became a payout covers that payout's lines; one still waiting
    covers the balance it would take; a rejected one covers nothing."""
    linked = payout_periods([r.payout_id for r in requests if r.payout_id])
    waiting = [r for r in requests if r.payout_id is None and r.status in ("pending", "approved", "disputed")]
    span = open_period(user_id=user_id) if waiting else (None, None)
    out = {r.id: linked.get(r.payout_id, (None, None)) for r in requests if r.payout_id}
    out.update({r.id: span for r in waiting})
    return out
