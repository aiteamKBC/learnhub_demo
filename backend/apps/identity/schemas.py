"""Pydantic In/Out schemas for the identity API."""

from typing import Literal
from uuid import UUID

from ninja import Field, Schema

# core.staff_perms.PERMISSIONS, spelled out so the generated TypeScript type is a union:
# a typo in a frontend menu rule then fails the type check (test_me_permissions keeps the two in step).
StaffPerm = Literal[
    "programs.build",
    "cohorts.manage",
    "groups.teach",
    "roles.manage",
    "reports.view",
    "seats.approve_swap",
    "courses.manage",
    "people.view",
    "people.manage",
    "people.invite",
    "finance.view",
    "finance.manage",
    "payouts.manage",
    "support.manage",
    "companies.manage",
    "settings.manage",
    "inclusion.view",
]


class MembershipOut(Schema):
    org_id: UUID
    name: str
    slug: str
    role: str
    onboarding_state: str = "active"  # M22: a company still being set up opens /business/start
    logo_url: str = ""
    primary_color: str = ""


class MeOut(Schema):
    id: UUID
    email: str
    full_name: str
    avatar_url: str
    timezone: str
    is_staff: bool
    account_kind: str  # personal | company (M25)
    preferred_currency: str
    phone: str
    country: str  # ISO 3166-1 alpha-2 or ''
    is_instructor: bool
    instructor_status: str  # none | pending | approved | suspended | rejected
    memberships: list[MembershipOut]
    # the staff permission codes this person holds (empty for everyone who isn't staff);
    # the console hides menu items they can't open. The endpoints check again.
    staff_permissions: list[StaffPerm] = []
    # M29: the staff area this person lands in (None: not staff, none chosen, or their roles
    # no longer open it; the app then uses their first area)
    staff_main_area: str | None = None


class MePatchIn(Schema):
    full_name: str | None = Field(None, max_length=200)
    timezone: str | None = Field(None, max_length=64)
    preferred_currency: str | None = Field(None, max_length=3)
    phone: str | None = Field(None, max_length=20)
    country: str | None = Field(None, max_length=2)


class OkOut(Schema):
    ok: bool = True


class TotpQrOut(Schema):
    """The pending 2-step key as a QR code (an SVG data URI), for the setup screen."""

    image: str
