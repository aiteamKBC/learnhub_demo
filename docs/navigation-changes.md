# Navigation changes

**Built:** 28–30 November 2026, on branch `navigation_updates` (not committed yet).
**Who should read this:** anyone who reviews, demos or builds on LearnHub. Sections 1–12 describe what people see. Section 13 onwards covers the code and what's still to check.

The goal was that **every person sees a short menu with only what they can use, one name per page, and can always tell where they are, get back, and jump anywhere quickly, on any screen size.**

---

## At a glance

| | Before | After |
|---|---|---|
| Admin console menu | 33 links in 8 groups, the same for every staff member (8 led some staff to "access denied") | 16 entries in 6 groups, filtered by the person's staff permissions |
| Company (business) menu | 22 links, the same for managers and admins | 12 entries; admin-only pages hidden from managers |
| Related pages | Separate menu links | One menu entry; its pages appear as **tabs** at the top (addresses unchanged) |
| Switching area | Buried in the avatar menu ("Learning as", "Company dashboard", "Admin console" buttons) | One **"Switch to"** menu in the sidebar, the header and every phone menu |
| Where am I? | Breadcrumbs only on the course page; hard-coded "Back" links | Breadcrumbs on every workspace detail page; **smart Back** returns to where you came from |
| Finding things | Search only in the console header | **Search and jump** (Ctrl K / ⌘K or "/") in every area: pages, records, waiting work, recent pages |
| Waiting work | A count on Approvals only | **Live badges** in every area, refreshed after any change and every minute |
| Phones and tablets | No Log in button on phones; tablets got no menu on public pages | A menu drawer on every layout, with Log in / Sign up for visitors |
| Scroll position | New pages opened halfway down; Back lost your place | New pages open at the top; Back returns to your place in a list |
| Opening a page | Wait for its code, then its data | Code (and for course and person pages, data) **loads while you point at the link** |
| List filters | Lost on Back, refresh or a shared link | **Kept in the web address** |
| Unsaved forms | Most forms lost typed text silently when you clicked away | **"Leave without saving?"** before leaving a page with unsaved edits |
| Dashboards' "Needs attention" | Missed several kinds of waiting work | Lists everything the menu badges count, with a link to each |

---

## 1. Shorter menus that show only what you can use

All the menus, phone bars and search results for an area now come from **one list per area**. A page therefore has one name everywhere, and a link can't appear in one place and be missing from another.

### Admin console: 33 links → 16 entries

```
Dashboard
LEARNING
  Courses ............ tabs: Courses · Approvals [n] · Reviews [n]
  Programs ........... tabs: Programs · My teaching · Workshops · Hours to approve [n] · Seat swaps [n]
  Certificates
PEOPLE
  Students
  Instructors [n] .... (applications waiting)
  Companies .......... tabs: Companies · Company packages · Short-course live training [n]
                             · Refunds and departures [n] · Company reports
  Staff roles
MONEY
  Sales & orders
  Subscriptions & tokens .. tabs: Subscriptions · Token wallets · Course bundles
  Pricing & promotions .... tabs: Pricing · Promotions · Token pricing
  Commissions & payouts ... tabs: Commissions · Payouts [n]
  Reports
SUPPORT
  Communications [n]
  Inclusion .......... tabs: Inclusion results · Inclusion questions
PLATFORM
  Settings ........... tabs: Settings · Audit log
```
`[n]` = a live count badge, hidden at zero.

**Who sees what in the console.** Items follow the same permission checks as the server:

| Item | Shown to staff who hold any of |
|---|---|
| Programs | `programs.build`, `cohorts.manage` |
| My teaching, Workshops, Hours to approve | `groups.teach`, `cohorts.manage` |
| Seat swaps | `seats.approve_swap` |
| Staff roles, Inclusion results and questions | `roles.manage` |
| Everything else | any staff member |

A page someone can't open shows a clear **"No access"** message naming the permission to ask for, instead of "Couldn't load this / Try again".

### Company (business) area: 22 links → 12 entries

