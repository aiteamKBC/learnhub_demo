"""People > Staff (M29, docs/milestones/M29-people-and-staff-invites.md): invite provider
staff by email, change their roles and main area, suspend and reactivate them.

Copies the instructor invite (identity/invites.py): the emailed link is a signed 7-day token
naming a StaffInvite row, so nothing secret is stored; resending gives a fresh 7 days and
revoking stops every link for the row. Accepting needs the signed-in account to own the
invited, verified address; it makes the account staff, ADDS the invite's roles and sets the
main area. Nothing is ever taken from an existing account.

Rules every change follows:
  * nobody gives a role holding a permission they don't hold themselves (superusers exempt);
  * suspending switches is_staff off and keeps the roles, so reactivating restores them;
  * nobody suspends themselves, and no change may leave nobody able to manage roles.
"""

from datetime import timedelta

from django.conf import settings
from django.core import signing
from django.core.mail import send_mail
from django.db import connection, transaction
from django.utils import timezone

from core import html
from core.errors import ServiceError
from core.staff_perms import areas_for, user_permissions
from core.tenancy import tenant_context

from .models import (
    STAFF_AREAS,
    StaffInvite,
    StaffInviteRole,
    StaffProfile,
    StaffRole,
    StaffRoleAssignment,
    User,
)

SALT = "lms.staff-invite"
MAX_AGE = 7 * 24 * 3600  # 7 days, like instructor and company invites
MAX_BATCH = 20  # emails in one "Invite staff"
AREA_KEYS = {k for k, _ in STAFF_AREAS}
MANAGE = "roles.manage"


# ---------------------------------------------------------------- helpers
def clean_email(raw: str) -> str:
    email = (raw or "").strip().lower()
    if "@" not in email or " " in email or len(email) > 320 or email.startswith("@") or email.endswith("@"):
        raise ServiceError("bad_email", f"Enter a valid email address ({raw.strip()[:60] or 'empty'}).")
    return email


def load_roles(role_ids) -> list[StaffRole]:
    ids = list(dict.fromkeys(role_ids))
    if not ids:
        raise ServiceError("no_roles", "Choose at least one role.")
    roles = list(StaffRole.objects.filter(id__in=ids))
    if len(roles) != len(ids):
        raise ServiceError("bad_role", "One of those roles no longer exists.", status=404)
    return roles


def check_can_give(actor, roles) -> None:
    """Nobody gives more than they hold: every permission in `roles` must be one the actor
    holds (a superuser holds them all)."""
    if actor.is_superuser:
        return
    held = user_permissions(actor)
    for role in roles:
        extra = set(role.permissions) - held
        if extra:
            raise ServiceError(
                "beyond_own_access",
                f"You can't give the role “{role.name}”: it has access you don't have yourself.",
                status=403,
            )


def check_can_touch(actor, user) -> None:
    """Nobody edits, suspends or reactivates someone with more access than they have: the
    target's roles must all be ones the actor could give, and only a superuser touches a
    superuser."""
    if actor.is_superuser:
        return
    if user.is_superuser:
        raise ServiceError("forbidden", "Only a superuser can change a superuser account.", status=403)
    check_can_give(actor, list(StaffRole.objects.filter(assignments__user=user)))


def check_area(main_area: str, roles, *, superuser: bool = False) -> str:
    if main_area not in AREA_KEYS:
        raise ServiceError("bad_area", "Choose a main area.")
    perms = {c for r in roles for c in r.permissions}
    if not superuser and main_area not in areas_for(perms):
        raise ServiceError(
            "area_not_opened", "The roles you chose don't open that area. Pick another main area."
        )
    return main_area


def lock_managers() -> None:
    from apps.platform.console.roles import _lock_managers

    _lock_managers()


def ensure_manager_left() -> None:
    from apps.platform.console.roles import _ensure_manager_left

    _ensure_manager_left()


# ---------------------------------------------------------------- tokens
def make_token(invite: StaffInvite) -> str:
    return signing.dumps({"id": str(invite.id), "email": invite.email}, salt=SALT, compress=True)


