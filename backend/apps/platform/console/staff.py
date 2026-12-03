"""People area (M29, docs/milestones/M29-people-and-staff-invites.md): the People home cards
and People > Staff (invite, list, edit roles and main area, suspend, reactivate).

Reads need people.invite or roles.manage; every change needs people.invite and is audited.
The rules (nobody gives more than they hold, never suspend yourself, someone must still
manage roles) live in apps.identity.staff_invites.
"""

from datetime import datetime, timedelta
from typing import Literal
from uuid import UUID

from django.db import transaction
from django.db.models import Count, Exists, OuterRef, Q
from django.shortcuts import get_object_or_404
from django.utils import timezone
from ninja import Field, Schema

from apps.identity import staff_invites as svc
from apps.identity.models import (
    STAFF_AREAS,
    InstructorProfile,
    StaffInvite,
    StaffInviteRole,
    StaffProfile,
    StaffRole,
    StaffRoleAssignment,
    User,
)
from core import cursor as keyset
from core.staff_perms import AREA_HOME, areas_for, has_perm, require_perm, user_permissions

from ..services import audit_request
from .common import ConsoleOkOut, clamp, router, staff, staff_any

INVITE = "people.invite"


def _reader(request) -> None:
    staff_any(request, INVITE, "roles.manage")


def _writer(request) -> None:
    staff(request)
    require_perm(request, INVITE)


# ---------------------------------------------------------------- People home
class ConsolePeopleStaffCardOut(Schema):
    active: int
    suspended: int
    invited: int


class ConsolePeopleRolesCardOut(Schema):
    roles: int
    unassigned_staff: int  # staff accounts holding no role (they can open nothing)


class ConsolePeopleLearnersCardOut(Schema):
    total: int
    new_30d: int
    suspended: int  # = /people/learners?status=suspended


class ConsolePeopleInstructorsCardOut(Schema):
    approved: int
    pending: int


class ConsolePeopleCompaniesCardOut(Schema):
    total: int
    awaiting_payment: int  # = /people/companies?billing=awaiting_payment
    payment_failed: int  # = /people/companies?billing=payment_failed


class ConsolePeopleOverviewOut(Schema):
    """One card per section; a card is null when the caller may not open that section."""

    staff: ConsolePeopleStaffCardOut | None
    roles: ConsolePeopleRolesCardOut | None
    learners: ConsolePeopleLearnersCardOut | None
    instructors: ConsolePeopleInstructorsCardOut | None
    companies: ConsolePeopleCompaniesCardOut | None


def _staff_users():
    """Staff accounts, active or suspended (a suspended one has is_staff off and a profile
    marked suspended)."""
    suspended = StaffProfile.objects.filter(user=OuterRef("pk"), suspended_at__isnull=False)
    return User.objects.filter(Q(is_staff=True) | Exists(suspended))


@router.get("/people/overview", response=ConsolePeopleOverviewOut)
def people_overview(request):
    staff_any(request, "people.view", INVITE, "roles.manage", "companies.manage")
    out: dict = {"staff": None, "roles": None, "learners": None, "instructors": None, "companies": None}
    if has_perm(request, INVITE) or has_perm(request, "roles.manage"):
        now = timezone.now()
        out["staff"] = {
            "active": User.objects.filter(is_staff=True, is_active=True).count(),
            "suspended": StaffProfile.objects.filter(suspended_at__isnull=False).count(),
            "invited": StaffInvite.objects.filter(
                accepted_at__isnull=True, revoked_at__isnull=True, expires_at__gt=now
            ).count(),
        }
    if has_perm(request, "roles.manage"):
        holds = StaffRoleAssignment.objects.filter(user=OuterRef("pk"))
        out["roles"] = {
            "roles": StaffRole.objects.count(),
            "unassigned_staff": User.objects.filter(is_staff=True, is_active=True, is_superuser=False)
            .exclude(Exists(holds))
            .count(),
        }
    if has_perm(request, "people.view"):
        from .people import _students

        since = timezone.now() - timedelta(days=30)
        learners = User.objects.filter(is_staff=False, is_active=True, anonymized_at__isnull=True)
        agg = learners.aggregate(total=Count("id"), new=Count("id", filter=Q(created_at__gte=since)))
        suspended = _students("", "suspended", "").count()  # the learners list's own filter
        out["learners"] = {"total": agg["total"], "new_30d": agg["new"], "suspended": suspended}
        ins = InstructorProfile.objects.aggregate(
            approved=Count("id", filter=Q(status="approved")), pending=Count("id", filter=Q(status="pending"))
        )
        out["instructors"] = {"approved": ins["approved"], "pending": ins["pending"]}
    if has_perm(request, "companies.manage"):
        from apps.org.models import Organization

        from .companies import billing_filter

        orgs = Organization.objects.all()
        out["companies"] = {
            "total": orgs.count(),
            "awaiting_payment": billing_filter(orgs, "awaiting_payment").count(),
            "payment_failed": billing_filter(orgs, "payment_failed").count(),
        }
    return out


