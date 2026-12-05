# LearnHub frontend

React 19 + Vite + TypeScript, Tailwind CSS v4, Radix primitives, TanStack Query, typed API
client generated from the Django OpenAPI schema.

```
npm install
npm run dev          # http://localhost:5173 (proxies /api and /_allauth to Django on :8000)
npm run typecheck && npm run lint && npm run build
npm run gen:api      # refresh src/api/schema.d.ts after backend API changes (Django running)
npm run analyze      # dist/stats.html: what is inside each JS chunk
```

- Design tokens (colours, radius, shadows, light + dark): `src/index.css`. Change the brand there.
- Removal controls use the shared danger button colours and corner-fill hover. The danger hover gradient follows the theme and respects reduced motion.
- Components: `src/components/ui`; layouts: `src/components/layout`.
- Shared progress bars use a 12 px heading and 6 px track at every width. Keep them compact; the current-course card caps its bar at 448 px.
- Workspace styling: `src/components/layout/workspace.css`, shared by all staff areas, Business and Studio. Keep its colours on the design tokens; shared `ui-*` hooks cover cards, forms, tables, tabs and page states. Menus and dialogs use the shared `menu-surface` treatment, including portalled content.
- One folder per backend domain under `src/features`; route screens under `src/pages`.
- Every page is lazy-loaded; `/design` renders the whole design system for review.

### Theme-safe native controls

Native inputs inherit the active `color-scheme`, and `src/index.css` explicitly themes
`select` options, browser autofill and scrollbars. Keep form fields on the shared
`Input`, `Textarea` and `NativeSelect` components; do not add page-level white/black
overrides. Intentional paper-like previews (certificates and QR codes) may stay white.

## Page artwork (standing rule)

No page uses a flat background colour. Every page, and every new page in later
milestones, gets custom artwork from `src/components/art/backdrops.tsx`:
generated SVG in the theme colours (follows light/dark), placed behind the top of the
page and faded out so content stays readable. Purely decorative (`aria-hidden`).

| Area | Artwork |
|---|---|
| Home | constellation (network of learning paths) |
| Course catalogue | mosaic (floating course tiles) |
| Course page | waves in the course's category colours |
| My learning | winding path with milestones |
| Business (overview, matrix) | topographic contours |
| Business: people, invitations | org chart (linked nodes) |
| Business: locations & teams | floor plan with map pins |
| Business: reports | chart grid (faint bars, lines, donuts) |
| Business: requirements / library, assign / billing / settings | checklist / mosaic / ribbons / dials |
| Instructor studio, design page | blueprint grid |
| Studio: course curriculum builder | storyboard (film strip with sketched frames) |
| Studio: sales & earnings, payouts | coins (coin stacks beside rising bars) |
| Admin console (dashboard, audit log) | circuit traces |
| Console: approvals | stamp (approval seal over pages) |
| Console: courses / instructors, students / money pages / reports | mosaic / org chart / coins / chart grid |
| Console: reviews, communications / certificates / companies / settings | bubbles / guilloche / contours / dials |
| Sign-in pages | aurora |
| Empty / not found | orbit |
| Player: lesson pages (reading, link, live, quiz, assignment) | notebook (ruled page, pencil marks) |
| Player: video not uploaded yet | aurora on dark |
| Player: tabs under the lesson | orbit |
| Certificates, public verification | guilloche (security-print rosettes) |
| Achievements | honeycomb of badges |
| Required training | checklist on a clipboard |
| Notifications | signal rings from a bell |
| Settings | control dials |
| Help & support | conversation bubbles |
| Course finished (dialog) | confetti |
| Token wallet, buy tokens, payment result | coins |
| Unlimited plan, course bundles, review your order, orders | ribbons |
| Business: company training, packages, seats | seats |
| Business and learner: live training | timetable |
| Privacy policy and terms of use | folio |
| Business: HR system (Breathe HR) | handover |
| Business: purchases, refunds and changes | ribbons |
| Console: token pricing, token wallets / packages | coins / ribbons |
| Console: company training / live training / refunds and departures | seats / timetable / ribbons |
| Console: programs and a program (M18) | curriculum (module bands holding week blocks) |
| Console: a cohort / staff roles (M18) | timetable / orgchart |
| Staff areas (M28) default: Curriculum / Teaching / People / Finance / Support / Admin console | curriculum / timetable / orgchart / coins / bubbles / circuit |
| Public help centre and articles (`/help`, M35) | bubbles (drawn by the page: the public layout has no art) |
| Unsubscribe from intake emails (`/interest/unsubscribe`, M37) | signal (drawn by the page) |