def read_token(token: str) -> StaffInvite:
    """The invitation a link names, if the link is genuine, in date, and the row is still
    pending. The signed token is the permission to look the row up."""
    try:
        data = signing.loads(token, salt=SALT, max_age=MAX_AGE)
    except signing.SignatureExpired as e:
        raise ServiceError(
            "invite_expired", "This invitation has expired. Ask for a new one.", status=404
        ) from e
    except signing.BadSignature as e:
        raise ServiceError("invite_invalid", "This invitation is not valid.", status=404) from e
    with tenant_context(staff=True):
        invite = (
            StaffInvite.objects.select_related("invited_by")
            .filter(pk=data.get("id"), email=data.get("email"))
            .first()
        )
        if invite is not None:
            invite.role_list = list(invite.roles.order_by("name"))
    if invite is None or invite.revoked_at:
        raise ServiceError("invite_cancelled", "This invitation was withdrawn.", status=404)
    if invite.accepted_at:
        raise ServiceError("invite_used", "This invitation was already accepted.", status=404)
    if invite.expires_at <= timezone.now():  # resending gave a later link; this one is past its row's date
        raise ServiceError("invite_expired", "This invitation has expired. Ask for a new one.", status=404)
    return invite


# ---------------------------------------------------------------- invite, resend, revoke
def _check_invitable(email: str) -> None:
    user = User.objects.filter(email__iexact=email).first()
    if user is None:
        return
    if user.is_staff:
        raise ServiceError("already_staff", f"{email} is already on the staff.")
    profile = StaffProfile.objects.filter(user=user, suspended_at__isnull=False).first()
    if profile:
        raise ServiceError("suspended", f"{email} is suspended. Reactivate them instead.")


@transaction.atomic
def send_invites(
    *, emails: list[str], name: str, job_title: str, role_ids, main_area: str, by
) -> list[StaffInvite]:
    """One pending invitation per email (an existing pending one is refreshed with the new
    roles and area). Emails are sent after the transaction commits."""
    cleaned = list(dict.fromkeys(clean_email(e) for e in emails if e.strip()))
    if not cleaned:
        raise ServiceError("no_emails", "Enter at least one email address.")
    if len(cleaned) > MAX_BATCH:
        raise ServiceError("too_many", f"Invite up to {MAX_BATCH} people at a time.")
    roles = load_roles(role_ids)
    check_can_give(by, roles)
    main_area = check_area(main_area, roles)
    name = html.plain(name, 200).strip() if len(cleaned) == 1 else ""
    job_title = html.plain(job_title, 120).strip()
    for email in cleaned:
        _check_invitable(email)
    now, out = timezone.now(), []
    for email in cleaned:
        # one pending invitation per email: two "Invite staff" at once queue on this lock (it
        # ends with the transaction), and the existing row is locked against a concurrent accept
        with connection.cursor() as c:
            c.execute("SELECT pg_advisory_xact_lock(hashtext(%s))", [f"staff-invite:{email}"])
        invite = (
            StaffInvite.objects.select_for_update()
            .filter(email=email, accepted_at__isnull=True, revoked_at__isnull=True)
            .first()
        )
        if invite:
            invite.name = name or invite.name
            invite.job_title = job_title or invite.job_title
            invite.main_area, invite.invited_by = main_area, by
            invite.sent_at, invite.expires_at = now, now + timedelta(seconds=MAX_AGE)
            invite.send_count += 1
            invite.save()
            StaffInviteRole.objects.filter(invite=invite).delete()
        else:
            invite = StaffInvite.objects.create(
                email=email, name=name, job_title=job_title, main_area=main_area, invited_by=by,
                sent_at=now, expires_at=now + timedelta(seconds=MAX_AGE),
            )  # fmt: skip
        StaffInviteRole.objects.bulk_create([StaffInviteRole(invite=invite, role=r) for r in roles])
        invite.token = _email(invite, by, roles)
        out.append(invite)
    return out


