# Who uses the app, and where they go

LearnHub is one product with several audiences. Each audience has its own area, layout and
artwork. One person can belong to several areas and moves between them with the **"Switch to"**
menu in the header. Screens for each area are listed in `screens.md`.

The product is sold to training providers (the "provider" below is the company running
LearnHub, not a hard-coded brand). Wording such as the product name comes from the platform
settings.

## The audiences

| Audience | What they do | Area | Layout and look |
|---|---|---|---|
| **Visitor** | browses courses and programmes, reads a course page, signs up, joins an intake's "tell me" list | public site (`/`, `/courses`, `/courses/:slug`, `/plans`, `/help`) | `PublicLayout`, page-specific artwork |
| **Learner** | buys and learns: short courses, programmes (live or recorded, whole or per module), tokens, an unlimited plan; certificates, achievements, required training from their employer | `/learn`, the player `/learn/:slug/...`, `/account`, `/wallet`, `/support` | `LearnerLayout`: site header, light sidebar on desktop, **bottom bar on phones**; the player is full-screen focus mode |
| **Company owner, admin or manager** | runs their company's training: people, teams and locations, requirements and the training matrix, buying seats, giving seats out, reports, billing | `/business/...` | `WorkspaceLayout` with the dark sidebar; `contours` artwork by default |
| **Instructor** | builds and sells their own courses, marks work, answers questions, sees earnings and payouts | `/studio/...` | `WorkspaceLayout`; `blueprint` artwork by default |
| **Provider staff** | run the platform. Six areas, opened by permission, never by job title | `/curriculum`, `/teaching`, `/people`, `/finance`, `/support-desk`, `/console` | `WorkspaceLayout` with one shell for all six (`StaffAreaShell`) |

## Company roles

Ranked: **owner > admin > manager > learner**.

* **Owner and admin** see the whole company and can buy, invite and change settings.
* **Manager** sees only the people in the teams they manage. They see figures and lists but
  can't buy or change company settings. Buttons they can't use are hidden; the server refuses
  anyway.
* **Learner** (an employee) never enters `/business`. They learn in `/learn` like anyone
  else, and their employer's required training shows there.

A person can learn for themselves and for a company at the same time. Personal purchases and
company seats are kept apart: the "Switch to" menu shows which space you are in.

## Staff areas and the permissions that open them

| Area | Address | For | Opened by any of |
|---|---|---|---|
| Curriculum | `/curriculum` | programmes, courses, intakes and groups, quality, libraries, certificates | `programs.build`, `cohorts.manage`, `courses.manage`, `seats.approve_swap`, `companies.manage` |
| Teaching | `/teaching` | a tutor's own groups, timetable, registers, marking, recordings | `groups.teach` |
| People | `/people` | staff, learners, instructors, companies, roles | `people.view`, `people.invite`, `companies.manage`, `roles.manage` |
| Finance | `/finance` | sales, pricing, promotions, tokens, plans, payouts, refunds | `finance.view`, `payouts.manage`, `companies.manage` |
| Support | `/support-desk` | tickets, reviews, messages, help articles | `support.manage` |
| Admin console | `/console` | settings, integrations, audit log, inclusion | `settings.manage`, `inclusion.view` |

Inside an area, each menu item has its own permission, so two people in the same area can
see different menus. Roles are built by the provider from these permissions
(`/people/roles`), so the UI must never assume a job title.

Every staff area home has the same shape: page header with the main action, a row of figures,
"Needs attention" in the main column, and a "Go to" list of the area's pages.

## Navigation in one paragraph

Each area has one menu list in code. The sidebar, the phone menu, search ("Ctrl K" or "/"),
badges with counts and the "Needs attention" lists are all generated from it, so they stay in
step. On phones, learners get a bottom bar; workspaces get a pop-up menu from the top-left
button. Full details: `../navigation-changes.md` and "Navigation" in `frontend-rules.md`.

## Where to try each audience

The seeded demo accounts (visitor, learner, company owner and manager, instructor, staff) are
listed in `../demo-script.md`, which also walks through each audience in a 20 to 30 minute
tour. The shared password is never written in the docs: ask the project owner.
