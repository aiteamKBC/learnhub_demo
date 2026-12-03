"""The organisation setup wizard (M24, decisions W1 to W14 in docs/milestones/M24-*.md).

    details        the company step: billing details for receipts (W11), size and sector, the
                   owner's email domain (W12), and branding (W10)
    invite_team    "Invite your team": many people at once, each with an optional seat. The rows
                   are checked first (all or nothing); a seat is HELD for an invited person until
                   the invite is accepted, revoked or expires (W6)
    claim_holds    accepting an invite gives the held seats (called from apps.org.services)
    top_up         out of seats: add seats to an item already bought, no minimum, today's price (W4, W14)
    leaver         a removed member's unstarted seats go back to the pool (W8)
    checklist      the "Ready" step and the dashboard card

Membership itself is free (W5): only a seat on a program or module costs money.
"""

from __future__ import annotations

import logging
import re

from django.db import transaction
from django.utils import timezone

from apps.org.joins import email_domain  # noqa: F401 - signup reads it from here
from apps.org.models import Invite, Organization, OrgBranding, OrgMember
from apps.platform.services import audit_request
from core.errors import ServiceError
from core.html import plain
from core.permissions import Scope

from . import program_seats as seats
from .models import ProgramSeatAllocation as Allocation
from .models import ProgramSeatEvent as Event
from .models import ProgramSeatHold as Hold
from .models import ProgramSeatLine as Line
from .models import SeatPurchase

log = logging.getLogger(__name__)

SIZE_BANDS = ("1-10", "11-50", "51-200", "201-1000", "1000+")
ADDRESS_KEYS = ("line1", "line2", "city", "state", "postal_code", "country")
MAX_ROWS = 200
_HEX = re.compile(r"^#[0-9a-fA-F]{6}$")


# ================================================================ company details (W10, W11, W12)
def clean_details(data: dict) -> dict:
    """Plain text, trimmed to the column sizes. Unknown size bands and bad countries are refused."""
    out = {}
    if "legal_name" in data:
        out["legal_name"] = plain(data.get("legal_name") or "", 200).strip()
    if "vat_number" in data:
        out["vat_number"] = re.sub(r"\s+", "", plain(data.get("vat_number") or "", 40)).upper()[:32]
    if "sector" in data:
        out["sector"] = plain(data.get("sector") or "", 80).strip()
    if "size_band" in data:
        band = data.get("size_band") or ""
        if band and band not in SIZE_BANDS:
            raise ServiceError("bad_size", "Choose a company size from the list.")
        out["size_band"] = band
    if "billing_address" in data:
        raw = data.get("billing_address") or {}
        addr = {k: plain(str(raw.get(k) or ""), 120).strip() for k in ADDRESS_KEYS}
        addr["country"] = addr["country"].upper()
        if addr["country"] and not re.fullmatch(r"[A-Z]{2}", addr["country"]):
            raise ServiceError("bad_country", "Choose the country of your billing address.")
        out["billing_address"] = {k: v for k, v in addr.items() if v}
    return out


def clean_branding(logo_url: str | None, color: str | None) -> dict:
    out = {}
    logo = (logo_url or "").strip()
    if logo:
        if not logo.startswith("https://") or len(logo) > 500:
            raise ServiceError("bad_logo", "The logo must be an https:// web address.")
        out["logo_url"] = logo
    if color:
        if not _HEX.match(color):
            raise ServiceError("bad_color", "Use a colour like #6D28D9.")
        out["primary_color"] = color
    return out


def save_branding(org_id, branding: dict) -> None:
    if branding:
        OrgBranding.objects.update_or_create(org_id=org_id, defaults=branding)


@transaction.atomic
def update_profile(*, request, scope: Scope, data: dict) -> Organization:
    """Owner or admin: billing details, size, sector and whether people on the company's domain
    may ask to join. The domain itself comes from the owner's email and isn't typed in (W12)."""
    scope.require_admin()
    fields = clean_details(data)
    if "domain_join" in data and data["domain_join"] is not None:
        fields["domain_join"] = bool(data["domain_join"])
    if fields:
        Organization.objects.filter(pk=scope.org_id).update(**fields, updated_at=timezone.now())
        # the company's one Stripe customer gets the new details at the next checkout
        # (program_seats.billing_customer); the id itself is shared with the Team plan and quotes
        audit_request(request, "company.profile", "organization", scope.org_id, {"fields": sorted(fields)})
    return Organization.objects.get(pk=scope.org_id)


# ================================================================ invite your team (W6)
def _valid_email(raw: str) -> str:
    from email_validator import EmailNotValidError, validate_email

    try:
        return validate_email((raw or "").strip(), check_deliverability=False).normalized.lower()
    except EmailNotValidError:
        return ""


