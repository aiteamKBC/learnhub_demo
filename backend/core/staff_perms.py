"""Provider staff permissions (Programs plan D20).

Roles are data (identity.StaffRole, edited in the console); the permission CODES are
code, because each one is checked by an endpoint. A milestone that adds a guarded action
adds its code here, with a plain-English label for the console checklist.

Rules:
  * superusers hold every permission;
  * anyone else must be staff AND hold the code through one of their roles;
  * the result is computed once per request (request._staff_perms).
"""

from __future__ import annotations

from core.errors import ServiceError

PERMISSIONS: dict[str, str] = {
    "programs.build": "Build programs (modules, weeks and components)",
    "cohorts.manage": "Manage cohorts, groups, closures and learner placement",
    "groups.teach": "Teach groups (can be chosen as a group's tutor)",
    "roles.manage": "Manage staff roles and who holds them",
    "reports.view": "See program reports",
    "seats.approve_swap": "Approve company seat swaps",
    # console areas (user decision 2026-11-28): reading needs the view code, changes the manage code
    "courses.manage": "Manage courses, approvals and certificates",
    "people.view": "See students and instructors",
    "people.manage": "Change, suspend and approve students and instructors",
    "finance.view": "See the dashboard, sales, subscriptions, reports and prices",
    "finance.manage": "Change prices, promotions, commissions, tokens, wallets and packages; refunds",
    "payouts.manage": "See and decide instructor payouts",
    "support.manage": "Answer support tickets and moderate reviews",
    "companies.manage": "Manage companies, company packages, live training and company cases",
    "settings.manage": "Change platform settings and read the audit log",
    # M29: staff invites and inclusion get their own codes
    "people.invite": "Invite staff, change their roles and main area, and suspend them",
    "inclusion.view": "See learners' inclusion answers and edit the questions",
}

# Console areas: (code to read, code to change). `common.staff(request, area)` picks one by
# the request method, so each console module names its area once per endpoint.
AREAS: dict[str, tuple[str, str]] = {
    "courses": ("courses.manage", "courses.manage"),
    "people": ("people.view", "people.manage"),
    "finance": ("finance.view", "finance.manage"),
    "payouts": ("payouts.manage", "payouts.manage"),
    "support": ("support.manage", "support.manage"),
    "companies": ("companies.manage", "companies.manage"),
    "settings": ("settings.manage", "settings.manage"),
}

# The console's defaults (and tests). identity migration 0006 seeds a FROZEN copy of
# this list; the provider may reshape the roles afterwards.
DEFAULT_ROLES: list[tuple[str, str, list[str]]] = [
    ("Super admin", "Everything, including staff roles.", list(PERMISSIONS)),
    ("People manager", "Invites staff and gives roles; learners, instructors and companies.",
     ["people.view", "people.manage", "people.invite", "roles.manage", "companies.manage"]),
    ("Curriculum designer", "Builds programs and courses. No money or people.",
     ["programs.build", "courses.manage", "reports.view"]),
    ("Cohort manager", "Runs cohorts, groups, learner placement and seat swaps.",
     ["cohorts.manage", "seats.approve_swap", "reports.view"]),
    ("Tutor", "Teaches groups.", ["groups.teach"]),
    ("Finance", "Sales, subscriptions, reports, prices and payouts.",
     ["finance.view", "finance.manage", "payouts.manage"]),
    ("Support", "Support tickets, reviews, and students and instructors (view only).",
     ["support.manage", "people.view"]),
    ("Company accounts", "Companies and everything sold to them.", ["companies.manage"]),
]  # fmt: skip


# M28/M29: the staff areas and the codes that open each one. MUST match
# frontend/src/lib/area-entry.ts (an area is open when any page of its menu is).
AREA_ENTRY: dict[str, tuple[str, ...]] = {
    "curriculum": (
        "programs.build",
        "cohorts.manage",
        "courses.manage",
        "seats.approve_swap",
        "companies.manage",
    ),
    "teaching": ("groups.teach",),
    "people": ("people.view", "people.invite", "companies.manage", "roles.manage"),
    "finance": ("finance.view", "payouts.manage", "companies.manage"),
    "support": ("support.manage",),
    "admin": ("settings.manage", "inclusion.view"),
}


# M29: the codes that make an area someone's real job (frontend/src/lib/area-entry.ts `homeFor`).
# Without a chosen main area, staff land in the first area whose codes they hold, so a People
# manager (companies.manage also opens Curriculum's live training) lands in People.
AREA_HOME: dict[str, tuple[str, ...]] = {
    "curriculum": ("programs.build", "courses.manage", "cohorts.manage"),
    "teaching": ("groups.teach",),
    "people": ("people.manage", "people.invite", "roles.manage", "companies.manage"),
    "finance": ("finance.view", "payouts.manage"),
    "support": ("support.manage",),
    "admin": ("settings.manage",),
}


def default_area(perms) -> str | None:
    """The area to suggest or land in when none is chosen: the first that is their real job,
    else the first they can open."""
    held, opened = set(perms), areas_for(perms)
    return next((a for a in opened if held.intersection(AREA_HOME[a])), opened[0] if opened else None)


def areas_for(perms) -> list[str]:
    """The staff areas these permission codes open, in landing order."""
    held = set(perms)
    return [area for area, codes in AREA_ENTRY.items() if held.intersection(codes)]


def user_permissions(user) -> frozenset[str]:
    if not (user and user.is_authenticated and user.is_active):
        return frozenset()
    if user.is_superuser:
        return frozenset(PERMISSIONS)
    if not user.is_staff:
        return frozenset()
    from apps.identity.models import StaffRole

    codes = StaffRole.objects.filter(assignments__user_id=user.id).values_list("permissions", flat=True)
    return frozenset(c for perms in codes for c in perms if c in PERMISSIONS)


def permissions_for(request) -> frozenset[str]:
    cached = getattr(request, "_staff_perms", None)
    if cached is None:
        cached = user_permissions(request.user)
        request._staff_perms = cached
    return cached


def has_perm(request, code: str) -> bool:
    if code not in PERMISSIONS:  # a typo must never silently grant or deny
        raise ValueError(f"Unknown staff permission: {code}")
    return code in permissions_for(request)


def require_perm(request, code: str) -> None:
    if not has_perm(request, code):
        raise ServiceError("forbidden", "You don't have permission to do this.", status=403)
