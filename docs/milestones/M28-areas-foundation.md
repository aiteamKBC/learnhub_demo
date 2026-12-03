# M28: Areas foundation (one place per job)

Plan: `docs/features/role-areas-v1/plan.md` (R1, R4, R6, R8, R11, R15). Status: building (2026-12-02).
Goal: no more shared screens. Every staff job gets its own area with its own sidebar, and Switch to lists only the
areas the person may enter. Pages are **moved, not rebuilt** (hubs and new pages come in M29–M35).

## Decisions for this milestone
- **Entry is derived from the menu.** An area is open to someone when at least one of its menu pages is visible to them
  (leaf `perm`, as today). One rule for the switcher, the landing and the route guard; the server already refuses each
  endpoint by permission (`console/common.staff(request, area)`).
- **Area defaults for artwork** reuse the variant that already belongs to that job: Curriculum `curriculum`, Teaching
  `timetable`, People `orgchart`, Finance `coins`, Support `bubbles`, Admin `circuit`. Pages keep their own `handle.art`.
- **Landing (R6) until M29 stores a main area:** staff land in the first area they can enter, in this order:
  Curriculum, Teaching, People, Finance, Support, Admin console. A `?next=` always wins.
- **Old addresses keep working:** every moved `/console/...` path redirects to its new address (path, query and hash
  kept), so bookmarks, emails and notification links still open the right page.
- **The Instructor studio is for marketplace instructors only (R4).** Staff build the provider's courses and programmes
  in Curriculum: the same course builder opens at `/curriculum/courses/:id/...`, without the money pages.

## Where pages go

| Area (route) | Pages |
|---|---|
| Curriculum (`/curriculum`) | Programmes (+ a programme, cohorts), Courses (catalogue, categories), Course builder for provider courses, Approvals (Quality, R12), Certificates, Workshops, Hours to approve (cohort managers), Seat swaps, Short-course live training |
| Teaching (`/teaching`) | My groups (today's "My teaching"), Hours to approve, Workshops |
| People (`/people`) | Learners, Instructors, Companies, Company reports, Staff roles |
| Finance (`/finance`) | Overview (today's console dashboard), Sales and orders, Subscriptions, Token wallets, Course bundles, Pricing, Promotions, Token pricing, Commissions, Payouts, Reports, Company packages, Refunds and departures |
| Support (`/support-desk`) | Communications (tickets, announcements, emails), Reviews |
| Admin console (`/console`) | Settings, Audit log, Inclusion results, Inclusion questions |

## Work packages
1. **Registry** `frontend/src/lib/areas.ts`: key, label, detail, home, Icon, nav, art; `useStaffAreas()`.
2. **Menus** `frontend/src/features/staff/nav.ts` (one list per area); `features/console/nav.ts` keeps only the admin list.
3. **One shell** `StaffAreaShell` (generalised `ConsoleShell`: no-access page, MFA gate, counts, search) used by all six.
4. **Routes** for the five new areas; redirects from every moved console path; studio guard = instructors only.
5. **Links**: every hard-coded `/console/...` link to a moved page points at its new address; builder base path follows
   the area.
6. **Switch to** lists each staff area the person may enter; **sign-in** lands staff in their first area.
7. **Backend**: a test that each default role reaches exactly its areas' endpoints (`core/tests/test_staff_areas.py`).
8. Docs: `frontend/README.md` (navigation table, artwork), build-status.

## Acceptance
- A Curriculum designer sees Curriculum and My learning in Switch to, never Finance or the studio; money pages say "no
  access" and the money API answers 403.
- A Finance user lands in Finance and sees no Curriculum.
- Every old `/console/...` link opens the same page at its new address.
- A marketplace instructor still has the studio with its money pages.
- `tsc -b` and `vite build` pass; ruff clean. Tests and E2E are written now and **run at the end of the day** (R15).
