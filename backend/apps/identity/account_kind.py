"""M25: account kinds (docs/milestones/M25-who-sees-what.md, V1, V5, V6).

A "company" account was made for running a company: it lands in the company workspace first.
Since 2026-12-02 (user decision) it can also learn and buy for itself, like any account: there is
no shop restriction any more, so "Also learn for yourself" is gone. It is chosen at sign-up only, by the Organisation side of
the sign-up page (email or Google/Microsoft), which sets the short-lived `signup_as=org` cookie.
The cookie only changes where the account lands, so trusting it is safe. An existing account never
changes kind because of an invite or a log-in; an account made for an owner/admin/manager invite
(signed up after it was sent) becomes a company account when it accepts (org.services).
"""

from __future__ import annotations

SIGNUP_COOKIE = "signup_as"


def kind_from_signup(request, user) -> None:
    """Called while allauth saves a NEW user (email or social sign-up)."""
    if request is not None and getattr(request, "COOKIES", {}).get(SIGNUP_COOKIE) == "org":
        user.account_kind = user.Kind.COMPANY


def make_personal(user) -> None:
    if user.account_kind != user.Kind.PERSONAL:
        user.account_kind = user.Kind.PERSONAL
        user.save(update_fields=["account_kind"])
