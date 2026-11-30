"""M25: account kinds (docs/milestones/M25-who-sees-what.md, V1, V5, V6).

A "company" account was made for running a company: it sees the company workspace and its own
company's training, and never the shop. It is chosen at sign-up only, by the Organisation side of
the sign-up page (email or Google/Microsoft), which sets the short-lived `signup_as=org` cookie.
The cookie can only make an account MORE limited, so trusting it is safe. An existing account never
changes kind because of an invite or a log-in; an account made for an owner/admin/manager invite
(signed up after it was sent) becomes a company account when it accepts (org.services). "Also learn for yourself" turns the shop on (one way).
"""

from __future__ import annotations

from core.errors import ServiceError

SIGNUP_COOKIE = "signup_as"


def kind_from_signup(request, user) -> None:
    """Called while allauth saves a NEW user (email or social sign-up)."""
    if request is not None and getattr(request, "COOKIES", {}).get(SIGNUP_COOKIE) == "org":
        user.account_kind = user.Kind.COMPANY


def require_personal(user) -> None:
    """Buying, the wallet, plans, packages, the wishlist and applying to teach are personal."""
    if getattr(user, "account_kind", "personal") == "company":
        raise ServiceError(
            "company_account",
            "This is a company account. Choose “Also learn for yourself” in your account menu to buy for yourself.",
            status=403,
        )


def make_personal(user) -> None:
    if user.account_kind != user.Kind.PERSONAL:
        user.account_kind = user.Kind.PERSONAL
        user.save(update_fields=["account_kind"])
