# M32: Teaching area (tutors)

Plan: `docs/features/role-areas-v1/plan.md` §4 M32 (R7, R11). Status: built (2026-12-02); tests written, run at the end of the day.
Goal: a tutor opens Teaching and finds everything about their own groups: what's on today, their learners, the
timetable, registers, recordings, marking, hours and messages. A tutor sees only their own groups, and the server
checks it.

## Screens (`/teaching`)
- **Today** (`/teaching`, replaces "My groups" as the landing page):
  - today's sessions, with join link and register;
  - registers to take: sessions of the last 30 days with nobody marked;
  - figures: groups, learners, work to mark, hours to approve;
  - the next 7 days.
- **My groups** (`/teaching/groups`): cards as today. A card opens **the group** (`/teaching/groups/:id`):
  - **Learners**: progress, attendance (sessions attended of those held), OTJ status (RAG, counted and waiting
    hours);
  - **Sessions**: the existing session list (links, attendance, recordings);
  - **Message the group**: title and text, sent as a notification (and email) to every learner holding a place.
- **Timetable** (`/teaching/timetable`): month and week calendar of my groups' sessions and the workshops of their
  cohorts (the Delivery calendar, scoped to me).
- **Registers** (`/teaching/registers`): my groups' past sessions, "To take" (nobody marked) and "Done". Opens the
  existing attendance form; Teams attendance is pre-filled where it synced.
- **Recordings** (`/teaching/recordings`): my groups' past sessions with their recording state; upload or replace.
- **Marking** (`/teaching/marking`): assignment hand-ins and essay answers from learners in my groups, oldest
  first, the same marking screen as the Instructor studio.
- **Hours to approve** and **Workshops** stay as they are.

## Permissions
- Every endpoint needs `groups.teach` and is scoped to groups whose tutor is the caller (`Group.tutor`). A group,
  session, submission or attempt outside that scope is a 404 (never confirms it exists).
- Cohort managers keep their own tools in Curriculum; Teaching shows only the groups they tutor themselves.

## API (typed, under `/console/teaching/…`)
- `GET today`, `GET groups/{id}`, `GET groups/{id}/learners`, `POST groups/{id}/message`, `GET calendar`,
  `GET registers`, `GET recordings`, `GET marking`, `POST marking/submissions/{id}/grade`,
  `POST marking/attempts/{id}/grade`, `GET marking/files/{id}`.
- The session list, attendance and recording upload keep their existing endpoints (they already allow a group's
  tutor).

## Data
- One insert-only data migration: the `group_message` notification wording (`engagement 0015`). It must be run on
  Neon with the user's OK. No new tables.

## Acceptance
- A tutor sees their groups, learners, registers, recordings and marking, and gets 404 for another tutor's group,
  session, hand-in or attempt.
- Marking a hand-in from Teaching tells the learner, as in the studio.
- A group message reaches every learner holding a place in that group, and nobody else.
- Tests and the E2E script are written now and run at the end of the day (R15).