# ---------------------------------------------------------------- options (roles you may give, areas)
class ConsoleStaffRoleOptionOut(Schema):
    id: UUID
    name: str
    description: str
    areas: list[str]
    home_areas: list[str]  # of those, the ones that are this role's real job (suggested main area)
    givable: bool  # false: it holds access the caller doesn't have, so they can't give it


class ConsoleStaffAreaOptionOut(Schema):
    key: str
    label: str


class ConsoleStaffOptionsOut(Schema):
    roles: list[ConsoleStaffRoleOptionOut]
    areas: list[ConsoleStaffAreaOptionOut]


@router.get("/people/staff/options", response=ConsoleStaffOptionsOut)
def staff_options(request):
    _reader(request)
    held = user_permissions(request.user)
    every = request.user.is_superuser
    return {
        "roles": [
            {"id": r.id, "name": r.name, "description": r.description, "areas": areas_for(r.permissions),
             "home_areas": [a for a in areas_for(r.permissions) if set(r.permissions) & set(AREA_HOME[a])],
             "givable": every or set(r.permissions) <= held}
            for r in StaffRole.objects.order_by("name")
        ],
        "areas": [{"key": k, "label": label} for k, label in STAFF_AREAS],
    }  # fmt: skip


# ---------------------------------------------------------------- staff list
class ConsoleStaffRoleRefOut(Schema):
    id: UUID
    name: str


class ConsoleStaffMemberOut(Schema):
    id: UUID
    name: str
    email: str
    job_title: str
    roles: list[ConsoleStaffRoleRefOut]
    areas: list[str]  # the areas their roles open
    main_area: str  # '' when not chosen (they land in their first area)
    status: Literal["active", "suspended"]
    is_superuser: bool
    is_you: bool
    last_login: datetime | None
    suspended_at: datetime | None


class ConsoleStaffPageOut(Schema):
    items: list[ConsoleStaffMemberOut]
    next_cursor: str | None


def _members(request, users: list[User]) -> list[dict]:
    ids = [u.id for u in users]
    links: dict = {}
    for a in (
        StaffRoleAssignment.objects.filter(user_id__in=ids).select_related("role").order_by("role__name")
    ):
        links.setdefault(a.user_id, []).append(a.role)
    profiles = {p.user_id: p for p in StaffProfile.objects.filter(user_id__in=ids)}
    out = []
    for u in users:
        roles, p = links.get(u.id, []), profiles.get(u.id)
        perms = {c for r in roles for c in r.permissions}
        suspended = bool(p and p.suspended_at)
        out.append({
            "id": u.id, "name": u.full_name or u.email, "email": u.email, "job_title": p.job_title if p else "",
            "roles": [{"id": r.id, "name": r.name} for r in roles],
            "areas": areas_for(perms) if not u.is_superuser else [k for k, _ in STAFF_AREAS],
            "main_area": p.main_area if p else "", "status": "suspended" if suspended else "active",
            "is_superuser": u.is_superuser, "is_you": u.pk == request.user.pk, "last_login": u.last_login,
            "suspended_at": p.suspended_at if p else None,
        })  # fmt: skip
    return out


@router.get("/people/staff", response=ConsoleStaffPageOut)
def staff_list(
    request,
    q: str = "",
    status: Literal["", "active", "suspended"] = "",
    role: UUID | None = None,
    no_role: bool = False,
    cursor: str | None = None,
    limit: int = 25,
):
    """Staff accounts, newest first, by keyset on id. `no_role` keeps active, non-super staff
    holding no role: the same people the People home counts as "with no role"."""
    _reader(request)
    limit = clamp(limit, 100)
    qs = _staff_users()
    if status == "active":
        qs = qs.filter(is_staff=True)
    elif status == "suspended":
        qs = qs.filter(is_staff=False)
    if q.strip():
        term = q.strip()[:100]
        qs = qs.filter(Q(email__icontains=term) | Q(full_name__icontains=term))
    if role:
        qs = qs.filter(Exists(StaffRoleAssignment.objects.filter(user=OuterRef("pk"), role_id=role)))
    elif no_role:
        qs = qs.filter(is_staff=True, is_active=True, is_superuser=False).exclude(
            Exists(StaffRoleAssignment.objects.filter(user=OuterRef("pk")))
        )
    after = keyset.decode(cursor, 1)
    if after:
        qs = qs.filter(id__lt=after[0])
    rows = list(qs.order_by("-id")[: limit + 1])
    page = rows[:limit]
    return {
        "items": _members(request, page),
        "next_cursor": keyset.encode(page[-1].id) if len(rows) > limit else None,
    }


def _staff_member(user_id: UUID) -> User:
    return get_object_or_404(_staff_users(), pk=user_id)


class ConsoleStaffMemberIn(Schema):
    role_ids: list[UUID] | None = Field(None, max_length=50)
    main_area: str | None = Field(None, max_length=16)
    job_title: str | None = Field(None, max_length=120)


