"""Asking to join a company by email domain (M24, W7 and W12).

A company's domain is its owner's work email domain (set at sign-up; public webmail never).
Someone signed in with a VERIFIED email on that domain sees the company and may ask to join; an
owner or admin approves (a learner membership in the top unit, no seat: W5) or declines.

The person asking isn't a member, so RLS hides the company from them. The reads and the one
insert below run in a narrow elevated context, after this module's own checks, the same way
accepting an invite does.
"""

from __future__ import annotations

from datetime import timedelta

from django.db import transaction
from django.utils import timezone

from core.errors import ServiceError
from core.permissions import Scope
from core.tenancy import tenant_context

from .models import JoinRequest, MemberUnit, Organization, OrgMember, OrgUnit

OPEN = (Organization.Status.TRIAL, Organization.Status.ACTIVE)
ASK_AGAIN_DAYS = 7


def email_domain(email: str) -> str:
    """The domain of a work email, or "" for a public webmail domain (a platform setting), which
    must never let strangers ask to join a company."""
    from apps.platform.services import get_setting

    domain = (email or "").rsplit("@", 1)[-1].strip().lower()
    blocked = {d.strip().lower() for d in str(get_setting("companies.webmail_domains") or "").split(",")}
    return "" if not domain or "." not in domain or domain in blocked else domain


def _verified_domain(user) -> str:
    from allauth.account.models import EmailAddress

    if not EmailAddress.objects.filter(user=user, email__iexact=user.email, verified=True).exists():
        return ""
    return email_domain(user.email)


def _joinable(domain: str):
    return Organization.objects.filter(
        email_domain=domain,
        domain_join=True,
        status__in=OPEN,
        onboarding_state=Organization.Onboarding.ACTIVE,
    )


def options(user) -> list[dict]:
    """The companies this person may ask to join: on their email's domain, not already theirs."""
    domain = _verified_domain(user)
    if not domain:
        return []
    with tenant_context(user_id=user.id, staff=True):
        mine = OrgMember.objects.filter(user=user, removed_at__isnull=True).values("org_id")
        orgs = list(_joinable(domain).exclude(pk__in=mine).order_by("name").values("id", "name")[:5])
        pending = set(
            JoinRequest.objects.filter(
                user=user, status=JoinRequest.Status.PENDING, org_id__in=[o["id"] for o in orgs]
            ).values_list("org_id", flat=True)
        )
    return [{"org_id": o["id"], "name": o["name"], "requested": o["id"] in pending} for o in orgs]


def _admins(org_id) -> list:
    return list(
        OrgMember.objects.filter(
            org_id=org_id, removed_at__isnull=True, role__in=(OrgMember.Role.OWNER, OrgMember.Role.ADMIN)
        ).values_list("user_id", flat=True)
    )


@transaction.atomic
def ask(*, user, org_id) -> JoinRequest:
    from apps.engagement.notify import notify

    domain = _verified_domain(user)
    if not domain:
        raise ServiceError("not_eligible", "Confirm your work email address first.", status=403)
    with tenant_context(user_id=user.id, staff=True):
        org = _joinable(domain).filter(pk=org_id).first()
        if org is None:
            raise ServiceError("not_found", "Company not found.", status=404)
        if OrgMember.objects.filter(org=org, user=user, removed_at__isnull=True).exists():
            raise ServiceError("already_member", "You're already in this company.")
        req = JoinRequest.objects.filter(org=org, user=user, status=JoinRequest.Status.PENDING).first()
        if req is not None:
            return req  # asking twice keeps the one request
        # after a "no", asking again within a week returns that answer without telling the admins
        recent = JoinRequest.objects.filter(
            org=org, user=user, status=JoinRequest.Status.DECLINED,
            decided_at__gt=timezone.now() - timedelta(days=ASK_AGAIN_DAYS),
        ).order_by("-decided_at").first()  # fmt: skip
        if recent is not None:
            return recent
        req = JoinRequest.objects.create(org=org, user=user, email=user.email)
        name = user.full_name or user.email
        notify(_admins(org.id), "company_join_request", {"name": name, "email": user.email, "company": org.name},
               url="/business/invites", dedupe=f"join:{req.id}")  # fmt: skip
    return req


def pending(scope: Scope) -> list[JoinRequest]:
    scope.require_admin()
    return list(
        JoinRequest.objects.filter(org_id=scope.org_id, status=JoinRequest.Status.PENDING)
        .select_related("user")
        .order_by("created_at")[:200]
    )


@transaction.atomic
def decide(*, scope: Scope, request_id, approve: bool, by) -> JoinRequest:
    from apps.engagement.notify import notify

    scope.require_admin()
    req = (
        JoinRequest.objects.select_for_update()
        .filter(pk=request_id, org_id=scope.org_id, status=JoinRequest.Status.PENDING)
        .first()
    )
    if req is None:
        raise ServiceError("not_found", "This request has already been dealt with.", status=404)
    org = Organization.objects.get(pk=scope.org_id)
    active = OrgMember.objects.filter(org=org, removed_at__isnull=True)
    if approve and org.seat_limit and active.count() >= org.seat_limit:  # same cap as invites
        raise ServiceError(
            "no_seats", "Your company is at its member limit. Add seats to let more people in."
        )
    now = timezone.now()
    status = JoinRequest.Status.APPROVED if approve else JoinRequest.Status.DECLINED
    JoinRequest.objects.filter(pk=req.pk).update(status=status, decided_by=by, decided_at=now, updated_at=now)
    if (
        approve
        and not OrgMember.objects.filter(org=org, user_id=req.user_id, removed_at__isnull=True).exists()
    ):
        member = OrgMember.objects.create(
            org=org, user_id=req.user_id, role=OrgMember.Role.LEARNER, joined_at=now
        )
        root = OrgUnit.objects.filter(org=org, depth=0).first()
        if root is not None:
            MemberUnit.objects.create(org=org, member=member, unit=root, is_primary=True)
        from .signals import notify_structure_changed

        notify_structure_changed(org.id, [member.id])
    notify([req.user_id], "company_join_decided",
           {"company": org.name, "decision": "approved" if approve else "declined"},
           url="/learn", dedupe=f"join-decided:{req.id}")  # fmt: skip
    req.status = status
    return req
