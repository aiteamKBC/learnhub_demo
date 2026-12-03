# M30: Curriculum Home and Programmes and courses

Plan: `docs/features/role-areas-v1/plan.md` §4 M30 (R4, R5, R11). Status: built (2026-12-02); tests written, run at the end of the day.
Goal: a curriculum person opens Curriculum and sees what needs them today. One list holds everything the provider
teaches (programmes and its own short courses), with create buttons and the builder one click away.

## Decisions for this milestone
- **Home** (`/curriculum`) replaces "first page you can open":
  - **Needs attention**, built only from data that already exists, each line linking to the page that fixes it:
    - groups with no tutor (cohorts not finished);
    - cohorts starting within 28 days, or already running, with no live session planned in any group;
    - programmes and provider courses with unpublished changes (a draft version next to the live one);
    - programmes linked to a KSB standard whose items aren't all mapped to a component;
    - the waiting counts already in the menu: hours to approve, seat swaps, course approvals, live-training requests.
  - **Figures**: programmes, provider short courses, cohorts running, learners on programmes.
  - **Quick links**: new programme, new short course, certificates, plus the Delivery pages the person can open.
  - Every line and figure appears only for people whose permissions open its page (R11). The server leaves the rest
    out.
  - Closures and bank holidays move to Home until the Delivery hub exists (M31).
- **Programmes and courses** (`/curriculum/catalogue`):
  - one list of programmes and the provider's own short courses (ownership `platform`);
  - kind, status (draft, in review, published, archived), "unpublished changes", cohorts running, learners and last
    change;
  - filters for kind and status, search, keyset pages;
  - **New programme** (`programs.build`) and **New short course** (`courses.manage`) open the builder.
  - Programmes are listed for `programs.build` or `cohorts.manage`; courses for `courses.manage`.
- `/curriculum/programs` (the old programme list) redirects to the hub filtered to programmes. A programme's own page
  (`/curriculum/programs/:id`) stays.
- **Marketplace courses** (the existing Courses page: every course, categories, instructor courses) moves to the
  **Quality** group as "Marketplace catalogue". Its address `/curriculum/courses` stays.
- **Builder**: programmes already read Module › Week › Component. The trail for a short course now goes back to
  Programmes and courses. Visible "program" wording in Curriculum becomes "programme" (British English).
- Certificates stay in Curriculum (moved in M28), in the Programmes and courses group.

## API (typed, all under `/console/curriculum/…`)
- `GET /curriculum/home`: figures (null when the person can't open them), attention lines, quick-link flags.
- `GET /curriculum/catalogue`: rows, counts per kind, create flags.

No new tables and no migrations.

## Acceptance
- A Curriculum designer sees programme and course lines on Home, but no cohort or seat lines. A Cohort manager sees
  the cohort lines and no "unpublished changes". A Finance user gets 403 from both endpoints.
- The hub lists programmes and provider courses (never instructor or company courses). Both create buttons land in
  the builder.
- Old `/curriculum/programs` and `/console/programs` links land on the hub.
- Tests and the E2E script are written now and run at the end of the day (R15).
