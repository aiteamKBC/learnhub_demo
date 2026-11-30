# Needs your decision

Only real blockers go here. Everything else is in `docs/client-questions.md` (with a default already built) or
`docs/user-actions.md`.

## 1. M23: merging the old live cohorts into the new program cohorts (asked 2026-11-17)

The plan says the old B2B live cohorts (`corporate.LiveCohort`, `Session`, Zoom attendance) become new program
cohorts, groups and live sessions, and the old tables become read-only. They don't fit:

- An old live cohort belongs to a **short course**. Every old cohort on dev is one: today there is 1 cohort,
  1 session, 1 company booking and 1 attendee. A new cohort belongs to a **program** with modules and dated weeks.
- A new live session must point at a live component of the program. Old sessions are Zoom meetings with no
  component.
- Making the old tables read-only would stop the existing company "Live training" pages (request, offer, pay,
  name attendees, Zoom attendance, cancellations) for short courses. Programs already have their own company
  flow (M22).

**Options**
- **A (recommended):** keep both. The old flow stays as "live training for short courses", exactly as today;
  programs use cohorts, groups, Teams and company seats. No data is copied and nothing on Neon changes. The console
  and business navigation label the old pages "Short-course live training" so the two aren't confused.
- **B:** copy each old cohort into a new cohort under its short course, with one group and one dated session per
  old session (insert-only), and switch the old pages to read-only. Old Zoom links and attendance are kept for
  reference. The short course has no weeks or components, so those cohorts have no calendar, OTJ or KSBs.
- **C:** retire the old flow: no new short-course live cohorts; the existing ones finish as they are.

Until you answer, I'm building M23's seed of the four real programs (it doesn't depend on this). I'm not
touching the old live tables.

## 2. M23: the real week-by-week structure (CLOSED 2026-11-28)

User decision: no export or import from LMS_v2. The four programs (PCP, MM, ME and MBA) are seeded with our own
demo content, inspired by LMS_v2's module titles and weekly rhythm. See build-status, 2026-11-28.

## 3. The long tests: the e2e branch needs the new migrations (CLOSED 2026-11-28)

User request "run the e2e tests": all 44 pending migrations applied on the e2e branch only; 0 pending now. See
build-status, 2026-11-28 test round. The original question is kept below for the record.

The last goal box runs the E2E scripts and the phone check against the `e2e` Neon branch. I checked it (read-only,
`showmigrations`): it has **31 migrations pending**, M17's and every Programs migration (M18 to M22), plus the new
`learning.0016_seat_counts_access` from the final review: 32 in all. Without them
the new screens can't load there. All of them only add schemas, tables, columns, policies and rows.

**Options**
- **A (recommended):** you allow me to run `python manage.py migrate --database owner` on the **e2e branch only**
  (never dev or production). I show the `showmigrations` list before and after.
- **B:** you run it on e2e yourself, then tell me.

Also needed for the learner-side phone check: the demo password (`E2E_DEMO_PASSWORD`), as before. The business
phone check doesn't need it.

Until then I'm running the full backend suite, writing the Programs E2E scripts and running the reviewer over all
Programs work. None of that needs the branch.

## 4. Company training is hidden on My learning while "Personal" is selected (found 2026-11-28)

**Answered 2026-11-29: option A.** Built (catalog `0015_member_read`, engagement `0013_member_qa`); see build-status.

A learner signs in as "Personal". Their company's assigned courses (company-owned) only show on My learning, and the
"Upcoming deadlines" panel only appears, after they pick the company under **Learning as** in the account menu.
The database rule on courses lets a learner read a company's private courses only in that company's context.

**Options**
- **A (recommended):** My learning always shows every course the learner is enrolled on, company ones included. The
  course rule also allows "a course this user is enrolled on". This widens one database policy (adds an OR to it;
  nothing is removed or rewritten), so it needs your yes before it runs on Neon.
- **B:** keep it, but after sign-in, put a learner who belongs to exactly one company straight into that company.
- **C:** keep it as it is (learners switch themselves).

Nothing has been changed. The M6 E2E script switches to the company first, as a learner would today.

## 5. Navigation upgrade: a "Profile" page for instructors (asked 2026-11-28)

Mockup 15's studio sidebar has a "Profile" entry. There is no instructor profile page yet: the bio, photo and
links shown on course pages come from the account. The new studio menu leaves the entry out.

**Options**
- **A (recommended):** leave it out for the demo. Instructors edit their name and photo in Account.
- **B:** build a studio Profile page (public bio, headline, links, photo), shown on course pages and a public
  instructor page. This is a small milestone of its own.