def _locked(invite: StaffInvite) -> StaffInvite:
    """The row again, locked, so a resend or revoke can't interleave with an accept."""
    fresh = StaffInvite.objects.select_for_update().select_related("invited_by").get(pk=invite.pk)
    if fresh.accepted_at:
        raise ServiceError("invite_closed", "This invitation was already accepted.", status=409)
    return fresh


@transaction.atomic
def resend(*, invite: StaffInvite, by) -> StaffInvite:
    invite = _locked(invite)
    if invite.accepted_at or invite.revoked_at:
        raise ServiceError("invite_closed", "This invitation is no longer pending.", status=409)
    roles = list(invite.roles.all())
    check_can_give(by, roles)
    _check_invitable(invite.email)
    now = timezone.now()
    invite.sent_at, invite.expires_at = now, now + timedelta(seconds=MAX_AGE)
    invite.send_count += 1
    invite.save(update_fields=["sent_at", "expires_at", "send_count", "updated_at"])
    invite.token = _email(invite, by, roles)
    return invite


@transaction.atomic
def revoke(*, invite: StaffInvite) -> StaffInvite:
    invite = _locked(invite)
    if not invite.revoked_at:
        invite.revoked_at = timezone.now()
        invite.save(update_fields=["revoked_at", "updated_at"])
    return invite


def _email(invite: StaffInvite, sender, roles) -> str:
    from apps.platform.services import get_setting

    token = make_token(invite)
    platform = get_setting("general.platform_name")
    inviter = sender.full_name or "The team"
    link = f"{settings.FRONTEND_URL}/staff/invite/{token}"
    hello = f"Hello {invite.name}," if invite.name else "Hello,"
    role_names = ", ".join(r.name for r in roles)
    email = invite.email
    transaction.on_commit(lambda: send_mail(
        f"{inviter} invited you to join the {platform} team",
        f"{hello}\n\n{inviter} has invited you to join the staff of {platform} as: {role_names}.\n\n"
        f"Accept the invitation (valid for 7 days):\n{link}\n\n"
        "Sign in or create an account with this email address. If you were not expecting this, ignore this email.",
        None, [email], fail_silently=True,
    ))  # fmt: skip
    return token


# ---------------------------------------------------------------- accept
def preview(token: str) -> dict:
    invite = read_token(token)
    return {
        "email": invite.email,
        "name": invite.name,
        "invited_by": invite.invited_by.full_name if invite.invited_by else "",
        "roles": [r.name for r in invite.role_list],
        "main_area": invite.main_area,
        "expires_at": invite.expires_at,
    }


def _verified(user) -> bool:
    from allauth.account.models import EmailAddress

    from apps.platform.services import get_setting

    if not get_setting("security.require_email_verification"):
        return True  # the provider switched verification off: signing in with the address is enough
    return EmailAddress.objects.filter(user=user, email__iexact=user.email, verified=True).exists()


@transaction.atomic
def accept(*, token: str, user) -> StaffProfile:
    invite = read_token(token)
    if invite.email != user.email.lower():
        raise ServiceError(
            "wrong_account", f"This invitation is for {invite.email}. Sign in with that address.", status=403
        )
    if not _verified(user):
        raise ServiceError(
            "email_not_verified",
            "Confirm your email address first (check your inbox), then accept.",
            status=403,
        )
    with tenant_context(user_id=user.id, staff=True):  # a narrow, validated write for this one account
        invite = StaffInvite.objects.select_for_update().get(pk=invite.pk)
        if invite.accepted_at or invite.revoked_at:  # a second tab or a revoke in between
            raise ServiceError("invite_closed", "This invitation is no longer pending.", status=409)
        if invite.expires_at <= timezone.now():
            raise ServiceError(
                "invite_expired", "This invitation has expired. Ask for a new one.", status=404
            )
        roles = list(invite.roles.all())
        # the sender's access is checked again now: an invitation from someone since suspended,
        # or whose roles were cut, can't hand out more than they now hold
        if invite.invited_by is None or not (invite.invited_by.is_superuser or invite.invited_by.is_staff):
            raise ServiceError(
                "invite_cancelled", "This invitation is no longer valid. Ask for a new one.", status=404
            )
        check_can_give(invite.invited_by, roles)
        profile = StaffProfile.objects.select_for_update().filter(user=user).first()
        if profile and profile.suspended_at:
            raise ServiceError(
                "suspended", "Your staff access is suspended. Contact your manager.", status=403
            )
        now = timezone.now()
        invite.accepted_at, invite.accepted_by = now, user
        invite.save(update_fields=["accepted_at", "accepted_by", "updated_at"])
        for role in roles:
            StaffRoleAssignment.objects.get_or_create(
                user=user, role=role, defaults={"assigned_by": invite.invited_by}
            )
        if profile is None:
            profile = StaffProfile(user=user)
        profile.main_area = invite.main_area
        profile.job_title = invite.job_title or profile.job_title
        profile.save()
        if not user.is_staff:
            User.objects.filter(pk=user.pk).update(is_staff=True)
            user.is_staff = True
        if invite.name and not user.full_name:
            User.objects.filter(pk=user.pk).update(full_name=invite.name)
    return profile


