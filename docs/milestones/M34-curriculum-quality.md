# M34: Curriculum Quality hub

Plan: `docs/features/role-areas-v1/plan.md` §3 (quality tools) and §4 M34. Status: built (2026-12-02); tests written, run at the end of the day (R15).
Goal: the curriculum team can see whether what it teaches is complete and working, and record its own quality
checks with actions and sign-off.

## Screens (`/curriculum/quality`, menu group "Quality")
- **Overview** (`/curriculum/quality`): one card per page with its figures (checks in progress and to sign off,
  open and overdue actions; programmes with KSB gaps; unpublished changes; approvals waiting; cohorts running). A
  card shows only when the caller can open that page (R11).
- **Quality checks** (`/curriculum/quality/checks`): checks, newest first, with tabs Open · To sign off · Signed off ·
  All. **Start a check**: choose a form, a programme and (when the form needs one) a module or a group.
- **A check** (`/curriculum/quality/checks/:id`): each item judged Met, Not met or Not applicable, with a note; a
  summary; Save; Complete check. Actions (what, who, by when; tick to close). Sign off with an optional note.
- **Check forms** (`/curriculum/quality/forms`): the provider's own checklists (name, what it's for, what it runs on,
  ordered items with guidance). In use · Archived.
- **KSB coverage** (`/curriculum/quality/ksb-coverage`): per programme with a standard, how many of its KSBs have a
  component mapped, and the KSBs with none.
- **Published content** (`/curriculum/quality/content`): the provider's programmes and short courses with their
  published version, unpublished changes or a version in review; the version history of each.
- **Curriculum reports** (`/curriculum/quality/reports`): per cohort, learners, average progress, completion, OTJ on
  track / behind / at risk, and attendance. Filter by programme and cohort state.
- **Course approvals** stays where M28 put it (R12), as a card here.

## Rules
- A check **copies its form** when it starts. Editing or archiving a form never changes a check already made; an
  archived form can't start a new check.
- A check moves In progress → Completed → Signed off. Completing needs every item judged, and an action for anything
  not met. Saving answers on a completed check returns it to In progress. A signed-off check can't change; its
  actions can still be closed and reopened.
- Targets: a form runs on a programme, a module of that programme or a group of one of its cohorts. The target's name
  is kept on the check, so a later rename or deletion doesn't lose it.
- Reports compute OTJ from each cohort's own weeks (no per-learner schedule rebuild).
- Provider-only tables (no `org_id`), FORCE RLS with staff-only policies, in a new `quality` schema.

## Permissions
- Read Quality, run checks and add actions: `programs.build` or `cohorts.manage`.
- Write forms and sign off: `programs.build`.
- Curriculum reports: `reports.view`.
- Published content follows the catalogue's scope. Whether Quality needs its own permission, and whether the person
  who signs off must differ from the one who ran the check, is client question 56.

## Acceptance
- A Curriculum designer writes a form, starts a check on a programme, judges the items, adds an action, completes and
  signs off; the signed-off check is read only and its action still closes.
- KSB coverage, Published content (with history) and Curriculum reports open with real data.
- A Cohort manager runs checks and reads forms but can't write forms, sign off or see Course approvals.
- Light, dark and phone, no sideways scroll; loading, empty and error states.
- `tools/harness/e2e_m34.js`.