```
Overview
COMPLIANCE
  Training matrix [n] .. (people with overdue training)
  Requirements
  Reports
PEOPLE
  People ............. tabs: People · Locations and teams · Invitations* [n] · Inclusion results*
  Course library ..... tabs: Course library · Assign training
COMPANY TRAINING
  Training overview .. tabs: Training overview [n] · Purchases · Refunds and changes* [n]
  Seats .............. tabs: Course seats · Program seats [n] · My team
  Course packages
  Short-course live training
COMPANY
  Settings ........... tabs: Company settings · Billing* · HR system
  Help and support ... (now opens inside the company area)
```
`*` = owners and admins only; managers don't see these. A manager who doesn't manage any team yet gets a friendly explanation instead of errors.

### Instructor studio

```
Dashboard
My courses
LEARNERS
  Students
  Assignments [n] ....... (work to mark)
  Q&A and reviews [n] ... (questions and written reviews waiting for a reply)
MONEY
  Sales and earnings
  Payouts
```
A **"Create course"** button sits at the top of the studio menu.

### Learner (My learning)

```
LEARNING
  My learning
  Browse courses
  Required training*     *company members only
  My live training*
  Certificates
  Achievements
  Inclusion test         (now reachable on phones too)
YOUR ACCOUNT
  Wishlist
  Purchases ........ Orders · Token wallet · Unlimited plan · Course bundles
  Notifications
  Account
  Help and support
```
The phone bottom bar (Home · Courses · My learning · Wishlist · Account), the Account page's phone shortcuts and the avatar menu are generated from this same list.

### Tabs, folding groups and icon-only mode

Pages that share a menu entry show as tabs. Each tab keeps its own address, so Back, new browser tabs and shared links still work:

```
┌──────────────────────────────────────────────────────────────┐
│  Courses     Approvals (3)     Reviews                       │
│  ━━━━━━━                                                     │
└──────────────────────────────────────────────────────────────┘
```

- **Groups fold away.** Click a group title. The choice is remembered, and the group holding the current page always stays open.
- **Icons only.** On desktop the sidebar can shrink to icons with tooltips, and that's remembered too. A badge becomes a dot, and screen readers still hear the number.

### Live badges

| Area | Count | Shown on |
|---|---|---|
| Console | courses waiting for approval, open reports, open tickets, payout requests | Approvals, Reviews, Communications, Payouts |
| Console | hours to approve, seat swaps, company training requests, company refund requests, instructor applications (each only with its permission) | the matching tabs |
| Business | people with overdue training (managers: only their teams) | Training matrix |
| Business (admins) | invitations not accepted, training requests, seat swaps waiting, refund requests | the matching tabs |
| Studio | work to mark, questions and written reviews with no reply | Assignments, Q&A and reviews |

Badges refresh straight after any change you make, and otherwise every minute.

---

## 2. Switching area: one "Switch to" menu

The separate "Company dashboard" and "Admin console" buttons and the "Learning as" switch are gone. One menu lists everywhere you can go:

```
┌─ Switch to ───────────────────────────┐
│  Marketplace                          │
│  My learning                          │
│  ───────────                          │
│  [logo] Acme Ltd        Admin         │
│  [logo] Beta plc        Manager       │
│  ───────────                          │
│  Instructor studio                    │
│  Admin console                        │
└───────────────────────────────────────┘
```

It appears at the top of the workspace sidebar, in the public header from 1024 px wide, and in every phone menu. With two or more companies it is also the company switcher.

**Which company is "in use"** (user decision, 28 Nov). The company in use decides whether a new studio course is private to that company, which company's enrolments a course page counts, and how support tickets are tagged.

| You pick | Company in use |
|---|---|
| Marketplace, My learning, Admin console, "Train your team" | cleared (personal) |
| A company | that company |
| Instructor studio | kept, and the menu says "Your courses · {company} in use" |

The avatar menu's subtitle always shows the company in use. Required training and My live training list every company, so they don't depend on it.

## 3. A tidier avatar menu

It now holds only personal items: Account, Notifications, Wishlist, Orders, Token wallet, Unlimited plan, Course bundles, Teach on LearnHub (or "Application pending"), Help and support, and Sign out. Account, Orders and Help are new here. A long menu scrolls instead of running off the screen.

---

## 4. Knowing where you are

**Breadcrumbs** on workspace detail pages. On phones they shorten to "‹ Parent".