These pages sit inside a layout that already draws the route's artwork, so they never
render their own `<Backdrop>` (that doubled the shapes on the B2C pages until 2026-11-15).

Every route also names its browser tab with `handle: { title }`; `SiteRoot` applies it
("Title · LearnHub"), and a page may set a more specific one (the course page uses the
course name).

Pages choose their artwork in the route: `handle: { art: 'guilloche' }` (read by
`LearnerLayout` and `WorkspaceLayout` through `lib/page-art.ts`; the area's default
applies otherwise). Keep shapes to the right half: the left side holds the
sidebar and page titles.

New page: pick the area's variant with `<Backdrop variant="..." />` inside a
`relative isolate` wrapper, or add a new variant to the same file in the same style.

## Spacing, type and layering (standing rule, 2026-12-02)

One scale, so pages look like one product. Most of it comes from the shared components (`PageHeader`, `Card`,
`CardHeader`/`CardBody`, `StatCard`, `EmptyState`, `DialogContent`); a page only adds the gaps between them.

* **Rhythm:**
  * `PageHeader` drops its own `mb-6` when it is a direct child of a `grid` (the grid's gap spaces it), so the space
    under a title is always 24 px.
  * `PageHeader` (it has its own `mb-6`), then the page's sections in `grid gap-6`.
  * Stat rows and card grids use `gap-4`.
  * Inside a card: `CardHeader` + `CardBody` (`px-5 pt-5` / `p-5`). Never stack `mt-*` chains where a `grid gap-*`
    works.
  * List rows: `px-4 py-3` (or `p-3` for compact tiles) with `gap-3` between the icon, text and actions.
  * Form fields: `grid gap-4`; a field's label and hint come from `Field`.
* **Spacing steps:** 0.5, 1, 1.5, 2, 3, 4, 5, 6, 8 (and 10 or 12 only for page-level breathing room). 2.5 and 3.5 only
  to line text up with an icon.
* **Type:**

  | Use | Style |
  |---|---|
  | Page title | `PageHeader` |
  | Section title | `CardHeader` (15 px semibold) or `text-base font-semibold` |
  | Body | `text-sm` |
  | Secondary | `text-[13px] text-muted` |
  | Captions and meta | `text-xs text-muted` or `text-xs text-subtle` |
  | Badges and counters only | `text-[11px]` |

  * No other pixel sizes (12.5, 12, 10).
  * Labels are sentence case. No tracked capitals, unless the approved mockup shows them for that element.
* **Corners and shadows:**
  * A card is `rounded-lg shadow-sm`.
  * Tiles and inputs inside a card are `rounded-md`, or `rounded-lg` for bordered tiles.
  * Modals and floating cards are `rounded-xl shadow-lg`.
  * Pills and avatars are `rounded-full`.
  * Nothing in the page flow gets `shadow-md` or `shadow-lg`.
* **Layers:**
  * Page content: z 0–10 (a sticky table head or in-page bar is `z-10`, with a solid or blurred background).
  * Sticky headers: `z-30`/`z-40`.
  * Everything floating: menus, popovers, tooltips, modals and toasts all portal and use `z-50`.
  * Never position something fixed over the header or the phone bottom bar.
* **Motion:**
  * Hover and press: 150 ms.
  * Opening, revealing and switching tabs: 200–250 ms.
  * Bars and rings filling: 300 ms.
  * Every transition or animation that moves or resizes has a `motion-reduce:` opt-out (the global rule in
    `index.css` is the safety net, not the plan).
  * Only cards that are links lift or change on hover. Static cards don't.
* **Small screens:**
  * Every flex child that holds text gets `min-w-0`; long strings are cut with an ellipsis or wrap with
    `break-words`.
  * Tables sit in an `overflow-x-auto` wrapper inside their card.
  * Tap targets are at least 40 px (`size-10`, or `h-10` on phones).
  * Nothing has a fixed width over 340 px without `max-w-full`.
* **Dialog footers:** `flex flex-wrap justify-end gap-2`, Cancel (`secondary`) before the main action. Inside a
  form the footer is the form's last row (the form's `gap-4` spaces it).

## Modals and menus (standing rule, 2026-12-02)

No side panels. Nothing slides in from the edge of the screen.

* **Forms and details open in a centred modal:** `<DialogContent size="sm|md|lg|xl">` (440, 640, 800 or 1000 px;
  on a phone, the full width less 12 px each side).
  * The title bar stays put and the body scrolls inside it.
  * The body has its own padding (`px-5 py-5 sm:px-6`), so the content inside adds none.
  * A dialog that pins a list with a footer passes `bodyClassName` (for example the question-bank picker).
  * `DetailSheet` (console) is the `lg` modal; the name is kept so its pages didn't change.
