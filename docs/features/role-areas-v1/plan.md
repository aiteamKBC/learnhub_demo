# Role areas v1: a dedicated place for every job (plan)

Status: **draft, decisions R1–R15 agreed** (2026-12-02). Q3, Q6 and Q7 still open (defaults stated). Nothing built yet.
Why: staff are lost. Screens are shared across jobs. Curriculum staff land in the Instructor studio (earnings and payouts).
The console mixes programmes, money, people and settings. Nobody can add a staff member: the Staff roles page only gives a
role to an account that is already staff, and no screen makes someone staff.
Idea source: the old Kent LMS (`E:\Kent\LMS_v2`): one workspace per staff "access", a main area you land in, and a
Curriculum Studio with Home, Delivery, Library and Quality hubs. We copy the organisation, not its gaps (it has no real
permission checks: `/finance` was open to every staff account).
**This is no longer a demo (user, 2026-12-02).** Everything below is built for real, in milestones.
Product rule (unchanged): sold to many providers. Areas follow **permissions**, never role names or a company.

---

## 1. Decisions (user answers, 2026-12-02)

| # | Topic | Decision |
|---|---|---|
| R1 | Areas | **Split by job.** Switch to lists only the areas you may enter: Marketplace · My learning · Company workspace · Instructor studio · **Curriculum** · **Teaching** · **People** · **Finance** · **Support** · Admin console. |
| R2 | Adding staff | **Invite by email.** Name, email, role(s) and main area. The email leads to setting a password (new person) or accepting (existing account). |
| R3 | People | **Its own area** with a home of cards: Staff · Roles and permissions · Learners · Instructors · Companies and employers. Run by a new **People manager** role. |
| R4 | Provider's own courses | **Built in Curriculum**, with the programmes. The Instructor studio is **only for marketplace instructors**, so staff never see earnings or payouts. |
| R5 | Curriculum layout | **Home + 3 hubs** (as in the old LMS): Programmes and courses · Delivery · Library · Quality. |
| R6 | Landing | Each staff member has a **main area** (set at invite, editable). They land there; Switch to moves between their other areas. |
| R7 | Teaching | **Tutors only.** No coach role in this product. |
| R8 | Console split | **Finance** (all money, finance staff only) · **Support** (tickets, moderation, messages) · **Admin console** shrinks to settings, integrations, audit and inclusion setup. |
| R9 | Default roles | Super admin · People manager · Curriculum designer · Cohort manager · Tutor · Finance · Support. Providers can still edit and add roles. |
| R10 | Not-yet-built tools | Hubs and moves first, then the new tools (week templates, question bank, quality checks). **All of it is in this plan.** |
| R12 | Course approvals | Approving marketplace instructors' courses lives in **Curriculum › Quality** (Q1). |
| R13 | Inclusion | As in the old Kent LMS, where it sat with the Super admin: **Admin console › Inclusion** (results and questions together), behind a new `inclusion.view` permission that Super admin holds by default (Q2). |
| R14 | Super admin | The existing **Admin** role is renamed **Super admin** (one row on Neon, user's OK given 2026-12-02) (Q4). |
| R15 | Testing | Every milestone has its tests, E2E script and phone checks again, but they are **run once at the end of the day**, not while building (Q5). |
| R11 | Hard rule | A page is hidden **and** its API refuses. Every area's endpoints check its permission on the server, with a test per area (the old LMS hid finance only from menus). |

---

## 2. The areas: who enters, what they see

Entry is decided by permissions (`core/staff_perms.py`). A role is only a bundle of permissions.

| Area | Route | Who enters (permission) | Home page | Sidebar (first level) |
|---|---|---|---|---|
| Curriculum | `/curriculum` | `programs.build` or `cohorts.manage` | Needs attention: groups without a tutor, cohorts starting soon with no timetable, unpublished changes, KSB gaps | Home · Programmes and courses · Delivery · Library · Quality |
| Teaching | `/teaching` | `groups.teach` | Today: my next sessions, registers to take, marking, hours to approve | Today · My groups · Timetable · Registers · Recordings · Marking · Hours to approve · Messages |
| People | `/people` | `people.view`, `people.manage` or `roles.manage` | Cards: Staff · Roles and permissions · Learners · Instructors · Companies and employers, each with counts and "waiting" badges | Home · Staff · Roles · Learners · Instructors · Companies |
| Finance | `/finance` | `finance.view` (changes: `finance.manage`, `payouts.manage`) | Revenue, payouts waiting, failed instalments, refunds waiting | Overview · Sales and orders · Refunds · Payouts and commissions · Pricing · Promotions · Subscriptions and tokens · Company billing · Reports |
| Support | `/support-desk` | `support.manage` | Open tickets, reports to moderate, messages waiting | Tickets · Reviews and reports · Messages and announcements · Knowledge base |
| Admin console | `/console` | `settings.manage` (Inclusion: `inclusion.view`) | Platform health: integrations status, audit highlights | Settings · Integrations (Teams, Breathe HR, Stripe, email, video) · Audit log · Inclusion (results and questions) |
| Instructor studio | `/studio` | approved marketplace instructor | (as today) | My courses · Students · Assignments · Q&A · Money |
| Company workspace | `/business` | company owner, admin, manager | (as today) | (as today) |

Where today's console pages go:

| Today | Moves to |
|---|---|
| Programs, Cohorts, Workshops, KSBs, offers, closures | Curriculum (Programmes, Delivery, Library) |
| My teaching, Hours to approve | Teaching |
| Seat swaps (provider approval) | Curriculum › Delivery (they change a group) |
| Courses (platform-owned), Certificates | Curriculum › Programmes and courses |
| Course approvals (marketplace courses) | Curriculum › Quality (R12) |
| Students, Instructors, Companies, Staff roles | People |
| Company packages, Short-course live training | Finance › Company billing (packages) and Curriculum › Delivery (live training) |
| Refunds and departures (company cases) | Finance › Refunds |
| Sales, Subscriptions, Tokens, Bundles, Pricing, Promotions, Commissions, Payouts, Reports | Finance |
| Communications, Reviews | Support |
| Settings, Audit log, Inclusion results and questions | Admin console (R13) |

Old `/console/...` addresses redirect to their new home, so bookmarks and email links keep working.

---

## 3. New and changed data (all additive)

- **`identity.StaffInvite`** (new): email, name, roles (M2M `StaffRole`), `main_area`, token hash, `invited_by`, `expires_at`,
  `accepted_at`, `revoked_at`. Accepting sets `is_staff`, gives the roles and the main area. Works for a new person (sets
  a password) and an existing account (signs in, then accepts). Expired after 7 days (a setting).
- **`identity.StaffProfile`** (new, one per staff user): `main_area`, `job_title`, `status` (active | suspended),
  `suspended_at`, `suspended_by`. Suspending turns the account's staff access off without deleting anything.
- **Permissions** (codes inserted by a data migration; nothing renamed): `people.invite` (invite and suspend staff),
  `support.manage` stays, `finance.refund` (refund decisions) split out of `finance.manage` only if Q3 says so.
- **Default roles** (insert-only data migration): People manager, Cohort manager (exists), Finance, Support. Admin and
  Curriculum designer already exist. "Super admin" is the existing **Admin** role: renaming it changes a row, so it
  was approved by the user (R14): a data migration renames that one row.
- **Permission** `inclusion.view` (R13), inserted and given to Super admin.
- **Library tools (M33):** `catalog.WeekTemplate` (a reusable week of components), `assess.QuestionBank` and
  `assess.BankQuestion` (questions reused across quizzes), linked to existing quiz models by copy, not by reference, so
  a published quiz never changes underneath learners.
- **Quality tools (M34):** `quality.QualityCheck` (a checklist run on a programme, module or group: who, when, result,
  actions) and `quality.CheckTemplate` (the provider's own forms). Company-free tables (provider staff only), so no
  `org_id`; FORCE RLS still on, with staff-only policies.

Migrations only add. Each milestone lists its migrations for the user to run on Neon.

---

## 4. Milestones

Numbers continue after M27. Each one ends working, with targeted tests, the reviewer, phone and dark mode checks, and
an E2E script (it's no longer a demo). Tests are written while building but **run at the end of the day** (R15).

### M28 Areas foundation
- An **area registry** (`frontend/src/lib/areas.ts`): key, label, route, permission rule, sidebar, Backdrop variant.
  Switch to, the landing logic and the route guards all read it.
- New layouts for Curriculum, Teaching, People, Finance and Support, each with its own Backdrop variant (same style).
- **Main area landing** (R6): after sign-in, staff go to their main area. Until M29 sets it, it is derived from
  their permissions (first area in registry order).
- Move every existing page to its new area (table in §2) with redirects from old addresses. No page is rebuilt yet.
- Instructor studio: staff who aren't marketplace instructors no longer see it; platform courses open in the
  Curriculum builder (`/curriculum/courses/:id`, same builder component, no money tabs).
- Server: every endpoint group checks its area's permission. A test walks every route prefix with each default role
  and asserts 403/404 outside its area (R11).
- Acceptance: a Curriculum designer sees Curriculum (and My learning) only; a Finance user sees Finance only; nobody
  without finance permissions can load a money endpoint.

### M29 People area and staff invites
- People home with cards and counts (R3).
- **Staff**: list (name, roles, main area, status invited / active / suspended, last sign-in), search and filters.
  Invite staff (one or many), resend, revoke, edit roles and main area, suspend and reactivate. Every action audited.
- Invite email (Microsoft Graph, through `notify`) and the accept page (set password, or accept on an existing account).
- **Roles and permissions**: the existing role editor, moved here; plus a read-only "what this role can open" view
  that lists the areas each role reaches.
- **Learners, Instructors, Companies and employers**: the existing pages moved here, plus each company's owners and
  line managers.
- Default roles inserted (R9). The People manager can't give a role with permissions they don't hold themselves.

### M30 Curriculum: Home and Programmes and courses
- Curriculum Home: the "needs attention" list (from existing data), and quick links.
- Programmes and courses hub: one list of everything the provider teaches (programmes and its own short courses),
  with status (draft, in review, published), cohorts running and learners. Create programme / create course.
- The programme builder and course builder open here, labelled Module › Week › Component for programmes.
- Certificates (templates) move here.

### M31 Curriculum: Delivery hub
- Cards: Cohorts · Groups · Timetables · Holiday calendars and closures · Teams meetings · Workshops · Learner placement ·
  Seat swaps · Short-course live training.
- Groups board: every group with its tutor, size, delivery days; "needs a tutor" and "full" flags; assign a tutor.
- Session calendar across cohorts (month and week view), from existing sessions.
- Placement: move learners between groups (uses `learning.placement.place`).

### M32 Teaching area (tutors)
- Today, My groups (learners, progress, attendance, OTJ status), Timetable, Registers (take or correct attendance for
  a session; Teams attendance pre-filled), Recordings, Marking (submissions for my groups' components), Hours to approve,
  Messages to a group.
- A tutor sees only their own groups (server-checked, with a test).

### M33 Curriculum: Library hub (new tools)
- KSB standards (moved), **Week templates** (save a week from a programme; insert it into another module), **Question
  bank** (questions with tags; build a quiz by picking from the bank), Free courses (the provider's free short courses).

### M34 Curriculum: Quality hub (new tools)
- KSB coverage (which KSBs have no component mapped, per programme), Published content and version history, Curriculum
  reports (completion, OTJ on track, attendance per cohort), Course approvals (R12), **Quality checks** (provider-defined
  check forms, run on a programme, module or group, with actions and sign-off).

### M35 Finance and Support areas
- Finance overview page (new), and every money page moved (§2). Company billing gathers company packages, seat orders,
  instalments and company refunds in one place.
- Support area: tickets, review and report moderation, messages and announcements, knowledge base (existing help
  articles, if any; otherwise a simple article list, Q6).
- The Admin console keeps only settings, integrations, audit and inclusion setup; it gets an Integrations page that
  shows Teams, Breathe HR, Stripe, email and video status (read-only checks, never printing secrets).

### M36 Clean-up and long tests
- Remove dead shared screens and old menu code; keep the redirects.
- Full backend suite, E2E for every area and every default role, phone and dark checks, reviewer over all of it.
- `frontend/README.md` (new Backdrop variants), `docs/STRUCTURE.md` (areas), build-status.

---

## 5. Open questions (need the user's answer before the milestone that uses them)

- **Q1, Q2, Q4, Q5: answered 2026-12-02** (R12–R15).
- **Q3 (M35): answered 2026-12-02: no.** Refunds keep the existing finance permissions; no new code, no role rows change.
- **Q6 (M35): answered 2026-12-02: a simple article list** (none exists today): staff write, published ones are public on /help. Was: default a simple
  article list, staff-written.
- **Q7 (M28):** Should Switch to show areas a person can't enter, greyed out? Default: no, only theirs.