```
Business › People › Jane Smith
Console › Programs › PCP › Cohort Jan 2027
Studio › My courses › Data Protection Basics          (staff editing it: Console › Courses › …)
```

**Smart Back.** If you came from inside the app, "Back" returns there with your filters and scroll position, for example "Back to Training matrix". Otherwise it goes to the page's parent.

**Browser tab titles** read "Page · Area · LearnHub", and detail pages use the record's name, for example "Jane Smith · Business".

**One name per page:**

| Page | Before | Now, everywhere |
|---|---|---|
| `/courses` | Courses / Browse courses / Explore | Browse courses ("Courses" in the phone bar) |
| `/support` | 5 different names | Help and support |
| `/account/orders` | Purchase history / Orders | Orders |
| `/business` | 5 names, two "Overview"s | Overview |
| Company training overview | Overview | Training overview |
| `/packages` and the console version | Packages (3 meanings) | Course bundles |
| `/learn/live` | "Company training", with no link anywhere | My live training |
| 12 console pages | Heading ≠ menu label | Heading = menu label |

**Logos and the "page not found" page** inside a workspace go to that area's home, not the marketplace.

## 5. Search and jump (Ctrl K / ⌘K or "/")

Every header search box is now "search and jump". On phones it opens full screen. Before you type, it shows waiting work or quick actions, and your recent pages.

Console example, typing "jan":

```
┌ Search people, courses, orders or pages…        Ctrl K ┐
│ PAGES                                                  │
│   (pages whose name or keywords match)                 │
│ STUDENTS                                               │
│   Jane Smith · jane@…                                  │
│ COHORTS                                                │
│   Cohort Jan 2027 · PCP                                │
│ NEEDS ATTENTION                                        │
│   (waiting work that matches, e.g. "3 waiting for      │
│    approval · Approvals")                              │
└────────────────────────────────────────────────────────┘
```

| Area | Empty box shows | While typing |
|---|---|---|
| Console | Needs attention (every badge count, as "3 waiting for approval"), Recently opened | Pages (by permission), students, instructors, courses, programs, cohorts, companies, orders, support tickets, certificates, Needs attention |
| Business | Quick actions (Invite people for admins, Assign training), Recently opened | Pages (by role), people, quick actions |
| Studio | Quick action "Create course", Recently opened | Pages, your courses, quick actions |
| Learner | "Continue: lesson", recent pages | Your pages, your courses, catalogue suggestions |

It works fully from the keyboard: arrow keys, Enter and Esc. The highlighted result's page starts loading straight away (section 8). Recent pages are cleared when you sign out.

## 6. Phones and tablets

- **Public pages below 1024 px:** a menu button opens a drawer with Browse courses, Plans and pricing, Verify a certificate, Teach on LearnHub and Help and support. Signed out, it adds For organisations and **Log in / Sign up**; signed in, it adds your learning links and "Switch to".
- **Workspaces** (console, business, studio): a hamburger drawer with the same menu as the desktop sidebar.
- The learner bottom bar stays, as in mockup 10.

## 7. Scroll and focus

- A new page opens **at the top**. **Back** returns you to where you were in a list.
- Changing only a tab, a filter or a panel (the `?query` part of the address) doesn't jump to the top.
- After each page change, keyboard focus moves to the main content and screen readers announce the page name.
- Every layout has a "Skip to content" link.

---

## 8. Faster page opening (preloading)

Every page is downloaded separately the first time it's opened. Now the work starts **before the click**:

```
Before:  click ──► download page code ──► fetch data ──► page ready
After:   point at link ──► code (+ data) loading … click ──► page ready
```

- Pointing at a link with the mouse starts loading after a short pause (80 ms), so sweeping across a menu loads nothing. Keyboard focus starts loading at once. On a touch screen, a finger that rests on a link starts it; one scrolling past cards doesn't.
- The page's code always loads early. For the two most-opened detail pages, its data does too: a **course page** (from any course card) and a **person page** in the company area.
- Nothing loads early when the browser's data saver is on. Data already loaded in the last 30 seconds isn't fetched again.

## 9. Filters kept in the web address

A list's search box and filters are now part of the address, so **Back, refresh and a shared link bring back exactly the same list**:

```
/console/students?q=smith&status=active&enrolment=none
/console/promotions?tab=coupons&status=expired
/console/payouts?tab=history&history_status=paid
```

- What you type shows at once. The address catches up a moment later, and typing doesn't add one Back step per letter.
- Filters left at their default don't appear in the address, so clicking the menu entry again means "no filters".
- On Courses and Promotions, a new tab starts unfiltered ("Published" means nothing on Archived). Elsewhere, tabs showing the same list share its filters. Different lists on one page get their own names (`history_q`, `quotes_status` and so on), so they never mix.
- A filter value from an old or edited link that isn't one of its options falls back to the default instead of showing an error.
- Typing in a filter isn't recorded as a new "recent page", and a page appears only once in the recent list whatever its filters.

| Console page | Kept in the address |
|---|---|
| Students | search, status, enrolment |
| Instructors | search, status, permission |
| Courses (all tabs) | search, status, category |
| Approvals | search |
| Reviews | reported: status; reviews, questions and answers: search, visibility, rating |
| Certificates | search, status |
| Companies | search (status already was) |
| Sales & orders | orders: search, method, currency; refunds: search; invoices: search, type |
| Subscriptions | plans: search, status, currency; subscribers: search, plan, status; changes: type |
| Token wallets, token pricing (course prices) | search |
| Pricing | course grid: search, category, status, pricing type; currencies: show all or active; price tiers: currency |
| Promotions (all tabs) | search, type, status, target |
| Commissions | search, status |
| Payouts | requests: search; balances: search; methods: "show verified too"; history: search, status |
| Communications | tickets: search (status, category and priority already were); notification log: search, kind; templates: search, audience |
| Company packages | purchases: status; quotes: search, status |
| Short-course live training | requests: status; groups: status |
| Refunds and departures | status |
| Company inventory | company, search, status |
| Programs | search; the program's "Choose a standard" list: search |
| Inclusion results (console and company) | search (was already in the address, now without the bug that brought a cleared search back) |

The company-area lists (People, Training matrix, Library, Locations and teams, HR system, Assign training) and the studio lists already kept their filters in the address.

A link that searches the certificates list (`/console/certificates?q=…`, used by the global search) used to work only on first load. It now also updates the list when you're already on the page.

## 10. "Leave without saving?"

Forms with unsaved edits now ask before you leave the page, in our own dialog:

```
┌ Leave without saving? ─────────────────────────────────┐
│ Your changes haven't been saved yet. If you leave now, │
│ they'll be lost.                                       │
│                         [ Stay here ] [ Leave without saving ] │
└────────────────────────────────────────────────────────┘
```

- Reloading or closing the browser tab gets the browser's own warning; browsers allow nothing else there.
- Leaving on purpose never triggers it: going to Stripe checkout or a billing portal, downloading a file, signing out.
- Typing in a list's search or filters never asks. Switching tabs never asks either, unless the form sits inside the tab being left (Communications, logging hours) or the item being edited is picked in the address (curriculum lessons, marking, Q&A questions).
- Saving never asks, including forms that move to another page after saving.

| Area | Forms |
|---|---|
| Studio | course details, pricing, certificate, curriculum lesson editor (also asks before opening another lesson), marking (also asks before opening another piece of work), Q&A replies (also asks before opening another question), review replies, "Apply to teach" |
| Business | company settings, company setup, Assign training (once people are picked), invitations, refund and change requests |
| Learner | profile, password, logging off-the-job hours (also asks before switching tab), replying to a support request |
| Console | platform settings (previously warned only on reload), the announcement and broadcast composer and the notification template editor (both also ask before switching tab) |

Forms in side panels (for example new requirement, staff role) aren't covered, because the page behind them can't be clicked while they're open.

## 11. "Needs attention" on every dashboard

The dashboards already had a "Needs attention" panel, but it missed work that the menu badges count. Each panel now lists that work too, linking to the page where it's done. An item appears only if you can open that page.