* **The phone navigation is a pop-up menu** (`MenuPanel`): a card that grows from the menu button at the top left.
* **Small choices use a drop-down menu** (`components/ui/menu.tsx`) or a popover, not a dialog.
* **Motion:** modals pop in (160 ms) and fade out (120 ms); menus scale in from their corner (150 ms); the backdrop
  fades in. All of it is switched off by "reduce motion".
* **Inside a console detail modal** (`features/console/ui.tsx`):
  * group the content with `DetailSection` (a titled block);
  * put the buttons in `DetailActions` at the foot, with risky actions (archive, suspend, delete) set apart on the right;
  * a list with selectable rows shows `BulkBar` ("N selected", the actions, "Clear selection").
* **Filter pills use `FilterChips`** (`components/ui/filter-chips.tsx`), never a hand-written button row.
* **A figure that has a list behind it takes `StatCard to=…`.** The whole card is the link.
* **Staff area homes** (`features/staff/hub.tsx`) all have the same shape:
  * the page header and the main action;
  * a row of figures;
  * "Needs attention" in the main column, and a "Go to" list of the area's pages on the right (one column on a phone).
* **Buttons name their action** ("Save offer", "Approve request", "Move seat"), never a bare "Save", "Approve" or
  "Edit". The toast repeats the same verb.
* **Product name and spelling:**
  * The product name comes from the platform settings, never the literal "LearnHub", because the product is sold
    to other providers.
  * Write "programme" (British spelling) in UI text, and "log in" rather than "sign in".

## Page width (standing rule, 2026-11-28)

Every layout and full-width page section uses the `page-width` class (`src/index.css`): the full width on
phones and tablets, **90% of the available width from 1024 px up**, centred. Don't add `max-w-7xl`,
`max-w-[1400px]` or other page caps; keep the layout's own side padding (`px-4 sm:px-6`). Narrow content
inside a page (a form, a dialog, long reading text) may still set its own `max-w-*`.

## Motion (standing rule)

Subtle, 150–300 ms, and switched off for people who choose "reduce motion".

- **Page changes**: every `Link`, `NavLink` and `useNavigate` comes from `@/lib/router`,
  which turns on the browser's View Transitions. The page fades out and the next fades in
  rising 8px; header, sidebar and bottom bar stay still (`vt-header`, `vt-sidebar`,
  `vt-bottom-nav`). A course card's cover and title morph into the course page.
- **Loading**: skeletons everywhere; real content cross-fades in (`animate-reveal`).
- **Lists**: wrap cards / rows / sections in `stagger` so they appear 40 ms apart.
- **Numbers and charts**: `CountUp`, `Ring`, `Progress` and the compliance bars count up
  or fill when they scroll into view (`lib/motion.ts`).
- **Micro-interactions**: buttons press in, tab underline slides, menus / dialogs /
  tooltips open and close smoothly, the wishlist heart pops, the cart icon bounces when a
  course is added (`emit('cart:added')`).

New pages follow the same rules: import links from `@/lib/router`, add `stagger` to
lists, `animate-reveal` to content that replaces a skeleton.

## Navigation (standing rule)

Each area has **one navigation list**. The sidebar, phone bottom bar, Account-page shortcuts, search and badges are all generated from it, so they can't drift apart.

| Area | List |
|---|---|
| Curriculum, Teaching, People, Finance, Support (M28) | `features/staff/nav.ts` |
| Admin console (settings, audit, inclusion) | `features/console/nav.ts` |
| Business | `features/org/nav.ts` |
| Studio | `features/studio/nav.ts` |
| Learner | `features/learning/nav.ts` (also `bottomNav`) |

