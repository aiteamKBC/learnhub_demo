# M29: People area and staff invites

Plan: `docs/features/role-areas-v1/plan.md` (R2, R3, R6, R9, R13, R14). Status: built (2026-12-02); tests written, run at the end of the day.
Goal: a People manager can add staff without help. Invite by email with roles and a main area. See every staff member
with their status. Change roles, suspend and reactivate. Everyone lands in their own main area.

## Decisions for this milestone
- **Invites copy the instructor invite** (`identity/invites.py`).
  - The email carries a signed 7-day link naming a stored row; nothing secret is stored.
  - The row can be resent (a fresh 7 days) or revoked (every link stops working).
  - Accepting needs the signed-in account to own the invited, **verified** address.
  - The person signs in, or creates an account, with that email. The accept page sends a signed-out visitor to sign in
    and back.
- **Accepting** makes the account staff, gives the invite's roles (added to any they already hold) and sets their main
  area. Nothing is ever removed from an existing account.
- **Suspending** switches `is_staff` off and keeps their roles, so reactivating restores the same access. The person
  keeps their learner account.
  - Nobody can suspend themselves.
  - Suspending can't remove the last person who manages roles (the existing `last_manager` rule).
- **No one gives more than they hold.** A person who invites or edits roles can only give roles whose permissions they
  hold themselves. Superusers are exempt.
- **Main area (R6)** is one of the areas the person's roles open. Sign-in lands there; if their roles no longer open
  it, they land in their first area. The server works out the areas from the same codes as
  `frontend/src/lib/area-entry.ts` (`core.staff_perms.AREA_ENTRY`).
- **New permissions:**
  - `people.invite`: invite staff, change their roles and main area, suspend them.
  - `inclusion.view` (R13): replaces `roles.manage` on the inclusion pages. Every role holding `roles.manage` gains it,
    so nobody loses access.
- **Roles (R9, R14):**
  - The built-in **Admin** role is renamed **Super admin** (one row; the user approved it on 2026-12-02).
  - New built-in **People manager**: people.view, people.manage, people.invite, roles.manage, companies.manage.
  - Every role with `roles.manage` gains `people.invite` and `inclusion.view`. Nothing is removed.

## Screens
- **People home** (`/people`): cards for Staff, Roles and permissions, Learners, Instructors, and Companies and
  employers. Each card shows its counts and "waiting" figures, and only appears to people who may open it.
- **Staff** (`/people/staff`):
  - a list of name, roles, main area, status (active, invited, suspended) and last sign-in, with search and filters;
  - **Invite staff** (several emails at once, roles, main area);
  - pending invitations (resend, revoke);
  - a side sheet per person: edit roles, main area and job title; suspend or reactivate.
- **Roles and permissions** (existing page): each role shows the areas it opens.
- **Accept** (`/staff/invite/:token`): who invited you, the roles and the area, then Accept. It lands in the main area.

## Data (all additive)
- `identity.staff_invites`, `identity.staff_invite_roles`: staff only (RLS `staff_only`).
- `identity.staff_profiles` (user, main area, job title, suspended at and by): the user reads their own row; only staff
  write (`personal_readonly`).
- Data migration (insert and add only, plus the approved rename): People manager, the new codes, Admin → Super admin.

## Acceptance
- An invited person with a new account accepts and lands in their main area with exactly the invited roles.
- Someone without `people.invite` can't invite (403). A People manager can't give Super admin (403).
- A revoked or expired link is refused. Another account can't accept someone else's invite.
- Suspend removes staff access straight away; reactivate restores the same roles.
- Tests and the E2E script are written and run at the end of the day (R15).