| Dashboard | Was already listed | Now also listed |
|---|---|---|
| Admin console | reported items, disputed payouts, failed payments, stuck background jobs, urgent tickets | instructor applications (opens the Applications tab), company training requests, company refund or change requests, seat swaps to decide, off-the-job logs to approve |
| Instructor studio | work to mark, unanswered questions, draft courses | written reviews waiting for a reply (opens the reviews list filtered to exactly those) |
| Company | overdue and expired training (table) | a row above the numbers: seat swaps needing approval, invitations not accepted, training requests and refund or change requests waiting for the provider's reply |

This matches the "Needs attention" panels in mockups 19 and 26. The studio's "Waiting for a reply" review filter now uses the same rule as its badge: written reviews with no reply (a star rating alone needs no answer).

## 12. Assign training: see the course before you assign it

Step 1 of **Assign training** shows a details panel for the selected course. On wide screens it sits beside the course list and stays in view; on phones it sits below. It shows:
- how many people in the company already have the course, and what share of them finished;
- the number of lessons, length, level, instructors, rating, learners and CPD hours;
- category and topics;
- the description;
- "What's inside": each section with its lessons;
- a link to the full course page (opens in a new tab).

---

## 13. Server changes (all additive)

| Change | Purpose |
|---|---|
| `staff_permissions` on `GET /identity/me` | Filter the console menu by permission |
| `GET /console/nav-counts`: five new counts, each filled only with its permission | Console badges and "Needs attention" |
| New `GET /org/nav-counts` | Company badges (managers: their teams only) |
| New `GET /studio/nav-counts` | Studio badges |
| `MyCourse.last_lecture_title` | "Continue: lesson" card and search item |
| Console search: programs, cohorts and companies groups | Search and jump |
| Reserved course addresses: `live`, `required`, `certificates`, `achievements`, `inclusion` | These would clash with learner pages; refused for new courses (none existed) |
| Migration `identity 0007_admin_role_seat_swaps` | The built-in Admin staff role was missing `seats.approve_swap`, so only superusers could open Seat swaps. **Applied to dev; still to run on e2e and production.** |

No existing data was changed apart from that one approved role row.

## 14. Problems found and fixed along the way

- Query-only address changes scrolled to the top.
- Badges stayed out of date for up to a minute after a change.
- The course builder showed two back links and the wrong breadcrumb.
- Highlighted menu entries lacked `aria-current` on sub-pages, and badges weren't read out by screen readers.
- A manager with no teams kept requesting counts and getting refused.
- Recent pages survived sign-out.
- The migration's first run on dev failed safely (it was routed to the app's database role) and was fixed.

## 15. Still to check

- [ ] End-to-end script `tools/harness/e2e_nav.js`, the phone overflow check, and light and dark screenshots next to mockups 10, 15, 16, 17, 19, 26, 37 and 41. These wait for `backend/.env.e2e` to point at learnhub's own e2e database branch.
- [ ] Run migration `identity 0007` on the e2e and production branches.
- [ ] A clean full backend test run (Neon was very slow on 28–30 Nov).
- [ ] Open question: a studio "Profile" page, shown in mockup 15 but not built (`docs/NEEDS-USER.md` #5).

## 16. Where the code lives

| What | Where |
|---|---|
| Menu types and helpers (filtering, active page, search pages, counts, waiting work) | `frontend/src/lib/nav.ts` |
| The four menus | `frontend/src/features/{console,org,studio,learning}/nav.ts` |
| Workspace layout (sidebar, tabs, breadcrumbs, drawer, search slot) | `frontend/src/components/layout/WorkspaceLayout.tsx`, `NavTabs.tsx`, `BackLink.tsx` |
| "Switch to" menu | `frontend/src/components/layout/WorkspaceSwitcher.tsx` |
| Search and jump | `frontend/src/components/search/JumpSearch.tsx` |
| Page names and titles | `frontend/src/lib/page-name.ts` |
| Scroll restoration, the leave prompt | `frontend/src/components/layout/SiteRoot.tsx` |
| Preloading | `frontend/src/lib/preload.ts`, `frontend/src/lib/router.tsx` |
| Filters in the address | `frontend/src/lib/url-state.ts` |
| Unsaved changes | `frontend/src/lib/unsaved.ts`, `frontend/src/components/ui/unsaved.tsx` |
| Assign training details | `frontend/src/features/org/AssignCourseDetails.tsx` |
| Conventions for new pages | `frontend/README.md` → "Navigation (standing rule)" |
