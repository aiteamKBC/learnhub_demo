# The navigation layer: where everything goes

This file covers how the menus, phone bars, tabs, breadcrumbs, search, badges and area switching
are built, and lists the full menu of every area. It was generated on 3 December 2026 from the
menu files themselves: the tables in part 4 are a dump of the code, not a hand copy.

Read part 1 to understand how it works, part 2 when you change something, and part 4 to look
something up.

## 1. One list per area drives everything

Each area has **one menu list** in code, and nothing else hard-codes a menu link. From that
one list the app builds:

```
                     ┌─ the desktop sidebar (groups, folding, icon-only mode)
                     ├─ the phone menu (pop-up from the top-left button)
                     ├─ the tab strip at the top of a page (entries with children)
 area menu list ─────┼─ breadcrumbs ("Area › Menu item › this record")
 (features/*/nav.ts) ├─ search and jump (Ctrl K, ⌘K or "/"): matching pages
                     ├─ badges with live counts (from the area's nav-counts endpoint)
                     ├─ "Needs attention" on the area's home page
                     └─ which staff areas a person may enter at all
```

So redesigning the navigation means changing **how these lists are drawn**, not the lists
themselves. You can change the shells freely, as long as they keep reading from the lists.

### The lists

| Area | Address | Menu list | Drawn by |
|---|---|---|---|
| Curriculum, Teaching, People, Finance, Support | `/curriculum`, `/teaching`, `/people`, `/finance`, `/support-desk` | `frontend/src/features/staff/nav.ts` | `pages/staff/StaffAreaShell.tsx` → `WorkspaceLayout` |
| Admin console | `/console` | `frontend/src/features/console/nav.ts` | `StaffAreaShell` → `WorkspaceLayout` |
| Company workspace | `/business` | `frontend/src/features/org/nav.ts` | `components/layout/BusinessLayout.tsx` → `WorkspaceLayout` |
| Instructor studio | `/studio` | `frontend/src/features/studio/nav.ts` | `components/layout/StudioLayout.tsx` → `WorkspaceLayout` |
| Learner | `/learn`, `/account` and the other learner pages | `frontend/src/features/learning/nav.ts` (`learnerNav`, plus `bottomNav` and `companyBottomNav` for phones) | `components/layout/LearnerLayout.tsx`, `BottomNav.tsx` and the shortcuts on `/account` |

The six staff areas are registered in two files:
* `frontend/src/lib/areas.ts`: each area's menu and default artwork;
* `frontend/src/lib/area-entry.ts`: name, home address, icon, who may enter, and landing order.

### A menu item

Every item (a "leaf") in a list has these fields:

| Field | Meaning |
|---|---|
| `to`, `label`, `Icon` | the address, the wording and the lucide icon |
| `perm` | staff: shown to anyone holding **any** of these permissions |
| `admin` | company: owners and admins only (managers don't see it) |
| `company` | learner: only people who belong to a company |
| `shop` | hidden for company accounts, which have no shop |
| `instructor` | studio: approved instructors only |
| `match` | more addresses that highlight this item (detail pages that live elsewhere) |
| `count` | the key of a live badge count (hidden at zero) |
| `keywords` | extra words that search finds this page by |
| `end` | match the address exactly (used for home pages) |
| `children` | makes it **one sidebar item whose pages show as tabs** at the top of the page; each page keeps its own address |

Items are grouped as `{ title, entries }`, and a group title becomes a sidebar heading.

### Who sees what

* `visibleNav(list, useNavWho())` (`frontend/src/lib/nav.ts`) removes what this person can't
  open. An item with children shows while any child is visible, and links to the first child
  they can open.
* Hiding is for comfort only. **The server refuses every request on its own**, so the menu
  never has to act as a security barrier.
* A staff area opens to someone when they can see at least one page of its menu. In
  development, the app warns loudly if the "may enter" list and the menu disagree.

### Landing, switching and moving between areas

* **After logging in:**
  * Staff go to their main area (set on their staff record), or else to the first area they
    can enter, in this order: Curriculum, Teaching, People, Finance, Support, Admin console.
  * Company owners, admins and managers go to `/business`.
  * Everyone else goes to `/learn`, or back to the page they came from.
* **"Switch to" menu** (`components/layout/WorkspaceSwitcher.tsx`, in the header): lists
  every area this person can use (personal learning, each company, the studio, each staff
  area).
* **Old addresses:** staff pages moved out of `/console` on 2 December. Old links redirect to
  the new page (`movedFromConsole` in `frontend/src/lib/areas.ts`; part 5 has the full list).
* **Back links:** `<BackLink fallback="/parent" />` returns to the previous page in the app,
  keeping its scroll position and filters.
* **Page names:** `usePageName(name, trail?)` gives a record page its name in breadcrumbs, the
  browser tab and screen-reader announcements. Never set `document.title` directly.

### Badges and "Needs attention"

* Each workspace has one counts endpoint:
  * `/api/v1/console/nav-counts` for staff;
  * `/api/v1/org/nav-counts` for companies;
  * `/api/v1/studio/nav-counts` for the studio.
* A menu item shows its `count` as a badge. An item with tabs shows the total of its tabs.
* Area home pages show the waiting work as "Needs attention":
  * the company overview builds it from the same counts (`waitingFor()` in
    `frontend/src/lib/nav.ts`, wording in the `WAITING` map of
    `pages/business/ComplianceDashboard.tsx`);
  * each staff area home builds its own list with the shared `features/staff/hub.tsx` parts
    (the same shape in every area: header, figures, "Needs attention", "Go to").
* Any change saved anywhere in the app refreshes the counts.

### Search and jump

* `components/search/JumpSearch.tsx` is the search box. Each workspace wraps it:
  * `features/console/ConsoleSearch.tsx` covers all staff areas;
  * `features/org/BusinessSearch.tsx` covers the company workspace;
  * `features/studio/StudioSearch.tsx` covers the studio.
* Results mix matching pages (from the menu lists), records, waiting work and recently opened
  pages.
* "Ctrl K", "⌘K" or "/" puts the cursor in the box. On phones, search opens full screen.

### Phones

* **Learners:** a bottom bar of five tabs (part 4). A company account gets a different five,
  with Workspace and Alerts instead of Courses and Wishlist. Everything else is reached from
  the Account page.
* **Workspaces (company, studio, staff):** the sidebar becomes a pop-up menu from the top-left
  button (`MenuPanel` in `components/ui/dialog.tsx`). There are no slide-in drawers.
* **The player** (`/learn/:slug/...`) is full screen, with its own header.

## 2. Recipes

**Add a page to a menu**
1. Build the page in `frontend/src/pages/...`.
2. Add its route:
   * staff areas: `frontend/src/app/staff-routes.tsx`;
   * company pages: `frontend/src/features/corporate/routes.tsx` or `frontend/src/app/router.tsx`;
   * everything else: `router.tsx`.

   Declare the component with `named(() => import(...), 'Name')`, so links preload it.
3. Add a leaf to the area's list, with `to`, `label`, `Icon` and who may see it.
4. Staff only: if the page uses a permission the area doesn't list yet, add it to the area's
   `enter` list in `frontend/src/lib/area-entry.ts`.

**Move a page to another group or area:** move its leaf. If its address changes, add the old
address to `MOVED` in `frontend/src/lib/areas.ts`, so old links and bookmarks still work.

**Rename a page:** change its `label`. The sidebar, tabs, breadcrumbs and search all follow.
Also check the route's `handle.title`, which sets the browser tab.

**Turn several pages into one menu item with tabs:** put them under one entry's `children`.
Each page keeps its own address.

**Add a badge:**
1. The server adds the key to its nav-counts endpoint.
2. You add `count: 'key'` to the leaf.
3. Add the spoken wording to the area's `...CountLabels`.
4. Company badges only: add the key to the `WAITING` map in
   `pages/business/ComplianceDashboard.tsx`, so it appears in "Needs attention".

**Hide a page from someone:** use `perm`, `admin`, `company`, `shop` or `instructor` on the
leaf. Never hide by job title: each provider builds staff roles from permissions.

**Check after any change:**
* the page appears for the right people only (try a manager against an admin, and a tutor
  against a cohort manager);
* the right item is highlighted on its detail pages;
* search finds it;
* the phone menu shows it.

## 3. What not to do

* Don't hand-write menu links in a layout or a shell. Read the area list instead. The one
  hand-written set is the "Go to" card on each staff area home (`GoToCard`, with a line on what
  each page is for): when you add, move or rename a page, update that card too.
* Don't add a second menu for the same area, such as a separate phone list. The learner bottom
  bar is the one exception: it is deliberately a short list of five.
* Don't use `<a href>` or `window.location` for links inside the app. Use `Link`, `NavLink` and
  `useNavigate` from `@/lib/router`, which turn on View Transitions and preloading.
* Don't add a second "Leave without saving?" blocker. There is exactly one, in `SiteRoot`.

## 4. Every menu, as it is today

"Everyone in this area" means everyone who can open the area at all:
* in a staff area: any staff member who may enter it;
* in `/business`: a company owner, admin or manager;
* in `/studio`: an instructor;
* in the learner area: any signed-in learner.

### Curriculum (staff)

Source: `frontend/src/features/staff/nav.ts` → `curriculumNav` (26 pages).

| Group | Menu item | Tab (sub-page) | Address | Icon | Who sees it | Badge and highlighting |
|---|---|---|---|---|---|---|
| (top) | Home | | `/curriculum` | LayoutDashboard | `programs.build` or `cohorts.manage` or `courses.manage` or `seats.approve_swap` or `companies.manage` |  |
| Programmes and courses | Programmes and courses | | `/curriculum/catalogue` | GraduationCap | `programs.build` or `cohorts.manage` or `courses.manage` | also lit on `/curriculum/programs/*`, `/curriculum/cohorts/*`, `/curriculum/build/*` |
| Programmes and courses | Certificates | | `/curriculum/certificates` | Award | `courses.manage` |  |
| Delivery | Overview | | `/curriculum/delivery` | Truck | `programs.build` or `cohorts.manage` or `seats.approve_swap` or `companies.manage` |  |
| Delivery | Cohorts | | `/curriculum/delivery/cohorts` | Layers | `programs.build` or `cohorts.manage` |  |
| Delivery | Groups | | `/curriculum/delivery/groups` | Users | `programs.build` or `cohorts.manage` |  |
| Delivery | Timetables | | `/curriculum/delivery/calendar` | CalendarRange | `programs.build` or `cohorts.manage` |  |
| Delivery | Learner placement | | `/curriculum/delivery/placement` | UserPlus | `cohorts.manage` |  |
| Delivery | Closures and holidays | | `/curriculum/delivery/closures` | CalendarOff | `programs.build` or `cohorts.manage` |  |
| Delivery | Workshops | | `/curriculum/workshops` | CalendarDays | `cohorts.manage` |  |
| Delivery | Hours to approve | | `/curriculum/hours` | Timer | `cohorts.manage` | badge `otj_pending` |
| Delivery | Seat swaps | | `/curriculum/seat-swaps` | Repeat | `seats.approve_swap` | badge `seat_swaps_open` |
| Delivery | Short-course live training | | `/curriculum/live-training` | CalendarRange | `companies.manage` | badge `company_requests_open` |
| Library | Overview | | `/curriculum/library` | Library | `programs.build` or `cohorts.manage` or `courses.manage` |  |
| Library | KSB standards | | `/curriculum/library/ksbs` | ListChecks | `programs.build` or `cohorts.manage` |  |
| Library | Week templates | | `/curriculum/library/weeks` | CalendarPlus | `programs.build` |  |
| Library | Question bank | | `/curriculum/library/questions` | FileQuestionMark | `programs.build` or `courses.manage` |  |
| Library | Free courses | | `/curriculum/library/free-courses` | Gift | `courses.manage` |  |
| Quality | Overview | | `/curriculum/quality` | ShieldCheck | `programs.build` or `cohorts.manage` or `courses.manage` or `reports.view` |  |
| Quality | Quality checks | | `/curriculum/quality/checks` | ClipboardCheck | `programs.build` or `cohorts.manage` | also lit on `/curriculum/quality/checks/*` |
| Quality | Check forms | | `/curriculum/quality/forms` | ClipboardList | `programs.build` or `cohorts.manage` |  |
| Quality | KSB coverage | | `/curriculum/quality/ksb-coverage` | ListChecks | `programs.build` or `cohorts.manage` |  |
| Quality | Published content | | `/curriculum/quality/content` | FileClock | `programs.build` or `cohorts.manage` or `courses.manage` |  |
| Quality | Curriculum reports | | `/curriculum/quality/reports` | ChartColumn | `reports.view` |  |
| Quality | Course approvals | | `/curriculum/approvals` | Stamp | `courses.manage` | badge `approvals` |
| Quality | Marketplace catalogue | | `/curriculum/courses` | BookOpen | `courses.manage` |  |

### Teaching (staff)

Source: `frontend/src/features/staff/nav.ts` → `teachingNav` (8 pages).

| Group | Menu item | Tab (sub-page) | Address | Icon | Who sees it | Badge and highlighting |
|---|---|---|---|---|---|---|
| (top) | Today | | `/teaching` | LayoutDashboard | `groups.teach` |  |
| (top) | My groups | | `/teaching/groups` | Users | `groups.teach` |  |
| (top) | Timetable | | `/teaching/timetable` | CalendarRange | `groups.teach` |  |
| (top) | Registers | | `/teaching/registers` | ClipboardList | `groups.teach` |  |
| (top) | Recordings | | `/teaching/recordings` | Video | `groups.teach` |  |
| (top) | Marking | | `/teaching/marking` | ClipboardCheck | `groups.teach` |  |
| (top) | Hours to approve | | `/teaching/hours` | Timer | `groups.teach` | badge `otj_pending` |
| (top) | Workshops | | `/teaching/workshops` | CalendarDays | `groups.teach` |  |

### People (staff)

Source: `frontend/src/features/staff/nav.ts` → `peopleNav` (7 pages).

| Group | Menu item | Tab (sub-page) | Address | Icon | Who sees it | Badge and highlighting |
|---|---|---|---|---|---|---|
| (top) | Home | | `/people` | LayoutDashboard | `people.view` or `people.invite` or `roles.manage` or `companies.manage` |  |
| (top) | Staff | | `/people/staff` | UserCog | `people.invite` or `roles.manage` |  |
| (top) | Learners | | `/people/learners` | Users | `people.view` |  |
| (top) | Instructors | | `/people/instructors` | School | `people.view` | badge `instructor_applications` |
| (top) | Companies | Companies | `/people/companies` | BuildingComplex | `companies.manage` |  |
|  |  | Company reports | `/people/company-reports` |  | `companies.manage` |  |
| (top) | Roles and permissions | | `/people/roles` | KeyRound | `roles.manage` |  |

### Finance (staff)

Source: `frontend/src/features/staff/nav.ts` → `financeNav` (15 pages).

| Group | Menu item | Tab (sub-page) | Address | Icon | Who sees it | Badge and highlighting |
|---|---|---|---|---|---|---|
| (top) | Overview | | `/finance` | LayoutDashboard | `finance.view` |  |
| Sales | Sales & orders | | `/finance/sales` | Receipt | `finance.view` |  |
| Sales | Monthly plans | | `/finance/monthly-plans` | CalendarClock | `finance.view` |  |
| Sales | Subscriptions & tokens | Subscriptions | `/finance/subscriptions` | CreditCard | `finance.view` |  |
|  |  | Token wallets | `/finance/wallets` |  | `finance.view` |  |
|  |  | Course bundles | `/finance/bundles` |  | `finance.view` |  |
| Sales | Pricing & promotions | Pricing | `/finance/pricing` | Tags | `finance.view` |  |
|  |  | Promotions | `/finance/promotions` |  | `finance.view` |  |
|  |  | Token pricing | `/finance/token-pricing` |  | `finance.view` |  |
| Instructors | Commissions & payouts | Commissions | `/finance/commissions` | Wallet | `finance.view` |  |
|  |  | Payouts | `/finance/payouts` |  | `payouts.manage` | badge `payout_requests` |
| Companies | Company billing | | `/finance/company-billing` | CreditCard | `finance.view` or `companies.manage` |  |
| Companies | Company packages | | `/finance/company-packages` | BuildingComplex | `companies.manage` |  |
| Companies | Refunds and departures | | `/finance/refunds` | ClipboardCheck | `companies.manage` | badge `company_cancellations_open` |
| (top) | Reports | | `/finance/reports` | ChartColumn | `finance.view` |  |

### Support (staff)

Source: `frontend/src/features/staff/nav.ts` → `supportNav` (5 pages).

| Group | Menu item | Tab (sub-page) | Address | Icon | Who sees it | Badge and highlighting |
|---|---|---|---|---|---|---|
| (top) | Overview | | `/support-desk` | LayoutGrid | `support.manage` |  |
| (top) | Tickets | | `/support-desk/tickets` | Headphones | `support.manage` | badge `tickets_open` |
| (top) | Reviews and reports | | `/support-desk/reviews` | Star | `support.manage` | badge `reports_open` |
| (top) | Messages and announcements | | `/support-desk/messages` | MessageSquare | `support.manage` |  |
| (top) | Knowledge base | | `/support-desk/help` | BookOpen | `support.manage` |  |

### Admin console (staff)

Source: `frontend/src/features/console/nav.ts` → `consoleNav` (6 pages).

| Group | Menu item | Tab (sub-page) | Address | Icon | Who sees it | Badge and highlighting |
|---|---|---|---|---|---|---|
| (top) | Overview | | `/console` | LayoutGrid | `settings.manage` or `inclusion.view` |  |
| (top) | Settings | | `/console/settings` | Settings | `settings.manage` |  |
| (top) | Integrations | | `/console/integrations` | Plug | `settings.manage` |  |
| (top) | Audit log | | `/console/audit` | ScrollText | `settings.manage` |  |
| (top) | Inclusion | Inclusion results | `/console/inclusion/results` | HeartHandshake | `inclusion.view` |  |
|  |  | Inclusion questions | `/console/inclusion/questions` |  | `inclusion.view` |  |

### Company workspace

Source: `frontend/src/features/org/nav.ts` → `businessNav` (23 pages).

| Group | Menu item | Tab (sub-page) | Address | Icon | Who sees it | Badge and highlighting |
|---|---|---|---|---|---|---|
| (top) | Overview | | `/business` | LayoutDashboard | everyone in this area |  |
| Compliance | Training matrix | | `/business/matrix` | ClipboardCheck | everyone in this area | badge `people_overdue` |
| Compliance | Requirements | | `/business/requirements` | ShieldCheck | everyone in this area |  |
| Compliance | Reports | | `/business/reports` | FileChartColumnIncreasing | everyone in this area |  |
| People | People | People | `/business/people` | Users | everyone in this area |  |
|  |  | Locations and teams | `/business/units` |  | everyone in this area |  |
|  |  | Invitations | `/business/invites` |  | company owner or admin | badge `invites_pending` |
|  |  | Inclusion results | `/business/inclusion` |  | company owner or admin |  |
| People | Course library | Course library | `/business/library` | BookOpen | everyone in this area |  |
|  |  | Assign training | `/business/assign` |  | everyone in this area |  |
| Company training | Marketplace | | `/business/marketplace` | Store | everyone in this area |  |
| Company training | Training overview | Training overview | `/business/corporate` | Briefcase | everyone in this area | badge `requests_pending` |
|  |  | Purchases | `/business/purchases` |  | everyone in this area |  |
|  |  | Refunds and changes | `/business/cancellations` |  | company owner or admin | badge `cancellations_open` |
| Company training | Seats | Course seats | `/business/seats` | Armchair | everyone in this area |  |
|  |  | Programme seats | `/business/program-seats` |  | everyone in this area | badge `swaps_waiting` |
|  |  | My team | `/business/team` |  | everyone in this area |  |
| Company training | Course packages | | `/business/packages` | Package | everyone in this area |  |
| Company training | Short-course live training | | `/business/live-bookings` | Video | everyone in this area |  |
| Company | Settings | Company settings | `/business/settings` | BuildingComplex | everyone in this area |  |
|  |  | Billing | `/business/billing` |  | company owner or admin |  |
|  |  | HR system | `/business/hr-system` |  | everyone in this area |  |
| Company | Help and support | | `/business/support` | LifeBuoy | everyone in this area |  |

### Instructor studio

Source: `frontend/src/features/studio/nav.ts` → `studioNav` (7 pages).

| Group | Menu item | Tab (sub-page) | Address | Icon | Who sees it | Badge and highlighting |
|---|---|---|---|---|---|---|
| (top) | Dashboard | | `/studio` | LayoutDashboard | everyone in this area |  |
| (top) | My courses | | `/studio/courses` | BookOpen | everyone in this area |  |
| Learners | Students | | `/studio/students` | Users | everyone in this area |  |
| Learners | Assignments | | `/studio/grading` | ClipboardCheck | everyone in this area | badge `to_mark` |
| Learners | Q&A and reviews | | `/studio/questions` | MessageSquare | everyone in this area | badge `replies` |
| Money | Sales and earnings | | `/studio/revenue` | DollarSign | approved instructors |  |
| Money | Payouts | | `/studio/payouts` | Wallet | approved instructors |  |

### Learner

Source: `frontend/src/features/learning/nav.ts` → `learnerNav` (15 pages).

| Group | Menu item | Tab (sub-page) | Address | Icon | Who sees it | Badge and highlighting |
|---|---|---|---|---|---|---|
| Learning | My learning | | `/learn` | BookOpen | everyone in this area | also lit on `/learn/:slug/record`, `/learn/:slug/sessions` |
| Learning | Browse courses | | `/courses` | Compass | hidden for company accounts (no shop) |  |
| Learning | Required training | | `/learn/required` | ClipboardCheck | company members |  |
| Learning | My live training | | `/learn/live` | Video | company members |  |
| Learning | Certificates | | `/learn/certificates` | Award | everyone in this area |  |
| Learning | Achievements | | `/learn/achievements` | Trophy | everyone in this area |  |
| Learning | Inclusion test | | `/learn/inclusion` | HeartHandshake | everyone in this area |  |
| Your account | Wishlist | | `/wishlist` | Heart | hidden for company accounts (no shop) |  |
| Your account | Purchases | Orders | `/account/orders` | ReceiptText | everyone in this area | also lit on `/checkout/review` |
|  |  | Token wallet | `/wallet` |  | everyone in this area |  |
|  |  | Unlimited plan | `/subscription` |  | everyone in this area |  |
|  |  | Course bundles | `/packages` |  | everyone in this area |  |
| Your account | Notifications | | `/notifications` | Bell | everyone in this area |  |
| Your account | Account | | `/account` | User | everyone in this area |  |
| Your account | Help and support | | `/support` | LifeBuoy | everyone in this area |  |

### Phone bottom bar, personal account

Source: `frontend/src/features/learning/nav.ts` → `bottomNav`.

| Tab | Address |
|---|---|
| Home | `/` |
| Courses | `/courses` |
| My learning | `/learn` |
| Wishlist | `/wishlist` |
| Account | `/account` |

### Phone bottom bar, company account

Source: `frontend/src/features/learning/nav.ts` → `companyBottomNav`.

| Tab | Address |
|---|---|
| Home | `/` |
| Workspace | `/business` |
| My learning | `/learn` |
| Alerts | `/notifications` |
| Account | `/account` |

### Badge counts and what a screen reader says after the number

| Area | Key | Read as |
|---|---|---|
| Staff areas | `approvals` | waiting for approval |
| Staff areas | `reports_open` | open reports |
| Staff areas | `tickets_open` | open tickets |
| Staff areas | `payout_requests` | payout requests waiting |
| Staff areas | `otj_pending` | hours waiting for approval |
| Staff areas | `seat_swaps_open` | seat swaps waiting |
| Staff areas | `company_requests_open` | company requests waiting |
| Staff areas | `company_cancellations_open` | refund requests waiting |
| Staff areas | `instructor_applications` | instructor applications waiting |
| Company | `people_overdue` | people with overdue training |
| Company | `invites_pending` | invitations not accepted yet |
| Company | `requests_pending` | training requests waiting |
| Company | `cancellations_open` | refund requests open |
| Company | `swaps_waiting` | seat swaps waiting for you |
| Studio | `to_mark` | assignments to mark |
| Studio | `replies` | questions and reviews waiting for a reply |

## 5. Old console addresses and where they went

Links to these old addresses redirect automatically, longest match first. `/console/otj` goes to
`/teaching/hours` for a tutor and to `/curriculum/hours` for a cohort manager.

| Old | New |
|---|---|
| `/console/programs` | `/curriculum/programs` |
| `/console/cohorts` | `/curriculum/cohorts` |
| `/console/courses` | `/curriculum/courses` |
| `/console/approvals` | `/curriculum/approvals` |
| `/console/certificates` | `/curriculum/certificates` |
| `/console/workshops` | `/curriculum/workshops` |
| `/console/seat-swaps` | `/curriculum/seat-swaps` |
| `/console/corporate/live` | `/curriculum/live-training` |
| `/console/teaching` | `/teaching` |
| `/console/students` | `/people/learners` |
| `/console/instructors` | `/people/instructors` |
| `/console/companies` | `/people/companies` |
| `/console/corporate/reports` | `/people/company-reports` |
| `/console/roles` | `/people/roles` |
| `/console/sales` | `/finance/sales` |
| `/console/subscriptions` | `/finance/subscriptions` |
| `/console/wallets` | `/finance/wallets` |
| `/console/packages` | `/finance/bundles` |
| `/console/pricing` | `/finance/pricing` |
| `/console/promotions` | `/finance/promotions` |
| `/console/token-pricing` | `/finance/token-pricing` |
| `/console/commissions` | `/finance/commissions` |
| `/console/payouts` | `/finance/payouts` |
| `/console/reports` | `/finance/reports` |
| `/console/corporate/cases` | `/finance/refunds` |
| `/console/corporate` | `/finance/company-packages` |
| `/console/communications` | `/support-desk/communications` |
| `/console/reviews` | `/support-desk/reviews` |