@transaction.atomic
def invite_team(*, request, scope: Scope, rows: list[dict]) -> list[dict]:
    """Invite many people at once, each with an optional seat (a paid line). Every row is checked
    before anything is written, so a mistake never leaves half the team invited. Someone already
    in the company with a seat chosen gets the seat straight away instead of an invite."""
    from apps.org import services as org_services
    from apps.org.tasks import send_invite_task

    scope.require_admin()
    if not 1 <= len(rows) <= MAX_ROWS:
        raise ServiceError("bad_rows", f"Invite between 1 and {MAX_ROWS} people at a time.")
    clean, seen = [], set()
    for i, row in enumerate(rows, start=1):
        email = _valid_email(row.get("email") or "")
        if not email:
            raise ServiceError("bad_email", f"Row {i}: “{(row.get('email') or '')[:80]}” isn't an email address.",
                               details={"row": i})  # fmt: skip
        if email in seen:
            raise ServiceError(
                "duplicate_email", f"Row {i}: {email} is in the list twice.", details={"row": i}
            )
        seen.add(email)
        clean.append((email, str(row["line_id"]) if row.get("line_id") else None))
    # lock each line once, always in the same order, so two admins inviting at once can't deadlock
    lines = {
        key: seats._paid_line(scope.org_id, key, lock=True) for key in sorted({k for _, k in clean if k})
    }  # fmt: skip
    clean = [(email, lines[key] if key else None) for email, key in clean]
    # someone invited again keeps the seat already held for them (org_services.invite moves the
    # hold to the new invite), so that seat isn't counted or held twice
    kept = {
        (h["email"], h["line_id"])
        for h in seats._open_holds([ln.id for ln in lines.values()])
        .filter(email__in=list(seen)).values("email", "line_id")
    }  # fmt: skip
    need = {}
    for email, line in clean:
        if line is not None and (email, line.id) not in kept:
            need[str(line.id)] = need.get(str(line.id), 0) + 1
    lines = {str(ln.id): ln for ln in lines.values()}
    used = seats.used_seats([ln.id for ln in lines.values()])
    for line_id, n in need.items():
        line = lines[line_id]
        left = line.seats - used.get(line.id, 0)
        if n > left:
            raise ServiceError(
                "no_seats_left", f"{line.offer.program.title}: {max(left, 0)} seats left, and you chose it for {n} people.",
                details={"line_id": str(line.id), "left": max(left, 0), "wanted": n},
            )  # fmt: skip
    members = {
        m.user.email.lower(): m
        for m in OrgMember.objects.filter(org_id=scope.org_id, removed_at__isnull=True, user__email__in=list(seen))
        .select_related("user")
    }  # fmt: skip
    org_name = Organization.objects.filter(pk=scope.org_id).values_list("name", flat=True).first()
    inviter = request.user.full_name or request.user.email
    results = []
    for email, line in clean:
        member = members.get(email)
        if member is not None:
            if line is None:
                results.append({"email": email, "result": "already_member"})
                continue
            seats._give(line=line, member=member, actor=request.user)
            results.append({"email": email, "result": "seat_given"})
            continue
        inv, token = org_services.invite(org_id=scope.org_id, email=email, role=OrgMember.Role.LEARNER,
                                         invited_by=request.user, by_role=scope.role.value)  # fmt: skip
        if line is not None and (email, line.id) not in kept:
            Hold.objects.create(
                org_id=scope.org_id, line=line, invite=inv, email=email, created_by=request.user
            )
            seats._event(scope.org_id, Event.Action.HELD, actor=request.user, line=line, note=email)
        transaction.on_commit(lambda e=inv.email, t=token: send_invite_task.delay(e, org_name, inviter, t))
        results.append({"email": email, "result": "invited"})
    audit_request(request, "company.invite_team", "organization", scope.org_id,
                  {"invited": sum(r["result"] == "invited" for r in results), "seats": sum(need.values())})  # fmt: skip
    return results


def carry_holds(old_invite_ids, invite: Invite) -> None:
    """A pending invite was replaced by a new one for the same person
    (apps.org.services.invite): the seats held for them move to the new invite."""
    Hold.objects.filter(
        invite_id__in=list(old_invite_ids), claimed_at__isnull=True, released_at__isnull=True
    ).update(invite=invite, updated_at=timezone.now())


def claim_holds(invite: Invite, member: OrgMember) -> None:
    """The invite was accepted (apps.org.services.accept_invite, staff context): each held seat
    becomes a real one. A seat that can't be given (they already have it) goes back to the pool;
    accepting the invite never fails because of a seat."""
    holds = list(
        Hold.objects.select_related("line__offer__program", "line__cohort", "created_by")
        .filter(invite=invite, claimed_at__isnull=True, released_at__isnull=True)
    )  # fmt: skip
    for hold in holds:
        now = timezone.now()
        try:
            with transaction.atomic():
                alloc = seats._give(line=hold.line, member=member, actor=hold.created_by)
                Hold.objects.filter(pk=hold.pk).update(claimed_at=now, allocation=alloc, updated_at=now)
        except ServiceError as exc:
            log.info("seat hold %s not given: %s", hold.id, exc.code)
            Hold.objects.filter(pk=hold.pk).update(released_at=now, updated_at=now)


