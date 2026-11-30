"""A company purchase priced in another currency, in pounds (reports and instructor shares).

Staff can agree quotes and instalment plans in any currency; the pound value is worked out
at today's rate, the same way a learner's order is (commerce.pricing)."""

from __future__ import annotations

from decimal import Decimal

from core.errors import ServiceError


def gbp_total(total_minor: int, currency: str, fallback_rate: Decimal | None = None) -> tuple[int, Decimal]:
    """(pence, rate) for an amount in `currency`, at today's rate, else `fallback_rate` (the rate
    kept when a quote was made). Raises no_rate / bad_currency when it can't."""
    from apps.commerce import pricing
    from apps.commerce.models import Currency

    code = (currency or "").upper()
    if code == "GBP":
        return total_minor, Decimal(1)
    exponent = Currency.objects.filter(code=code).values_list("exponent", flat=True).first()
    if exponent is None:
        raise ServiceError("bad_currency", f"{code or 'That currency'} is not a currency we sell in.")
    try:
        rate = pricing.latest_rate(code)
    except ServiceError:
        if not fallback_rate:
            raise
        rate = fallback_rate
    return pricing.gbp_equivalent(total_minor, exponent, rate), rate
