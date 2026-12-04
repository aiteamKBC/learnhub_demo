"""Pydantic In/Out schemas for the business (company) API: people, structure, invites."""

from datetime import date, datetime
from uuid import UUID

from ninja import Field, Schema


class OrgOut(Schema):
    id: UUID
    name: str
    slug: str
    status: str
    seat_limit: int | None
    seats_used: int
    retention_months: int
    my_role: str
    logo_url: str = ""
    primary_color: str = ""
    accent_color: str = ""


class BrandingIn(Schema):
    logo_url: str = Field("", max_length=500)
    primary_color: str = Field("", pattern=r"^(#[0-9a-fA-F]{6})?$")
    accent_color: str = Field("", pattern=r"^(#[0-9a-fA-F]{6})?$")


class UnitOut(Schema):
    id: UUID
    parent_id: UUID | None
    kind: str
    name: str
    code: str
    depth: int
    people: int
    managers: list[str]
    manager_ids: list[UUID]  # member ids, same order as managers


class UnitIn(Schema):
    parent_id: UUID
    kind: str
    name: str = Field(..., min_length=1, max_length=160)
    code: str = Field("", max_length=32)


class UnitPatch(Schema):
    name: str | None = Field(None, min_length=1, max_length=160)
    code: str | None = Field(None, max_length=32)
    parent_id: UUID | None = None  # move


class ManagersIn(Schema):
    member_ids: list[UUID] = Field(default_factory=list, max_length=50)


class JobRoleOut(Schema):
    id: UUID
    name: str
    code: str
    people: int


class JobRoleIn(Schema):
    name: str = Field(..., min_length=1, max_length=120)
    code: str = Field("", max_length=32)


class PersonRow(Schema):
    member_id: UUID
    user_id: UUID
    name: str
    email: str
    role: str
    job_title: str
    employee_ref: str
    joined_at: datetime
    units: list[str]
    job_roles: list[str]
    overdue: int
    expiring: int
    compliant: int
    total: int


class PersonPage(Schema):
    items: list[PersonRow]
    next_cursor: str | None


class MemberPatch(Schema):
    role: str | None = None
    job_title: str | None = Field(None, max_length=120)
    employee_ref: str | None = Field(None, max_length=64)
    unit_ids: list[UUID] | None = Field(None, max_length=20)  # replaces; first = primary
    job_role_ids: list[UUID] | None = Field(None, max_length=20)


class InviteIn(Schema):
    email: str = Field(..., max_length=320)
    role: str = "learner"
    unit_id: UUID | None = None
    job_role_id: UUID | None = None


class InviteOut(Schema):
    id: UUID
    email: str
    role: str
    expires_at: datetime
    created_at: datetime


class AssignIn(Schema):
    course_id: UUID
    member_ids: list[UUID] = Field(default_factory=list, max_length=5000)
    unit_ids: list[UUID] = Field(default_factory=list, max_length=100)
    dry_run: bool = False  # count who would receive it, without assigning


class LibraryCourse(Schema):
    id: UUID
    slug: str
    title: str
    subtitle: str
    thumbnail_url: str
    ownership: str
    cpd_hours: float | None
    lecture_count: int
    total_duration_sec: int
    assigned: int
    completed: int
    seats_free: int | None = None  # None: free for this company (its own, or in its plan); else seats left


class AssignSeatsOut(Schema):
    """Recorded courses sold per seat: the company's free seats for this assignment."""

    offering_id: UUID | None = None  # None: no longer on sale, only seats already bought can be used
    course_id: UUID | None = None
    price_minor: int
    currency: str
    free: int
    needed: int
    short: int


class AssignOut(Schema):
    enrolled: int
    already_had_it: int
    seats: AssignSeatsOut | None = None  # None: free from the library (no seats used)


class AssignmentRow(Schema):
    enrollment_id: UUID
    name: str
    email: str
    status: str
    progress_pct: float
    enrolled_at: datetime
    completed_at: datetime | None
    last_accessed_at: datetime | None


class InvitationOut(Schema):
    org_name: str
    role: str


class InviteAcceptOut(Schema):
    org_id: UUID


class AuditOut(Schema):
    id: int
    created_at: datetime
    actor_id: UUID | None
    actor_name: str | None
    action: str
    target_type: str
    target_id: str
    data: dict


class AuditPage(Schema):
    items: list[AuditOut]
    next_cursor: str | None


# ---------------------------------------------------------------- M24: asking to join by email domain
class JoinOptionOut(Schema):
    org_id: UUID
    name: str
    requested: bool


class JoinAskIn(Schema):
    org_id: UUID


class JoinAskOut(Schema):
    id: UUID
    status: str


class JoinRequestOut(Schema):
    id: UUID
    user_id: UUID
    name: str
    email: str
    created_at: datetime


class JoinDecideIn(Schema):
    approve: bool


class OrgNavCountsOut(Schema):
    """Badges in the company workspace menu. Admin-only counts are 0 for managers."""

    people_overdue: int
    swaps_waiting: int
    invites_pending: int = 0
    requests_pending: int = 0
    cancellations_open: int = 0


class OrgUpcomingIntakeOut(Schema):
    """M37: an announced live intake of a programme the company has bought seats on."""

    program_id: UUID
    program_title: str
    program_slug: str  # the programme page: /courses/<slug>
    cohort_id: UUID
    name: str
    start_date: date
    booking_opens_on: date | None
    booking_closes_on: date | None
    booking_open: bool
    places_left: int | None  # None = no limit
    has_groups: bool  # seats are booked once the weekly groups are set (M38 books before)


class OrgUpcomingIntakesOut(Schema):
    items: list[OrgUpcomingIntakeOut]
    can_book: bool  # owners and admins buy seats; managers only see the dates
    has_programmes: bool  # False: the company has no paid programme seats, so the card is hidden
