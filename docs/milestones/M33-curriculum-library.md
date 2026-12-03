# M33: Curriculum Library hub

Plan: `docs/features/role-areas-v1/plan.md` §3 (library tools) and §4 M33. Status: built (2026-12-02); tests written, run at the end of the day (R15).
Goal: the curriculum team builds once and reuses: KSB standards outside any one programme, weeks saved as templates
and inserted into other programmes, a question bank to build quizzes from, and the provider's free short courses.

## Screens (`/curriculum/library`, menu group "Library")
- **Overview** (`/curriculum/library`): one card per page with its figure; a card shows only when the caller can open
  that page (R11).
- **KSB standards** (`/curriculum/library/ksbs`): the standards library moved out of the programme page. Search; open a
  standard to see its KSBs grouped by knowledge, skills and behaviours. Builders also fetch a standard by its code,
  upload its file, write their own set and add KSBs. A programme still chooses its standard and maps components on
  its own KSBs tab.
- **Week templates** (`/curriculum/library/weeks`): saved weeks with their components, OTJ and CPD hours, where they
  came from and how often they were used. Rename, describe, archive and restore.
  - In the builder: a week's menu has **Save as week template** (a published programme shows a small save button
    instead); a module's menu has **Insert a week template** (draft only).
- **Question bank** (`/curriculum/library/questions`): questions with tags; filter by words, tag and type; write,
  edit, archive and restore. The same question form as the builder.
  - In the builder's quiz editor: **Add from bank** (tick questions, copied in the order ticked) and a **Save to the
    question bank** button on each question.
- **Free courses** (`/curriculum/library/free-courses`): the provider's own short courses whose price is free (the
  catalogue list, filtered). A course becomes free on its price settings.

## Rules
- Reuse is by **copy, never by link** (plan §3). A bank question becomes a new quiz question; a week template becomes
  a new week with **new lecture keys**, so learner progress is never shared and a published quiz or programme never
  changes underneath learners. Only a draft can receive copies (the usual `version_locked`).
- Only the provider's own courses and programmes give or receive copies (ownership "platform"); an instructor's or a
  company's course is a 404 even for staff who also teach it or run that company. An archived template can't be
  inserted.
- A week template is a snapshot: later changes to the source programme don't change it. Not copied: live-session
  dates, links and Teams details (each cohort has its own; the session starts as a manual link), prerequisites (their keys belong to the source), token prices, and the
  KSB mapping (per programme). Files and videos deleted since the save are left out.
- Bank questions are checked so a quiz built from them can be answered (choices need a right answer, matching needs
  two complete pairs and no half pairs, blanks need an answer). They keep case sensitivity and a question's picture,
  both ways. Up to 12 tags are kept.

## Permissions
- Question bank: `programs.build` or `courses.manage`. Week templates: `programs.build`. KSB standards: read with
  `programs.build` or `cohorts.manage`, write with `programs.build` (existing endpoints). Free courses:
  `courses.manage`.
- Copying into a quiz or programme, or saving from one, also needs the right to edit that course (`studio.editable`).
- The builder shows the Library actions only to staff in Curriculum; instructors never see them, and the console
  endpoints refuse them.

## API (typed, under `/console/…`)
- `GET library/overview`
- `GET library/questions` (q, tag, kind, state, keyset cursor), `GET library/questions/tags`,
  `POST library/questions`, `PUT library/questions/{id}`, `POST library/questions/{id}/archive`,
  `POST library/questions/from-quiz`, `POST library/questions/add-to-quiz`
- `GET library/week-templates` (q, state, keyset cursor), `GET library/week-templates/{id}`,
  `POST library/week-templates`, `PATCH library/week-templates/{id}`, `POST library/week-templates/{id}/archive`,
  `POST library/week-templates/{id}/insert`
- `GET curriculum/catalogue?price=free` (new filter).
- Every change is in the audit log.

## Data
- New tables (add only): `catalog.bank_questions` and `catalog.week_templates` (migrations `catalog 0017`, `0018`:
  staff-only RLS, FORCE). They must be run on Neon with the user's OK.
- The plan named `assess.QuestionBank` + `assess.BankQuestion`; there is no `assess` app, so the bank lives in
  `catalog` beside the quiz models, and one provider-wide bank with tags replaces separate banks.

## Acceptance
- A question written in the bank is found by its tag and copied into a draft quiz; editing it later leaves the quiz
  alone; a published quiz refuses it.
- A week saved as a template is inserted into another module with its quiz questions and assignment settings, and
  new lecture keys.
- A Cohort manager sees KSB standards only; a Tutor gets 403 everywhere in the Library.
- Tests (`apps/catalog/tests/test_library.py`, `core/tests/test_staff_areas.py`) and `tools/harness/e2e_m33.js` are
  written now and run at the end of the day (R15).