@router.patch("/people/staff/{user_id}", response=ConsoleStaffMemberOut)
def update_staff(request, user_id: UUID, body: ConsoleStaffMemberIn):
    _writer(request)
    user = _staff_member(user_id)
    with transaction.atomic():
        svc.update_member(
            user=user,
            by=request.user,
            role_ids=body.role_ids,
            main_area=body.main_area,
            job_title=body.job_title,
        )
        audit_request(request, "staff.update", "user", user.id, body.model_dump(exclude_none=True) | {
            "role_ids": [str(r) for r in body.role_ids] if body.role_ids is not None else None})  # fmt: skip
    return _members(request, [User.objects.get(pk=user.pk)])[0]


@router.post("/people/staff/{user_id}/suspend", response=ConsoleStaffMemberOut)
def suspend_staff(request, user_id: UUID):
    _writer(request)
    user = _staff_member(user_id)
    with transaction.atomic():
        svc.suspend(user=user, by=request.user)
        audit_request(request, "staff.suspend", "user", user.id, {"email": user.email})
    return _members(request, [User.objects.get(pk=user.pk)])[0]


@router.post("/people/staff/{user_id}/reactivate", response=ConsoleStaffMemberOut)
def reactivate_staff(request, user_id: UUID):
    _writer(request)
    user = _staff_member(user_id)
    with transaction.atomic():
        svc.reactivate(user=user, by=request.user)
        audit_request(request, "staff.reactivate", "user", user.id, {"email": user.email})
    return _members(request, [User.objects.get(pk=user.pk)])[0]


# ---------------------------------------------------------------- invitations
class ConsoleStaffInviteIn(Schema):
    emails: list[str] = Field(..., min_length=1, max_length=svc.MAX_BATCH)
    name: str = Field("", max_length=200)  # used only when inviting one person
    job_title: str = Field("", max_length=120)
    role_ids: list[UUID] = Field(..., min_length=1, max_length=50)
    main_area: str = Field(..., max_length=16)


class ConsoleStaffInviteOut(Schema):
    id: UUID
    email: str
    name: str
    job_title: str
    roles: list[ConsoleStaffRoleRefOut]
    main_area: str
    invited_by: str
    sent_at: datetime
    expires_at: datetime
    send_count: int
    expired: bool


class ConsoleStaffInvitesSentOut(Schema):
    invites: list[ConsoleStaffInviteOut]
    expires_days: int


def _invites_out(invites: list[StaffInvite]) -> list[dict]:
    roles: dict = {}
    links = StaffInviteRole.objects.filter(invite_id__in=[i.id for i in invites]).select_related("role")
    for link in links.order_by("role__name"):
        roles.setdefault(link.invite_id, []).append({"id": link.role_id, "name": link.role.name})
    now = timezone.now()
    return [{"id": i.id, "email": i.email, "name": i.name, "job_title": i.job_title, "roles": roles.get(i.id, []),
             "main_area": i.main_area, "invited_by": i.invited_by.full_name if i.invited_by else "",
             "sent_at": i.sent_at, "expires_at": i.expires_at, "send_count": i.send_count,
             "expired": i.expires_at <= now} for i in invites]  # fmt: skip


def _pending(invite_id: UUID) -> StaffInvite:
    return get_object_or_404(StaffInvite.objects.select_related("invited_by"), pk=invite_id,
                             accepted_at__isnull=True, revoked_at__isnull=True)  # fmt: skip


@router.get("/people/staff/invites", response=list[ConsoleStaffInviteOut])
def staff_invites(request):
    """Invitations not yet accepted or revoked, newest first (expired ones too, to resend)."""
    _reader(request)
    rows = list(
        StaffInvite.objects.filter(accepted_at__isnull=True, revoked_at__isnull=True)
        .select_related("invited_by")
        .order_by("-sent_at")[:100]
    )
    return _invites_out(rows)


@router.post("/people/staff/invites", response=ConsoleStaffInvitesSentOut)
def invite_staff(request, body: ConsoleStaffInviteIn):
    _writer(request)
    with transaction.atomic():
        sent = svc.send_invites(emails=body.emails, name=body.name, job_title=body.job_title,
                                role_ids=body.role_ids, main_area=body.main_area, by=request.user)  # fmt: skip
        for invite in sent:
            audit_request(request, "staff.invite", "staff_invite", invite.id, {
                "email": invite.email, "main_area": invite.main_area,
                "role_ids": [str(r) for r in body.role_ids]})  # fmt: skip
    return {"invites": _invites_out(sent), "expires_days": svc.MAX_AGE // 86400}


@router.post("/people/staff/invites/{invite_id}/resend", response=ConsoleStaffInviteOut)
def resend_staff_invite(request, invite_id: UUID):
    _writer(request)
    with transaction.atomic():
        invite = svc.resend(invite=_pending(invite_id), by=request.user)
        audit_request(request, "staff.invite_resend", "staff_invite", invite.id, {"email": invite.email})
    return _invites_out([invite])[0]


@router.post("/people/staff/invites/{invite_id}/cancel", response=ConsoleOkOut)
def cancel_staff_invite(request, invite_id: UUID):
    _writer(request)
    with transaction.atomic():
        invite = svc.revoke(invite=_pending(invite_id))
        audit_request(request, "staff.invite_cancel", "staff_invite", invite.id, {"email": invite.email})
    return {"ok": True}