# ================================================================ out of seats: top up (W4, W14)
# where Stripe sends the buyer back to (M26: /business/start is now only for making a company)
TOP_UP_BACK = {"seats": "/business/program-seats", "setup": "/business/marketplace"}


@transaction.atomic
def top_up(*, request, scope: Scope, line_id, seats_wanted: int, back: str = "seats") -> dict:
    """More seats for an item the company already bought: an order of one line, at today's price,
    with no minimum (W2). Card payment, like every order. It refuses while another order is being
    built, so a top-up never replaces that order."""
    scope.require_admin()
    org = Organization.objects.get(pk=scope.org_id)
    line = seats._paid_line(scope.org_id, line_id, lock=False)
    if not 1 <= seats_wanted <= seats.MAX_SEATS:
        raise ServiceError("bad_seats", f"Add between 1 and {seats.MAX_SEATS} seats.")
    open_order = seats.open_order(org.id)
    if open_order is not None and Line.objects.filter(order=open_order).exists():
        raise ServiceError("order_open", "You have an order in progress. Pay for it or clear it first.")
    seats.save_draft(org=org, user=request.user,
                     lines=[{"offer_id": line.offer_id, "cohort_id": line.cohort_id, "seats": seats_wanted}])  # fmt: skip
    org.refresh_from_db()
    # from the wizard, Stripe brings the admin back to "Invite your team" (their list is kept there)
    out = seats.checkout(org=org, user=request.user, back=TOP_UP_BACK.get(back, TOP_UP_BACK["seats"]))
    audit_request(request, "program_seats.top_up", "program_seat_line", line.id, {"seats": seats_wanted})
    return out


# ================================================================ leavers (W8)
def leaver(member: OrgMember, by) -> int:
    """A removed member's seats: each one they haven't started goes back to the pool; a started
    seat stays used up. Their open holds lapse with their invites. Returns the seats freed."""
    freed = 0
    held = list(
        Allocation.objects.select_related("enrollment", "line").filter(
            member=member, status=Allocation.Status.ACTIVE
        )
    )
    for alloc in held:
        e = alloc.enrollment
        if e.last_accessed_at is not None or e.progress_pct > 0:
            continue
        if seats.Swap.objects.filter(allocation=alloc, status__in=seats.OPEN_SWAP).exists():
            continue
        now = timezone.now()
        Allocation.objects.filter(pk=alloc.pk).update(
            status=Allocation.Status.RELEASED, released_at=now, released_by=by, updated_at=now
        )  # fmt: skip
        seats._resync(e)
        seats._event(member.org_id, Event.Action.RELEASED, actor=by, line=alloc.line, allocation=alloc,
                     previous=alloc.user, note="Left the company before starting")  # fmt: skip
        freed += 1
    return freed


# ================================================================ the setup checklist
def checklist(org_id) -> dict:
    """What a new company still has to do. Each item is a fact read from the data, never a flag."""
    from apps.compliance.models import Requirement
    from apps.org.models import OrgUnit

    org = Organization.objects.get(pk=org_id)
    people = OrgMember.objects.filter(org_id=org_id, removed_at__isnull=True).count()
    invited = Invite.objects.filter(org_id=org_id, accepted_at__isnull=True, revoked_at__isnull=True,
                                    expires_at__gt=timezone.now()).exists()  # fmt: skip
    seats_given = Allocation.objects.filter(org_id=org_id).exists()
    # a company that never bought program or module seats (compliance only, Team plan) has none to give
    bought = Line.objects.filter(
        org_id=org_id, order__status=seats.Order.Status.PAID, refunded_at__isnull=True
    ).exists()
    # M26: the first order is bought from the Marketplace once the workspace is open
    bought_any = (
        bought or SeatPurchase.objects.filter(org_id=org_id, status=SeatPurchase.Status.PAID).exists()
    )
    branded = OrgBranding.objects.filter(org_id=org_id).exclude(logo_url="", primary_color="").exists()
    units = OrgUnit.objects.filter(org_id=org_id, archived_at__isnull=True, depth__gt=0).exists()
    training = Requirement.objects.filter(org_id=org_id).exists()
    items = [
        {"key": "buy", "done": bought_any, "url": "/business/marketplace"},
        {"key": "invite", "done": people > 1 or invited, "url": "/business/invites"},
        *([{"key": "seats", "done": seats_given, "url": "/business/program-seats"}] if bought else []),
        {"key": "branding", "done": branded, "url": "/business/settings"},
        {"key": "units", "done": units, "url": "/business/units"},
        {"key": "training", "done": training, "url": "/business/requirements"},
    ]
    return {"org_name": org.name, "items": items, "done": all(i["done"] for i in items)}
