"""Optimised READ queries (commerce): select_related/prefetch_related, no N+1."""

from datetime import timedelta

CLOCK_SKEW = timedelta(minutes=2)


def subscription_prices(subs) -> dict:
    """What each subscription costs per billing period, in its own currency's minor units.

    Checkout charges the plan's Stripe price for the subscription's currency, times the seats
    (a subscription stores no price of its own). Subscription promotions are one-off Stripe
    coupons (duration "once"), so they discount the first payment only: the recurring price is
    the plan price. {subscription id: {"unit_amount_minor", "amount_minor", "exponent"}};
    the amounts are None when the plan has no price in that currency, or when the price was
    changed after the subscription started: Stripe keeps billing an existing subscription at its
    old price, so the current plan price would be wrong for it, and we show nothing rather than a
    guess."""
    from .models import Currency, PlanPrice

    subs = list(subs)
    if not subs:
        return {}
    plan_ids = {s.plan_id for s in subs}
    codes = {s.currency_id for s in subs}
    prices = {
        (p.plan_id, p.currency_id): (p.amount_minor, p.updated_at)
        for p in PlanPrice.objects.filter(plan_id__in=plan_ids, currency_id__in=codes)
    }
    exponents = dict(Currency.objects.filter(code__in=codes).values_list("code", "exponent"))
    out = {}
    for s in subs:
        amount, changed = prices.get((s.plan_id, s.currency_id), (None, None))
        # updated_at is stamped by Django and created_at by the database: allow for clock skew
        unit = amount if changed is not None and changed <= s.created_at + CLOCK_SKEW else None
        out[s.id] = {
            "unit_amount_minor": unit,
            "amount_minor": None if unit is None else unit * max(1, s.seats),
            "exponent": exponents.get(s.currency_id, 2),
        }
    return out