# ---------------------------------------------------------------- edit, suspend, reactivate
def _profile(user) -> StaffProfile:
    profile, _ = StaffProfile.objects.get_or_create(user=user)
    return profile


@transaction.atomic
def update_member(
    *, user: User, by, role_ids=None, main_area: str | None = None, job_title: str | None = None
) -> StaffProfile:
    """Change someone's roles (the full new list), main area or job title. Roles the editor
    couldn't give themselves stay as they are: the editor may only add or remove roles whose
    access they hold."""
    if not (user.is_staff or StaffProfile.objects.filter(user=user, suspended_at__isnull=False).exists()):
        raise ServiceError("not_staff", "This person isn't on the staff.", status=404)
    check_can_touch(by, user)
    profile = _profile(user)
    current = list(StaffRole.objects.filter(assignments__user=user))
    if role_ids is not None:
        lock_managers()
        wanted = load_roles(role_ids)
        wanted_ids, current_ids = {r.id for r in wanted}, {r.id for r in current}
        added = [r for r in wanted if r.id not in current_ids]
        removed = [r for r in current if r.id not in wanted_ids]
        check_can_give(by, added + removed)
        if removed:
            StaffRoleAssignment.objects.filter(user=user, role__in=removed).delete()
        for role in added:
            StaffRoleAssignment.objects.create(user=user, role=role, assigned_by=by)
        ensure_manager_left()
        current = wanted
    if main_area is not None:
        profile.main_area = check_area(main_area, current, superuser=user.is_superuser)
    elif role_ids is not None and profile.main_area and not user.is_superuser:
        perms = {c for r in current for c in r.permissions}
        if profile.main_area not in areas_for(perms):
            profile.main_area = ""  # their roles no longer open it: they land in their first area
    if job_title is not None:
        profile.job_title = html.plain(job_title, 120).strip()
    profile.save()
    return profile


@transaction.atomic
def suspend(*, user: User, by) -> StaffProfile:
    if user.pk == by.pk:
        raise ServiceError("self", "You can't suspend your own account.")
    if not user.is_staff:
        raise ServiceError("not_staff", "This person isn't active staff.", status=409)
    check_can_touch(by, user)
    lock_managers()
    User.objects.filter(pk=user.pk).update(is_staff=False)
    user.is_staff = False
    ensure_manager_left()
    profile = _profile(user)
    profile.suspended_at, profile.suspended_by = timezone.now(), by
    profile.save(update_fields=["suspended_at", "suspended_by", "updated_at"])
    return profile  # is_staff is read on every request: open sessions lose staff access at once


@transaction.atomic
def reactivate(*, user: User, by) -> StaffProfile:
    profile = StaffProfile.objects.filter(user=user, suspended_at__isnull=False).first()
    if profile is None:
        raise ServiceError("not_suspended", "This person isn't suspended.", status=409)
    check_can_touch(by, user)
    User.objects.filter(pk=user.pk).update(is_staff=True)
    user.is_staff = True
    profile.suspended_at, profile.suspended_by = None, None
    profile.save(update_fields=["suspended_at", "suspended_by", "updated_at"])
    return profile
