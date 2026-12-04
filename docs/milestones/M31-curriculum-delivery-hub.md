# M31: Curriculum Delivery hub

Plan: `docs/features/role-areas-v1/plan.md` §4 M31 (R5, R11). Status: built (2026-12-02); tests written, run at the end of the day.
Goal: everything about running cohorts sits in one place: who teaches which group, when sessions happen, who
still needs a group, and the queues that change groups.

## Screens (all under `/curriculum/delivery`)
- **Delivery** (`/curriculum/delivery`): cards with live figures, each opening its page:
  - Cohorts (planned, open, running);
  - Groups (active, needing a tutor, full);
  - Timetables (sessions in the next 7 days, opens the calendar);
  - Holiday calendars and closures (upcoming closures, next bank holiday);
  - Teams meetings (connected or not);
  - Workshops (in the next 30 days);
  - Learner placement (learners with no group);
  - Seat swaps and Short-course live training (waiting).
  A card appears only when the person can open its page (R11).
- **Cohorts** (`…/cohorts`): every cohort across programmes, with programme, dates, status, groups, learners,
  groups without a tutor and whether sessions are planned. Filters for status and programme, search, keyset pages.
  A row opens the cohort page.
- **Groups board** (`…/groups`): every group of the current cohorts (planned, open, running), by cohort start date.
  Tutor, size and capacity, delivery day and time, "needs a tutor" and "full" flags. Filters for flag, cohort and
  tutor, search. **Assign tutor** uses the existing group update.
- **Calendar** (`…/calendar`): month and week views of live sessions and workshops across cohorts, from existing
  data. Filter by cohort or tutor. A session opens its cohort; a workshop opens Workshops.
- **Placement** (`…/placement`):
  - "Not in a group": learners on a programme who hold a place but have no group. Pick some and a group, then
    Place.
  - "Move between groups": pick a group, tick learners, pick the target group, then Move.
  - Both use `learning.placement.place` (capacity checks and company seats included).
- **Closures** (`…/closures`): closures and bank holidays (moved from Curriculum Home).
- Workshops, Hours to approve, Seat swaps and Short-course live training stay where they are, under Delivery.

## Permissions
- **Read** (cohorts, groups board, calendar, closures): `programs.build` or `cohorts.manage`, as on the programme
  pages.
- **Change** (assign tutor, placement): `cohorts.manage`. The placement lists show names and emails, so they need
  `cohorts.manage` too.
- The hub's cards follow the page each one opens.

## API (typed, under `/console/delivery/…`)
- `GET overview`, `GET cohorts`, `GET groups`, `GET calendar?start&end` (at most 42 days), `GET placement`,
  `POST placement` (`enrollment_ids`, `group_id`).

No new tables and no migrations.

## Acceptance
- A Cohort manager sees every card except Short-course live training (the default role decides seat swaps too). They assign
  a tutor from the board, place an unplaced learner, and move one between groups (the capacity rules hold).
- A Curriculum designer can read the cohorts, groups and calendar, but gets 403 when assigning or placing.
- The calendar shows sessions and workshops of every cohort in the range.
- Tests and the E2E script are written now and run at the end of the day (R15).