* **A new page gets a link by adding a leaf to its area's list.** Don't hand-write links in a layout. A leaf has:
  * `to`, `label`, `Icon`;
  * who can see it: `perm` (any of the listed staff permissions), `admin` (company owner or admin), `company` (company members);
  * `match` (extra path patterns that highlight it);
  * `count` (a key from the area's `nav-counts` endpoint);
  * `keywords` (extra words for search).
* **Staff areas (M28):** one area per job, registered in `lib/areas.ts` (menus, artwork) and `lib/area-entry.ts` (who may enter, small enough for the main bundle). An area is open to someone when they can see at least one page of its menu; the two lists are checked against each other in development. All six share `pages/staff/StaffAreaShell.tsx` and one search. Routes are in `app/staff-routes.tsx`; old `/console/...` addresses redirect to the page's new home (`movedFromConsole`). A new staff page: add its leaf to the area's menu, its route to `staff-routes.tsx`, and its permission to the area's `enter` list if it is new.
* `visibleNav(list, useNavWho())` filters the list. Hiding is only for comfort: the backend still refuses on its own.
* An entry with `children` is one sidebar item. Its pages show as a tab strip (`NavTabs`) at the top of the page, and their URLs stay the same. The sidebar badge is the total of its tabs.
* `WorkspaceLayout` takes the filtered groups. It provides:
  * folding groups and an icon-only mode (both remembered in `localStorage` per area);
  * the "Switch to" menu (`WorkspaceSwitcher`);
  * the skip link;
  * breadcrumbs on pages below a menu entry.
* **Page names:** call `usePageName(name, trail?)` once a record has loaded (for example the person's name). `SiteRoot` builds the tab title as "Name · Area · LearnHub", announces the page to screen readers and moves focus to `<main>`. Never set `document.title` by hand.
* **Back links:** use `<BackLink fallback="/parent" />`. It returns to the previous page in the app, keeping scroll and filters, and falls back to the parent when the page was opened directly.
* **Search and jump:** `JumpSearch` (`components/search/`) takes a `results(q)` hook that returns groups of `{label, detail, to, Icon}`. Each area's wrapper (`ConsoleSearch`, `BusinessSearch`, `StudioSearch`) mixes:
  * matching pages (`matchPages`);
  * records;
  * work waiting (from the counts);
  * recent pages (`useRecentPages`, stored per person and area in `localStorage`).

  Ctrl K / ⌘K or "/" focuses the box. On phones it opens full screen. Only one box per page listens (`shortcut`).
* **New routes:** declare page components with `named(() => import(…), 'Name')` from `@/lib/preload`, not `React.lazy`. Links then load the page's chunk when pointed at or focused.
  * To warm its data as well, give the route `handle: { prefetch: (params) => … }`, calling a `prefetchX` built from the same `queryOptions` as the page's hook (see `prefetchCourse` in `features/catalog/api.ts`). If the key doesn't match exactly, the page fetches twice.
* **List filters:** a list's search box and filter selects use `useUrlState(key, default)` from `@/lib/url-state` instead of `useState`, so Back, refresh and shared links keep them.
  * Keep the debounce on the value it returns.
  * Use short keys (`q`, `status`) and never reuse a key the page already reads for something else.
  * Prefix keys for a second list mounted on the same page (`history_q`).
  * Fixed options: pass `{ allowed: [...] }`, so an odd value from an old link falls back to the default.
  * Tabs whose filters mean nothing on the next tab: `useTabParam(TABS, fallback, { clear: ['q', 'status'] })`.
* **Unsaved edits:** a page-level form calls `useUnsavedChanges(dirty && !save.isPending)` from `@/lib/unsaved`. One prompt in `SiteRoot` asks "Leave without saving?" before leaving the page; the browser asks on reload.
  * Never add another `useBlocker`: React Router supports only one.
  * If the form moves on after saving, call the returned `release()` first.
  * Pass `{ query: true }` when picking another item changes only the `?query` (curriculum lessons, the marking queue).
  * Forms in modals don't need it.
  * Leave the app with `leavePage(url)` (same file), never `window.location.assign`: Stripe checkout, billing portals, downloads and sign-out must not trigger the browser's "Leave site?".
* **"Needs attention":** `waitingFor(visibleNav(list, who), counts)` (`lib/nav.ts`) lists the work behind an area's badge counts, with a link to each page this person can open. The console and company dashboards show the keys listed in their `WAITING` map: when you add a count, add its wording there.

## Learning area (M2)

* `/learn/:slug/lecture/:key` is the full-screen player (`pages/learn/`): curriculum
  sidebar (a "Course content" modal on phones), one stage per lecture kind, tabs for overview, notes,
  Q&A, announcements and review. `/learn/:slug` resumes; `/learn/:slug/qa/:id` and
  `/learn/:slug/announcements/:id` are the notification links.
* Video: Bunny iframe + player.js (loaded on the first video only). Real playing time is
  sent every 30 s and on pause/leave (`keepalive`), and the playhead resumes. A video
  without an upload shows a placeholder that can be completed by hand.
* Quizzes: one question at a time, timer with auto-submit, drafts kept in
  sessionStorage, review after submitting (when the quiz allows it). The view follows
  the attempt's status, never a local flag.
* Assignments: text, https link and files (straight to Azure with a write-only link,
  progress bar, up to 5).
* Certificates (`/learn/certificates`), public `/verify/:code`, achievements,
  required training (per company), notifications (bell polls once a minute), settings
  and support tickets.
* E2E: `tools/e2e_m2.js` (harness) walks a course with every lecture kind end to end.
