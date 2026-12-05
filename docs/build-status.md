# Build status

Maintained by Claude Code (`/status`) and read by the planner session. Newest milestone first.

## One footer across every route (2026-12-05)

- Moved the shared London footer into `SiteRoot`, so public pages, learner pages, authentication, invitations, company setup, business, instructor and staff workspaces, the course player, not-found pages and maintenance all inherit the same footer. Removed the old login-only footer and the public layout's duplicate renderer.
- Kept the shared footer outside each page's main content and workspace sidebar, at the full viewport width. Public-layout route metadata preserves clearance for the learner's fixed mobile navigation. The footer stays mounted when navigating between layouts.
- Verified: TypeScript, production build and oxlint pass. Isolated browser checks of 13 routes plus maintenance pass at 390 and 1440 px in light and dark modes: one footer per page, matching content/styles, no horizontal overflow or runtime errors, mobile navigation clearance and the same footer instance across navigation. API fixtures stayed in the browser; no backend writes. Screenshots: `shots/footer-all-*.png`.

## Consistent public footer (2026-12-05)

- Removed the Plans & Pricing footer overrides so all pages using the shared public layout, including learner pages, use the same London background, glass panel, typography, spacing and responsive layout.
- Verified: TypeScript and production build pass. Browser comparisons of Home, Plans, Courses, Help, Privacy, Terms and Verify confirm identical footer styles at 320, 390, 768 and 1440 px in light and dark modes, with one footer per page and no horizontal overflow. Screenshots: `shots/footer-unified-*.png`.

## Shared London footer background (2026-12-05)

- Replaced the public footer's study image with the existing new London artwork across public pages. Retained the glass panel and links, plus the compact Plans & Pricing layout and its theme overlays. The Plans footer now uses the shared image element instead of a separate CSS image.
- Verified: TypeScript and production build pass. Browser checks of Home and Plans at 390 and 1440 px in light and dark modes confirm the new image loads, remains visible and causes no horizontal overflow. Screenshots: `shots/footer-london-*.png`.

## Workspace header alignment (2026-12-05)

- Gave the shared workspace header and main content the same responsive width and side gutters. The header now lines up with page titles and cards, retaining the existing desktop content width.
- Verified: TypeScript passes. Isolated browser checks of Finance pass at 390, 768, 1024, 1440 and 2298 px and with the sidebar collapsed: matching left/right edges, no horizontal overflow or runtime errors. API fixtures stayed in the local browser harness; no backend writes. Screenshots: `shots/workspace-alignment/`.

## Sign-in service availability (2026-12-05)

- Diagnosed the organisation login's generic error as an HTTP 502: Vite was running but Django was stopped. Started the existing backend on port 8000; health, readiness (database/cache) and allauth configuration return HTTP 200 through the frontend proxy.
- Auth requests now display clear messages for unavailable services and failed connections. Existing allauth validation messages remain intact, and the form keeps entered values for retry.
- Verified: TypeScript and production build pass. `node tools/harness/auth_errors.js` passes browser checks for empty 502 responses, HTML 503 responses, connection failures and normal password errors, including retained inputs and enabled retry. All browser API requests are intercepted; no real credentials or database writes are involved. No migrations.

## Full-width course continuation bar (2026-12-05)

- Moved the sidebar's resume card above the learner content as a full-width bar, visible on phones too. Added a play icon, the last lesson and course title, real course progress and a prominent Continue learning action using the existing resume destination.
- Theme colours, compact mobile layout, long-title truncation and reduced motion follow existing conventions. Keyboard focus changes the bar and action colours to respect the site's focus styling.
- Verified: TypeScript, oxlint and production build pass. Isolated browser checks of the real layout pass at 320, 390, 768, 1024 and 1440 px in light/dark, including long titles, missing lesson title, no resumable course and keyboard navigation. No horizontal overflow or component runtime errors. Screenshots: `shots/continue-bar-*.png`. Browser fixtures stayed in the local harness; no backend writes.

## Removal button styling and course row alignment (2026-12-05)

- Unified removal buttons and icon controls on the theme's danger colours, including cart, wishlist, forms and management screens. Danger buttons share the existing corner-fill hover with a red gradient that keeps text readable in both themes; disabled/loading states and reduced motion are respected.
- Aligned cart and wishlist thumbnails with the full content and action height, and used consistent action spacing while preserving the catalogue row layout.
- Verified: TypeScript, oxlint, production build and whitespace checks pass. Isolated browser previews of the real cart and wishlist pages pass at 320, 390, 640, 768, 1024 and 1440 px in light/dark, with aligned image/action bottoms, no overflow or runtime errors. Hover, keyboard focus, disabled/loading states and reduced motion checked. Fixture data stayed in the local browser harness; screenshots: `shots/remove-*.png`.

## Certificate preview spacing (2026-12-05)

- Separated the seal and platform name from the certificate heading, balanced the text and footer spacing, scaled the classic frame with the paper, and bounded signature images. Long template wording uses smaller type and two-line wrapping.
- Added a themed preview surround and a full-width PDF button. The certificate management grid now allows the table column to shrink without pushing the preview off screen.
- Verified: TypeScript, oxlint and production build pass. Isolated browser previews of the real certificate page pass at 320, 390, 768, 1280 and 1440 px in light/dark, with no horizontal overflow, seal/title collision or runtime errors. Classic, modern and minimal previews also pass with maximum-length template text; empty state and PDF links checked. Fixture data stayed in the local browser harness. Screenshots: `shots/certificate-*.png`.

## Compact learning progress (2026-12-04)

- Replaced width-scaled progress labels and tracks with consistent 12 px text and 6 px tracks. Reduced the current-course thumbnail, heading, button and spacing, and capped its progress bar at 448 px.
- Verified: TypeScript, oxlint and production build pass. Isolated browser previews of the real learning page with fixture query data pass at 320, 390, 768, 1024, 1440 and 1920 px without horizontal overflow or page errors. Reviewed desktop, mobile and dark mobile screenshots in `shots/compact-progress-*.png`.

## Company setup centring and header logo (2026-12-04)

- Centred the complete setup heading and form in a single 672 px column, vertically centred when viewport height permits. Replaced the setup header's text fallback with the same graphic logo used in the marketplace header.
- Verified: TypeScript and oxlint pass. Browser checks confirm horizontal/vertical centring, loaded logo and no horizontal overflow for steps 1 and 5 at 320, 390, 1024 and 1440 px, plus a dark mobile preview. No company writes were made. Screenshots: `shots/company-centred-*.png`.

## Email confirmation matches login (2026-12-04)

- Replaced the email-confirmation page's split showcase layout with the shared login shell: centred glass card, aurora artwork, login typography and pill buttons. Added themed status icons and readable pending feedback for confirmation, success, expired-link and already-signed-in states.
- Existing confirmation submission, invitation continuation, login fallback and company/learner destinations are preserved.
- Verified: TypeScript, oxlint, production build and whitespace checks pass. Browser checks cover light/dark at 320, 390 and 1440 px, pending and result states, expired links, signed-in fallback, invitations and company continuation with no page errors. Confirmation POSTs and identity responses were intercepted; no real accounts were changed. Screenshots: `shots/verify-email-*.png`.

## Public header declutter (2026-12-04)

- Currency menus now cap their height at 288 px (or the available viewport space) with internal scrolling. The thin scrollbar uses a translucent theme-aware thumb and transparent track to match the glass surface. Verified real currency-list overflow and wheel scrolling on the hero, scrolled light/dark views and mobile; TypeScript and oxlint pass. Screenshots: `shots/currency-menu-*.png`.
- Reduced signed-in header actions to search, cart, notifications and the account avatar. Moved workspace switching, currency and appearance into account submenus; visitors get a single display-preferences menu. Added space between the remaining actions.
- Reused existing workspace targets, currency persistence and theme controls. Workspace and setup headers retain their full account trigger.
- Verified: TypeScript, oxlint and production build pass. Isolated Playwright checks cover signed-in and guest layouts at 320, 390, 768, 1024 and 1440 px, submenu keyboard access, currency selection, dark appearance, search and horizontal overflow, with no page errors. API responses and preference writes were intercepted. Screenshots: `shots/header-{signed-in,guest}-*.png`.

## System-wide petrol and mint identity (2026-12-04)

- Promoted the new identity to global light/dark tokens, including surfaces, borders, text, primary actions, workspace navigation, charts, shadows and browser theme colour. Removed duplicate homepage/login palettes so portalled menus and other routes inherit the same identity.
- Replaced hard-coded purple in authentication artwork, course fallback gradients, approval video previews, company colour-picker defaults, lesson code blocks and the SVG favicon. Updated certificate defaults in the frontend and backend to petrol/mint, then regenerated the API types from the local OpenAPI export. Custom company and certificate colours remain supported.
- Verified: TypeScript/production build, oxlint, whitespace checks and static colour audit. Loaded design, signup, login, catalogue, plans and password-reset screens in light/dark at 1440 and 360 px; no rendered purple, horizontal overflow or runtime errors. Portal selection colours match the global theme. Primary-button, active-sidebar and soft-panel text contrast exceeds 4.5:1 in both themes.
- Backend checks confirmed certificate service/schema defaults agree and custom colours are preserved, with database access explicitly blocked. Python syntax passes; ruff is unavailable in the environment. Screenshots: `shots/identity-*`.

## Login reference redesign (2026-12-04)

- Added a centred glass sign-in card, two-line welcome heading, aurora background, icon fields and pill-shaped button, following the supplied reference and the homepage petrol/mint identity in light and dark mode. MFA uses the same new login shell.
- The button moves within its track with a mouse while either field is empty, centres when both are filled, and stays still for keyboard focus, touch and reduced motion. Existing audience selection, social providers, registration settings, account switching and redirects remain connected to the existing authentication hooks.
- Verified: TypeScript/production build and oxlint pass. Browser checks cover light/dark at 360, 390, 768 and 1366 px without horizontal overflow; pointer interaction, password visibility, keyboard submission, error rendering, organisation/next links, MFA/back and touch/reduced-motion behaviour pass with no page errors. Authentication POST responses were intercepted for UI checks; no real sign-in or account changes were made. Screenshots: `shots/login-{light,dark}-{desktop,mobile}.png`.

## Homepage alignment and consistent cards (2026-12-04)

- Unified the header, hero content, sections, subscription panel, signup banner and footer on the same responsive content width and side margins.
- Shared section heading sizes and panel padding; aligned course titles and prices within each row, allowed metadata to wrap, and matched loading cards to the homepage card styling.
- Verified: production build (including TypeScript), oxlint and `git diff --check` pass. Read-only browser checks pass at 320, 390, 727, 1024, 1440 and 1920 px in light and dark mode: matching content edges, no horizontal overflow, consistent headings and card rows. Animated scrolling and catalogue navigation pass without runtime errors.

## M40 Private intakes for businesses (2026-12-03; tests written, not run)

Brief `docs/milestones/M40-private-intakes.md`, plan `docs/features/live-intakes-v1/plan.md` (L5, L9).
Defaults built and listed for the client: questions 63 to 65 in `docs/client-questions.md`.

**Built**
- **Data (three migrations, add only; not yet run on dev).**
  - `corporate 0024`: `IntakeRequest`, and the order status `quote` (a choices change, no SQL).
  - `corporate 0025`: company-only RLS, and a composite key to the seat order.
  - `engagement 0021` (insert only): `intake_requested`, `intake_quote_answered`, `intake_quoted`,
    `intake_request_refused`.
- **Company (Business > Seats > Your own intakes, owners and admins).**
  - Ask for a live programme or module, with seats, the earliest start, and the days and times that suit.
  - See the quote. Accept it and pay by card (Stripe Checkout) or by Stripe invoice. Decline (with a confirm
    step), or withdraw a request before it is quoted.
  - The dashboard's "Request your own intake" button now opens this page.
- **Staff (Curriculum > Private intakes, `companies.manage`, with a nav count).**
  - Build the private intake: a cohort with `private_org`, capacity = seats, never announced. Building also
    needs `cohorts.manage`.
  - Quote a total or a per-seat price, valid until a date before the start. Re-quoting is allowed until
    the company answers.
  - "Not possible", with a reason the company sees.
- **Payment.**
  - Card: the existing `program_seats` webhook.
  - Invoice: `invoice.paid` with kind `private_intake`.
  - Both end in the new `program_seats.settle`, which also marks the request paid.
  - Once paid, the seats work like any others: allocate, weekly slots, swaps, M38 refunds.

**Reviewer findings (all fixed)**
- *High:* the company could book its own private intake at list price through the normal seat order,
  skipping the quote. Private intakes are now left out of the seat catalogue, and the draft refuses them
  (`private_intake`).
- *High:* a paid invoice that matched no order was only logged.
  - It now raises, so the webhook stores it for staff.
  - The invoice is sent after the acceptance commits. Every Stripe step is keyed on the request and order,
    so a retry never makes a second invoice or line.
  - If Stripe fails, the company page offers "Send the invoice".
- *Medium:* accepting a quote that staff had changed meanwhile. Accept now carries `quoted_at` and refuses a
  newer quote (`quote_changed`).
- *Medium:* an M38 cancel or move of a private intake left its unpaid quote payable. Quote orders' checkouts
  are now closed and the request ends (invoice voided).
- *Medium:* decline and withdraw left the empty private intake open. Every ending before payment now cancels it
  when nobody is on it and no paid seats point at it.
- *Medium:* an invoice id could be stored as the payment reference. Now empty, so a refund goes to staff
  by hand.
- *Low (fixed):*
  - a card payment for a closed (expired) quote order raises;
  - each row uses its own currency exponent;
  - the "Confirming your payment" polling stops after a minute;
  - the console tabs no longer flash the other tab's list.
- *Low (kept):* the `?open=` in the staff notification link isn't read yet. The page still opens.
- *Tests:* two tests that would have failed as written are fixed (an `assertRaises`, and unique intake names).

**Verified**
- ruff, `ruff format --check`, `makemigrations --check` and `manage.py check` clean.
- `gen:api`, `tsc -b`, oxlint and `vite build` pass. Main chunk 225.5 kB (+0.7 kB: the new menu entries).
- Tests written, not run: `apps/corporate/tests/test_private_intakes.py`, 13 tests.
- Not checked: no screenshots, no E2E.

**For the user:** run `corporate 0024`, `corporate 0025` and `engagement 0021` on dev. Until then the new pages
fail on dev (the table doesn't exist yet).

**Labels for the E2E rewrite:**
- "Your own intakes", "Request your own intake", "Send request", "Accept quote", "Accept and pay",
  "Accept and send invoice", "Decline quote", "Send the invoice";
- "Private intakes", "Build intake", "Send quote", "New quote", "Not possible".


## M39 Add a live seat (upgrade) (2026-12-03; tests written, not run)

Brief `docs/milestones/M39-add-live-seat.md`, plan `docs/features/live-intakes-v1/plan.md` (L3, L8, Q-L5).
Defaults built and listed for the client: questions 58 to 62 in `docs/client-questions.md`.

**Built**
- **Data (two migrations, add only; not yet run on dev).**
  - `commerce 0014`: `ProgramOffer.upgrade_tier` (live offers only) and `OrderItem.is_upgrade`.
  - `engagement 0020` (insert only): the `upgrade_paid_without_access` staff message.
- **Selling.**
  - `programs.upgradable()`: the learner's own access covers the offer's scope and they aren't in an intake.
  - Checkout charges the upgrade price, in full only, and marks the line.
  - Payment places the learner on their existing enrolment, so progress, source and owned modules stay.
  - The intake's booking window and weekly slot rules still apply (Q-L5).
  - The course page API gives each live offer an `upgrade_price` for viewers who qualify.
- **Refunds.**
  - A learner refund or an M38 intake cancel of an upgrade returns the upgrade price.
  - It ends only the live place, and that intake's future workshop places go back.
  - Recorded access stays.
- **Screens.**
  - Console › programme › Offers: "Upgrade price for recorded learners" on live offers, also shown in the table.
  - Course page buy box: "Add a live seat", the upgrade price with the full price struck through, "Your progress
    so far is kept", and the "Add my live seat" button.

**Reviewer findings**
- *Fixed (high):* the tests could not run. The buying tests' set-up moved into a `BuyingSetup` mixin, so nothing
  runs twice.
- *Fixed (high, money):* an upgrade paid after the recorded access ended bought the whole scope at the upgrade
  price.
  - It now gives nothing, and finance staff are told to refund it.
  - A recorded line can't be refunded while an upgrade payment for the same programme is open.
- *Fixed (medium-high):* refunding an upgrade could end a live place another paid line still pays for. It now goes
  to staff in that case.
  - A second live checkout closes the first one, so two live places can't both be paid.
  - If the first was paid a moment ago, the second checkout is refused.
- *Fixed (medium):* an upgrade refund now frees that intake's future workshop places. Programme-wide workshops stay
  booked (`live.cancel_cohort_bookings`).
- *For the client (medium):* a whole-programme owner can upgrade through a module's live offer, which makes the
  whole programme live (client question 62).
- *Fixed (low-medium):* an upgrade tier switched off later no longer blocks editing the offer.
- *Fixed (low):*
  - the upgrade price must be lower than the live price;
  - the "Add a live seat" heading follows the chosen offer;
  - refunds also refresh the player and live lists.
- *Kept (low):* a learner still paying monthly sees the "paying monthly" note, not the upgrade.

**Verified**
- ruff and `ruff format --check` clean; `makemigrations --check` and `manage.py check` clean.
- `gen:api`, `tsc -b`, oxlint and `vite build` pass (main chunk 224.8 kB, unchanged).
- Tests written, not run: `apps/commerce/tests/test_program_upgrade.py`, 11 tests.

**The user's answers (2026-12-03)** to client questions 58 to 62: the defaults for 58 to 61 stand. For 62, a
whole-programme owner can make one module live.
- `learning 0017` adds `Enrollment.live_modules`: NULL means everything they have is live; a list means those
  modules only.
- A live module line sets or extends the list; a whole-programme live line clears it.
- Live sessions (`_owned_session_keys`), the tutor's register (`session_members`) and the player's join link follow
  the list.
- Refunding a module upgrade takes that module out, and ends the place when it was the last one.
- The course page shows "Module A live in a cohort, the rest recorded" and still offers the other modules, or the
  whole programme, live.
- Test: `test_a_whole_programme_owner_makes_one_module_live`.

**Migrations:** `commerce 0014` and `engagement 0020` were run on dev on 2026-12-03 with the user's agreement.
`learning 0017` (one nullable column) was run on dev on 2026-12-03 with the user's agreement.

**Labels changed for the E2E rewrite:** "Add a live seat", "Add my live seat", "Upgrade price for recorded learners",
"No upgrade price".

## M38 Weekly slots, moving intake and the minimum (2026-12-03; tests written, not run, per the user)

Brief `docs/milestones/M38-slots-move-minimum.md`, plan `docs/features/live-intakes-v1/plan.md` (L1, L2, L6, L7;
Q-L1 and Q-L4 answered on 2026-12-03).

**Built**
- **Data (WP1, add only; four migrations, not yet run on dev).**
  - `delivery 0011`: `Cohort.slots_asked_at`, `minimum_decision`, `minimum_decided_at`, `minimum_decided_by`, `moved_to`,
    `refund_issues` (the bookings still to refund after a cancel, with the reason).
  - `commerce 0013`: `OrderItem.group` (the slot chosen at checkout).
  - `corporate 0023`: `ProgramSeatLine.refunded_at`, `refund_ref`.
  - `engagement 0019` (insert only): `intake_choose_slot`, `intake_choose_slot_company`, `intake_slot_given`,
    `intake_moved`, `intake_cancelled`, `intake_below_minimum`, `intake_paid_after_cancel`.
- **Choosing the slot (WP2).** `apps/corporate/live_intakes.py` (new) does the work; corporate sits above both kinds of
  booking.
  - Checkout needs a slot once the intake's groups are set (`choose_slot`, `slot_full`, `bad_slot`). An intake with no
    groups yet books without one (`no_slots_yet` if one is sent). Payment places the learner in the chosen group, or the
    one with most room if it filled meanwhile.
  - Learner: `GET/POST /api/v1/corporate/intakes/programs/{id}` (`/slot`, `/move`). Change the slot until the intake
    starts.
  - Company (Q-L4): `GET/POST /api/v1/corporate/program-seats/slots`. The admin picks for each named person; managers
    see their own people, read only.
  - Staff: `GET /console/program-cohorts/{id}/live` and `POST .../ask-slots`. Asking again the same day tells nobody
    twice; the next day it reminds them. The counts are of messages actually sent.
  - Daily `corporate.place_due_slots` (06:11): after the slot deadline, up to and including the start day, anyone
    without a slot gets the group with most room and is told. Every group full: cohort managers are told, with a link to
    the intake (`/curriculum/cohorts/{id}`; the old link pointed to a page that doesn't exist).
- **Moving intake (WP3).** A personal learner moves to a later announced intake with room, free, until their own
  intake's booking closes. The order line follows them.
- **The minimum (WP4).**
  - Daily `corporate.intake_minimum_due` (07:13) tells staff holding `cohorts.manage` once per intake.
  - `POST .../minimum-decision`:
    - **run**;
    - **move everyone** (seat lines and order lines follow; placed at once if the target's slot deadline has passed,
      else they wait to choose; company learners are told their company chooses, and their admins are asked);
    - **cancel and refund** (needs `finance.manage` as well).
  - Cancelling records the decision, closes open Stripe checkout pages for the intake, then a task
    (`corporate.refund_cancelled_intake`) refunds one booking at a time, each in its own transaction:
    - one-off payments refund the line;
    - monthly plans refund every payment (an invoice reference is resolved to its payment intent) and the plan is
      cancelled;
    - company lines refund the line, release the seats, free seats held for invites and cancel open swaps.
    - A place that shares its access with other purchases, or has no Stripe payment, goes to the to-do list with the
      reason. So does a Stripe failure.
  - `POST .../refunded-by-hand` (`finance.manage`): records a refund made outside the app and ends the place.
  - A payment that lands after a move follows the learners to the new intake. One that lands after a cancel is kept,
    listed to refund, and staff are told (personal checkout and company seat orders).
- **Screens (WP5).**
  - Course page buy box: a weekly class time picker (`SlotPicker`), or "We'll ask you to choose".
  - Course page, enrolled: "Your live place" (`MyLivePlace`), with "Choose a time" / "Change time" and "Move intake"
    in centred dialogs.
  - `/business/program-seats`: a "Weekly class times" card. Refunded seat lines leave the seat list, and the order
    history shows "Refunded" or "Partly refunded".
  - `/curriculum/cohorts/:id`:
    - "Waiting for a weekly slot (n)" with "Ask them to choose" / "Remind them";
    - the below-minimum card and the decision dialog (the cancel option shows only with refund rights);
    - after a cancel, "Making the refunds" (refreshes every 3 seconds until each booking is done or has a reason), then
      "Refunds still to do" with "Try again" and "Refunded by hand";
    - a line recording the decision.
  - Loading, error and empty states on all four; arrow keys in the slot and decision radio groups (`lib/radio.ts` now
    skips disabled options).

**Reviewer findings, all fixed**
- *High.* Refunds ran inside the request's single transaction, so a retry after a later failure could refund twice.
  Now each booking commits on its own after the decision, and `gateway.refund_once` tags each Stripe refund with a key
  and returns the existing one instead of making another. A charge already fully refunded counts as done.
- *High.* A refunded seat line could still be used. `_paid_line`, `_give`, the catalogue, the setup wizard and
  `upcoming_intakes` now skip refunded lines; `refunded_at` is in the API.
- *High.* Cancelling (moving money) needed only `cohorts.manage`. It now also needs `finance.manage`.
- *Medium:*
  - no way to record a manual refund: added "Refunded by hand";
  - monthly payments stored by invoice id couldn't be refunded: they are resolved;
  - places combined with other purchases were refunded wholesale: now by hand;
  - the deadline job skipped the start day: fixed;
  - bookings without a group skipped the cohort lock: `placement.book_cohort` takes it and checks capacity;
  - late payments after a cancel or move: handled;
  - missing error and loading states: added.
- *Low:*
  - "Ask again" repeated messages: daily dedupe;
  - moved company learners got the learner wording and their admins weren't told: fixed;
  - off-by-one in `minimum_due` when no closing date is set: fixed;
  - the Order wasn't locked while refunding: fixed;
  - only the first refund reference was kept: all are kept;
  - no arrow keys in the radio groups: added.

**Verified**
- `ruff check` and `ruff format --check` clean; `makemigrations --check` clean; `manage.py check` clean.
- `npm run gen:api`, `npx tsc -b`, `npm run lint` (oxlint) and `npx vite build` pass (main chunk 224.8 kB, unchanged).
- **Tests run on 2026-12-03 at the user's request: all 35 M37 and M38 tests pass** (`apps/delivery/tests/test_live_intakes.py`,
  `apps/corporate/tests/test_live_intakes_m38.py`). The first run found 11 test-code mistakes and one real bug: a
  learner moving intake locked the intake row with FOR UPDATE, which RLS hides from learners, so every move failed
  with "Not found". `move_self` now takes the advisory cohort lock, like placement. Covered
  (`apps/corporate/tests/test_live_intakes_m38.py`: checkout slots, choosing and the deadline,
  moving, company slots, minimum run/move/cancel, retry, finance rights, refunded by hand, late payment, `refund_once`).
  The commerce `buy()` helper now sends a slot.
- Not yet checked in the browser: needs the four migrations on dev.

**For the user**
- Migrations run on dev on 2026-12-03 with the user's agreement (delivery 0011, commerce 0013,
  corporate 0023, engagement 0019; all add only). Read paths checked against dev data.
- Celery beat gains `place-due-slots` and `intake-minimum-due`. The refund task runs on the worker, or inline without
  Redis.

**Labels changed for the E2E rewrite:** "Ask them to choose" / "Remind them", "Decide", "Making the refunds",
"Refunds still to do", "Try again", "Refunded by hand", "Mark as refunded".

## M37 Announce live intakes (2026-12-03; tests written, not run, per the user)

Brief `docs/milestones/M37-announce-intakes.md`, plan `docs/features/live-intakes-v1/plan.md` (L1–L12, Q-L1–Q-L5).
M38–M40 (slot choice, upgrade, private intakes) are not built, but nothing here blocks them.

**Built**
- **Data (WP1, add only).**
  - `delivery.Cohort` gains `booking_opens_on`, `booking_closes_on`, `min_learners`, `announced_at`, `announced_by`,
    `slot_deadline` (M38) and `private_org` (M40). Check constraints: booking closes on or after it opens, and on or
    before the start date; the minimum is at least 1.
  - New `delivery.IntakeInterest` (`delivery.intake_interests`): programme, lower-case email (checked), user, consent
    date, unique random unsubscribe token, last told date, and `last_told_cohort` (an extra nullable column, so an
    email-only row is told once per intake). One row per programme and email.
  - RLS: `rls.staff_only` (like the raw webhook tables). The public sign-up, unsubscribe and token lookup run their one
    statement under `tenant_context(staff=True)` in `apps/delivery/services.py` / `selectors.py`.
  - Wording (insert only): `intake_announced` and `intake_dates_changed`, both with an email copy. Also added to
    `apps/engagement/wording.py`, so staff can edit them in Communications.
- **Staff: intake settings and Announce (WP2).** `backend/apps/platform/console/programs.py`, rules in
  `apps/delivery/services.py`.
  - The cohort create and PATCH endpoints take the four intake fields (null clears). The rules give readable errors:
    `bad_booking_window`, `bad_minimum` (also more than the places), `bad_slot_deadline` (after the start date).
  - The cohort detail returns them, plus `booking_open`, `announced_at`, `announced_by_name` and `private_org_name`.
    The programme's cohort rows return `announced_at`.
  - `POST /console/program-cohorts/{id}/announce` (`cohorts.manage`):
    - once only (`already_announced`);
    - never a private intake (`private_intake`);
    - planned or open only (`cohort_not_open`);
    - not when the start date has passed (`no_start_date`).
    It sets `announced_at`/`by`, writes `cohort.announce` to the audit log and queues `delivery.announce_intake` after
    commit.
  - `GET /console/program-cohorts/{id}/announce-audience`: the counts for the confirm dialog (interest list, recorded
    learners, company admins).
  - Moving the start date or booking window of an announced intake tells everyone booked on it
    (`intake_dates_changed`, link `/learn/<slug>`, deduplicated per intake and day).
  - Screens:
    - the new-cohort dialog (programme page) and "Edit details" on the cohort page have a "Booking" block (opens,
      closes, minimum learners); "Slot deadline" shows only once the cohort has groups;
    - the cohort page has a "Public intake" card (booking window and an open/closed badge, minimum, slot deadline,
      "Announced on … by …") with an **Announce** button;
    - the confirm dialog loads the three counts;
    - the programme's cohort table shows an "Announced" badge.
- **Public (WP3).**
  - `commerce.programs.intakes(public=True)`: announced, non-private intakes that are still to start (or still
    booking), **with or without groups**. Each one carries `booking_opens_on`, `booking_closes_on`, `booking_open`
    (inside the window and the status takes learners), `places_left`, `has_groups`, and groups with weekday, times,
    `tutor_name` (only when a tutor is set, Q-L2) and `full`.
  - Without `public`, checkout and company seat orders work as before: intakes with groups, announced or not.
    Another company's private intake is never included (`org_id` lets M40 in). Both checkouts now refuse a set
    window that isn't open (`booking_closed`). An empty window changes nothing.
  - Catalogue cards (L11): "from £X" counts recorded offers only. A programme with no recorded offer gets
    `live_only` and `next_intake_on`; its card shows "Live intake" plus "Starts 12 Jan" or "Dates coming soon", and
    never the course's own price.
  - `POST /catalog/programs/{id}/interest` (public, `SIGNUP_THROTTLES` = 5 a minute per address, the
    `LOGIN_THROTTLES` pattern in `core/throttles.py`):
    - signed in, it uses the account's email;
    - otherwise it needs an email and `consent` (`consent_required`, `bad_email`);
    - it always answers `{"ok": true}` and never adds a second row;
    - a later signed-in sign-up takes over an earlier email-only row.
  - `GET /catalog/interest/unsubscribe?token=` only looks (mail scanners open links). `POST` with the same query
    removes the row. Both answer `{found, program_title}`.
  - Programme page (`pages/CoursePage.tsx`, new `features/catalog/LiveIntakes.tsx`):
    - a live intake banner in the header ("Next live intake starts 12 January. Booking closes 15 December. 8 places
      left." / "Booking opens 1 November." / "Live intake: dates coming soon.");
    - the "Live intakes" section lists each intake with a status badge, dates, booking line and weekly group slots
      (day, time, tutor);
    - with no intake open for booking it shows "Dates coming soon" (if none is announced) and the "Tell me about the
      next intake" form: one button when logged in; an email and a consent tick (linking `/privacy`) otherwise.
  - Buy box (`ProgramBuy.tsx`): only intakes that are open, have groups and have room can be picked (the others are
    shown disabled with the reason). A live offer with no such intake shows **no buy button** (L12), just "No intake
    is open for booking yet" or "Live dates coming soon" with a link to the section.
  - New public page `/interest/unsubscribe` (`pages/InterestUnsubscribePage.tsx`, art `signal`, drawn by the page
    because the public layout has none). It shows a confirm step, then "You're unsubscribed"; plus incomplete,
    already-used, loading and error states.
- **Telling people (WP4).** `services.tell_intake_announced`, run by the Celery task `delivery.announce_intake` (3
  retries). Everyone hears once per intake (`notify` dedupe `intake:<id>`; interest rows remember the intake):
  1. **The interest list**, in batches of 500 (`select_for_update(skip_locked)`).
     - Rows with an account (or whose email matches an active account) get `notify` with an email copy.
     - Email-only rows get the same editable wording through Django's mail backend (the Microsoft Graph backend,
       `core.mail`), with the programme link and their own unsubscribe link.
     - Nothing is emailed when "Send email copies" is off or the wording is switched off; those rows stay untold.
  2. **Learners with an active personal recorded enrolment** (any module, not placed in an intake): `notify`, link
     `/courses/<slug>`.
  3. **Owners and admins of companies with paid programme seat lines** on the programme: `notify`, link `/business`.

  Only counts are logged.
- **Business notice (WP5).**
  - `GET /org/upcoming-intakes` (same role as the dashboard: managers and up; `can_book` is true for admins): the
    announced public intakes of programmes the company has paid seats on, soonest first, with booking window, places
    left, `has_groups` and the programme slug.
  - Dashboard card "Upcoming live intakes" (`features/org/UpcomingIntakes.tsx`, in the right column of
    `/business`):
    - **Book seats** links to `/business/program-seats/buy` (admins, open intakes with groups and room);
    - **Request your own intake** is disabled with the hint "Coming soon" (M40);
    - loading, empty and error states.
- **Staff see and export the interest list (plan M37, added on request).**
  - `GET /console/programs/{id}/interest?cursor=&limit=` (keyset by id, newest first): email, name when it is an
    account, signed-up date, last told date, and `total`.
  - `GET /console/programs/{id}/interest/export.csv` (the `csv_response` pattern, left out of the schema like the
    other console exports). Every download writes `intake_interest.export` to the audit log with the row count.
  - Both need `cohorts.manage` (the narrower permission: programme reads also allow `programs.build`).
  - Screen: the programme page's Cohorts tab has an "Interest list (N)" card under the cohorts table (cohort
    managers only), with "Load more", "Download CSV", the empty state "Nobody has asked yet", and loading and error
    states (`pages/console/programs/InterestList.tsx`).
- **Retention (WP6, Q-L3).** The daily beat `prune-intake-interest` (04:23 UTC) runs `delivery.prune_intake_interest`.
  It removes rows 730 days after `last_told_at`, or after `created_at` if never told, and logs a count only.
- **Seed:** `seed_programs` marks the coming (not running) intake as announced, without telling anyone, so the demo
  programme page has a live intake.

**Migrations for the user to run (add only)**
- On dev first, then production: `python manage.py migrate --database owner`.
  - `delivery 0009_live_intakes`: 7 nullable columns on `cohorts`, 3 check constraints (existing rows pass, all
    null), the new `intake_interests` table and its index.
  - `delivery 0010_intake_interest_security`: FORCE RLS, staff only.
  - `engagement 0018_intake_templates`: inserts 2 wording rows (`get_or_create`).
- **Dev: done on 2026-12-03 (user OK).** All three migrations were applied. The catalogue and programme pages answer
  200 again.
- **Production: still to run, with the user's OK.** Until `0009` is run, every page that reads cohorts answers 500
  (programme pages, cohort pages, checkout, the player for programmes), because Django now selects the new columns.
  Run it in the same deploy as the code.
- **Existing intakes (user decision 2026-12-03: "mark them announced, tell nobody").**
  - On dev, a one-off update marked the 4 public intakes that are planned or open with a future start as announced,
    with no messages.
  - Do the same on production after its migration. The condition is `announced_at` empty, `private_org` empty, status
    planned or open, and a start date of today or later; it sets `announced_at` to now.
  - Note: an announced intake only shows publicly on a programme with a **live** offer. None of the dev programmes
    has one yet, so staff add a live offer on the programme's Offers tab first.

**Tests written (not run yet)**
- `apps/delivery/tests/test_live_intakes.py`:
  - the date rules, on create and patch, with null clearing;
  - staff permissions: tutor and plain staff get 403 on create, patch, announce and audience;
  - Announce once only, never private, never cancelled or running, and audit logged;
  - the announcement reaches the interest list (account and email-only), recorded learners and a company owner
    exactly once each, with the right links, and a retried job tells nobody again;
  - changed dates tell booked learners once a day, and only after announcing;
  - private and unannounced intakes are never public; intakes without groups are listed; tutor names; checkout is
    refused outside the window;
  - cards show the recorded offer only, and "Live intake" with the next date;
  - the interest sign-up: same answer for a known email, no duplicates, consent, the list is invisible to a learner's
    request, and an unknown programme gives 404;
  - unsubscribe: looking changes nothing, removing works, a second use returns `found: false`;
  - the retention job;
  - the business endpoint shows only the company's programmes, other companies see nothing, learners get 403, and
    managers can't book;
  - the console interest list: cohort managers only, keyset pages with the total, and the CSV export (header, rows,
    audit entry).
- `apps/commerce/tests/test_program_buying.py`: its intake is announced in `setUp` through the console endpoint.

**Review fixes (2026-12-03, tests written, not run)**
- Decision: **announced means bookable.** Personal checkout, the company seat catalogue and company seat orders
  (`_price`, so draft and checkout) accept only announced public intakes, plus the company's own private intake.
  - Still allowed: a learner already in that intake (another live module, no window check either), and a company
    whose open (draft or pending) order already names the intake (the window is still checked).
  - Staff placement in the console is unchanged.
  - So on production, run the "mark existing intakes announced" update with the migration, or live places can't be
    bought there.
- High:
  - The sign-up throttle has its own scope (`signup`, by IP). Page loads no longer use up the 5 a minute.
  - A retried announcement never emails anyone twice: each batch claims its rows and commits, then sends; only the
    failed messages are given back, and the job raises so Celery retries just those.
  - A learner already in an intake can buy another live module for it after booking closes.
- Medium:
  - Erasing an account (`identity.services.anonymize`) deletes its interest rows, by account or by email.
  - Signed-in people on the list see "You're on the list" with **Stop telling me** on the programme page
    (`GET /catalog/programs/{id}/interest/me`, `DELETE /catalog/programs/{id}/interest`). It also shows when an
    intake is open, so people can still leave.
  - Their announcement notification adds "To stop these messages, choose Stop telling me on that page." This goes in
    through `{action}`, so no wording migration was needed. Email-only rows already get an unsubscribe link.
  - Client question 57 (double opt-in) added. Default: single opt-in with the consent tick.
  - A card is "live only" when the programme has an active live offer and no active recorded offer.
  - An intake without groups never says "Booking open": the programme page says "Groups are being set. Booking opens
    soon." with an "Opens soon" badge, and the business card says "Opens soon".
- Low:
  - The console mail log shows a count and masked addresses (`j***@example.com`).
  - Weekday-proof test dates: the booking-window fixture opens "tomorrow", not "the day before the start".
  - The past-start error is now `intake_started` ("This intake has already started…"); `no_start_date` is only for a
    missing date. The frontend had no mapping to change.
  - The cohort page "Announced" date and the interest list dates use `shortDate` (local time, preference aware).
  - `upcoming_intakes` runs a fixed 5 queries, whatever the number of programmes (`intakes()` takes
    `program_ids=`).
  - The business card is hidden when the company has no paid programme seats (`has_programmes` on the endpoint).
- Tests added:
  - `test_program_buying.py`: setUp announces through the console endpoint; an unannounced intake is refused and
    works once announced; the learner already in the intake adds a live module after booking closes.
  - `test_program_seats.py`: `SeatBase` announces its intake (`announce_spring`; the M37 tests turn it off).
  - `test_live_intakes.py` `ReviewFixesTest`: page loads then sign-ups (429 only on the 6th); a partial mail failure
    then a retry with no re-send; erasure; Stop telling me; the company catalogue hides unannounced and other
    companies' private intakes; company `booking_closed` on draft and checkout, and a draft line keeps its intake;
    changed dates reach company-seat learners; the upcoming-intakes query count stays fixed.
- Migrations: **none new.**
- Changed labels for the E2E rewrite: "Stop telling me", "You're on the list.", "Opens soon", "Groups are being set.
  Booking opens soon."

**Checks run**
- ruff check and format: clean.
- `makemigrations --check`: clean.
- `npm run gen:api` (against the running server), `tsc -b` and `vite build`: pass.
- oxlint: no new warnings.
- The main entry is 224.0 kB after the review fixes (+1.3 kB in all: the new public route).
- Not run (user rule): backend tests, E2E, the phone check and screenshots.

**E2E rewrite list (M37)**
- Programme page:
  - live intakes are listed only once announced; the "Intakes" section is now "Live intakes";
  - "No intakes are open right now. Check back soon." is replaced by "No intake is open for booking yet" / "Live
    dates coming soon", and the buy button is hidden;
  - intake options say "booking opens …", "booking closed", "groups not set yet" or "full".
- Catalogue: a live-only programme card shows "Live intake" instead of a price.
- Cohort page:
  - a new "Public intake" card and an "Announce" button (confirm "Announce intake");
  - "Cohort details" is a wider dialog with a "Booking" block, and its button "Save" is now **"Save cohort"**.
- New cohort dialog: a "Booking" block.
- Business dashboard: a new "Upcoming live intakes" card.
- Programme page (console), Cohorts tab: a new "Interest list" card under the cohorts table.
- Any script that books a live place or company live seats must announce the intake first, or leave the window
  empty.

**Not built, or open**
- `private_org` can't be set through the API yet (M40); tests set it directly.
- Booking before the groups exist, and choosing the slot (M38). The page says "Booking starts once they are."
- "Recorded learners" means personal enrolments only. Company learners are reached through their admins.
- The privacy link is `/privacy`: the brief named `/legal/privacy`, which doesn't exist; `/privacy` is the
  privacy policy route.

## M36 Clean-up and polish (2026-12-02, in progress; tests and E2E to run later, per the user)

**Done**
- **Dead code removed.**
  - Frontend:
    - hooks `useUpdateBonusCampaign`, `useCnUpdateCohort`, `useCnUpdateSession`, `useMeetingsStatus`,
      `usePayoutAccount`, `useSetPayoutAccount`;
    - helpers `pct` and `findLecture`, and the `MenuGroup` export;
    - eight unused `Cn*` types.
  - Backend console endpoints nothing called: `GET /console/activity`, `POST /console/courses/{id}/unpublish` and
    `/delete` (the screens use `/status` and the bulk action), `DELETE /console/coupons/{id}`,
    `GET /console/subscription-payments`.
  - Kept, as features without a screen yet: `POST /console/corporate/cancellations/{id}/postpone` and
    `POST /console/corporate/allocations`.
  - Only tests still use: `/console/overview`, `/review/courses`, `platform-fee`, `/users*` and the `/payouts` list.
- **Staff alerts go to the right people.** `notify_staff(..., perms=(...))` tells only the staff whose roles hold
  the code, plus superusers; if nobody holds it, everyone hears, so an alert is never lost.
  - Tickets and reports go to `support.manage`, payouts to `payouts.manage`, refunds and exchange rates to finance,
    course and template submissions to `courses.manage`, instructor applications to `people.manage`, and health to
    `settings.manage`.
  - Their links now point to the area routes; old `/console/...` links still redirect.
  - Test: `apps/engagement/tests/test_notify_staff.py` (not run).
- **No side panels (user, 2026-12-02).**
  - `DialogContent` is always a centred modal (`size="sm|md|lg|xl"`): the title bar stays put and the body scrolls
    inside it.
  - The 17 side sheets and the console `DetailSheet` are now modals.
  - Both phone navigation drawers are now a pop-up menu (`MenuPanel`).
  - The slide animations are removed from `index.css`.
- **Frontend polish (code review of every page).** The standard is in `frontend/README.md` ("Spacing, type and
  layering", "Modals and menus"); six reviewers applied it area by area. Mainly:
  - section rhythm `grid gap-6`;
  - off-scale sizes removed (12.5, 12, 10 px);
  - tracked capitals that no mockup shows removed;
  - card radius and shadow made consistent; hover lifts only on link cards;
  - every fill takes 300 ms with a reduce-motion opt-out;
  - dialog footers made the same;
  - focus rings on custom clickable rows;
  - 40 px tap targets on phones;
  - numbers right-aligned and tabular;
  - z-index fixed on the compliance matrix's sticky header.
  - Shared components:
    - `PageHeader` no longer doubles the gap inside a grid;
    - `CardHeader level={2}`;
    - `Th`/`Td numeric`;
    - inputs are 16 px on phones (no iPhone zoom);
    - the tab underline respects reduce motion.
  - No visible text, labels or roles changed (the E2E scripts select by them).
- **Two company actions now have screens** (the endpoints existed with nothing using them):
  - **Give a seat** (Company packages → a package → "Give a seat"): staff pick from the company's own people.
    - New `GET /console/companies/{id}/members?q=&seat_purchase_id=`; whoever already holds a seat from that
      package shows "Has a seat".
    - The seat "Move" picker uses the same list. Before, it searched every learner on the platform, so it could
      offer people the server then refused.
  - **Move places to another date** (Refunds and departures → a postponement request → "Move places").
    - Each request now carries its `booking`: the cohort, course, start date, places paid and places with
      nobody named yet.
    - Staff pick another open date of the same course with room, and the number of places; the request becomes
      processed.
    - "Approve" is no longer offered on postponements, because approving alone never moved a booking and then
      left the request stuck.
  - Tests: `apps/platform/tests/test_m36_company_actions.py` (not run). Smoke-tested read-only on dev: 200,
    8–9 queries.
- **E2E scripts: no longer a constraint (user, 2026-12-02).** The UI is restructured and reworded freely; the
  scripts will be rewritten later. Flows whose labels or structure changed are listed under "E2E rewrite list" below.
- **e2e branch:** every migration it was missing has been applied (13, all add-only).
- **UI restructure pass (user, 2026-12-02: "a better restructure even if it will spoil the e2e scripts").** Six
  parallel passes, code only, with no screenshots yet. No API, route or data-hook logic changed.
  - **Staff area homes** (`features/staff/hub.tsx`): every area home has the same shape:
    - the header and the main action;
    - a row of figures;
    - "Needs attention" in the main column and "Go to" on the right.
    The People, Support, Finance, Admin, Teaching and Curriculum homes now follow it, and `HubCards` is shared.
  - **Console:**
    - `DetailSection`, `DetailActions` (risky actions set apart) and `BulkBar` are new in `features/console/ui.tsx`.
    - The course, student, instructor, promotion and plan modals are grouped into sections.
    - Payouts Overview follows mockup 33, and the schedule is read-only there (it is edited under Settings).
    - In a sales order, each item is refunded on its own.
    - Programme cohorts set a module's start date through a small dialog, not a form under every module.
    - "Remove employee and release seats" ran with no confirmation. It is now "Record departure" and asks first.
  - **Studio:**
    - The dashboard follows mockup 19, with two columns.
    - The builder has a "Review and submit" header button that counts what is left to fix.
    - The Pricing tab has a save row per card.
    - Payouts follow mockup 31.
    - Students has four stats and keeps its filters in the address.
    - Marking has a kind filter.
  - **Business:**
    - Pages renamed to plain names ("Course seats", "Order history", "Training overview").
    - The dashboard's "Overdue and expired" section.
  - **Public and learner:**
    - Clearer headings and empty states on the catalogue, course, cart, checkout, help, verify, invite, plan, wallet and token pages.
    - The quiz and assignment buttons name their action.
  - **Everywhere:**
    - Buttons name their action, and middle-dot meta strings became plain sentences.
    - UI text uses "programme" and "log in".
    - The product name comes from the platform settings, never the literal "LearnHub" (the product is sold to other providers).
  - **Follow-ups done after the pass:**
    - `components/ui/filter-chips.tsx` (`FilterChips`) replaces the four hand-written pill groups (studio courses,
      dashboard and marking, console approvals). Pills are 40 px tall on a phone.
    - `StatCard` takes `to`: the whole card links to the list behind the number. The Teaching figures link again.
    - The console people page is called "Learners" everywhere (it was "Student management" beside a "Learners" switch).
    - **Attention lines open exactly what they count** (small, additive API):
      - `GET /console/tickets?unassigned=true` lists tickets nobody holds, and the ticket list has an "Assigned"
        filter (Anyone, Assigned to me, Nobody assigned).
      - The Support home's "unassigned" and "urgent" counts now cover every unresolved ticket, including those
        waiting on the customer, the same as the list's default filter.
      - `GET /console/people/staff?no_role=true` lists active, non-super staff with no role. The role filter has a
        "No role" option, and the People home links to it.
      - Test: `apps/platform/tests/test_m36_list_filters.py` (not run).
  - **Not yet acted on (suggestions):** `CardHeader` with an `icon`; a hint `tone` on `StatCard`.
- **The missing data APIs (user, 2026-12-02: "build the missing data APIs too").** All additive; no migration.
  Tests are written but not run.
  - **Studio** (reads in the new `apps/catalog/studio_selectors.py` and `apps/payouts/selectors.py`; schemas in
    `studio_schemas.py`):
    - `GET /studio/courses` rows add the thumbnail, category, section and lesson counts (live version, or the
      newest for a draft) and `sales` (paid minus refunded, from the instructor's own earnings). Fixed 4 queries.
    - `GET /studio/dashboard` adds this month against the same days of last month: earnings, new students and sales.
    - `GET /studio/revenue?days=7|30|90|365` adds `period`: earned, gross, sales and refunds for the range and
      the range before it. Any other value answers 400.
    - New `GET /studio/transactions` (keyset): the instructor's own sales and refunds. Buyers show by first name
      or initial only, never email.
    - New `GET /studio/activity?limit=` (at most 20): enrolments, reviews, questions and hand-ins on their courses,
      first names only.
    - `GET /studio/courses/{id}/students` adds the email (as mockup 24), quizzes passed, assignments done and the
      certificate state. Fixed 5 queries.
    - New `GET /studio/courses/{id}/students/{enrollment_id}`: one learner's progress by section, quiz and
      assignment results, certificate and recent activity. 404 unless they are a personal learner on that course
      and the caller can edit it.
    - Payout requests and `/studio/payouts` add `earnings_from`/`earnings_to`, worked out from the earnings each
      one settles.
    - Screens:
      - the dashboard has trends, a Sales card, course covers and counts, and a Recent activity card;
      - My courses has a Sales column;
      - Sales and earnings has a period picker, trends and a Recent transactions table;
      - Students has a Certificates card, new columns and a centred learner modal (`?learner=`);
      - Payouts has an "Earnings period" column.
    - Tests: `apps/catalog/tests/test_studio_insights.py`, `apps/payouts/tests/test_payout_periods.py`.
    - Not built:
      - a rating trend (a month of reviews is too few to compare fairly);
      - mockup 24's Message and Export buttons and its two extra tabs (no backend);
      - mockup 19's students donut;
      - company learners on the studio students list (their progress belongs to the company, as before).
  - **Console and learner:**
    - `GET /console/orders` and its CSV take the overview's `range` (or `custom` with `start`/`end`). The Sales
      Overview's order list follows the range, and the Orders tab has its own range ("All dates" by default).
    - `GET /console/subscription-events` and `GET /console/invoices` take `plan`. The plan modal's links pass it,
      and both tabs have a Plan select.
    - `GET /console/companies?billing=awaiting_payment|payment_failed` uses one helper, `billing_filter`, that the
      People home counts with as well. The People home adds "failed subscription payment" and "learners
      suspended" lines that open exactly those lists.
    - `SubscriptionOut` and the token `ActiveSubOut` add the price (`subscription_prices` in
      `commerce/selectors.py`): the plan price for the currency times the seats. The learner subscription card
      shows it as "Price" (mockup 06).
      - **Rule:** if the plan's price was changed after the subscription started, the price is left out. Stripe
        keeps billing the old price, so showing the new one would be wrong. A 2-minute margin allows for clock
        skew.
      - Storing each subscription's own price would need a new column (a migration); not done.
    - Test: `apps/platform/tests/test_m36_more_filters.py`.
- **Checks run:** `tsc -b`, oxlint (no errors), `vite build`, ruff and `makemigrations --check` all pass. Entry chunk
  222.67 kB.

**E2E rewrite list** (labels or structure changed; every script needs checking anyway):
- Company packages → package detail: the "Give a seat" panel is new; "Move" now asks "Why is the seat moving?"
  then searches the company's people ("Move here").
- Refunds and departures: postponements show "Move places" instead of "Approve".
- Every side panel is now a centred modal, and the phone navigation is a pop-up menu (the dialog roles are
  unchanged).
- **Business:**
  - Dashboard "Needs attention" → "Overdue and expired"; "Export CSV" → "Download CSV".
  - Requirements:
    - "New requirement" → "Add requirement";
    - "Matrix" → "See who";
    - "Extend" → "Extend due date".
  - Page names:
    - Seats → "Course seats";
    - "Buy more seats";
    - Orders → "Order history";
    - "Company training" → "Training overview";
    - "Program seats" → "Programme seats".
  - Locations and teams renamed.
  - People filters "Filter by location or team" and "Filter by access"; the Assign step is now "People".
- **Public and learner:**
  - Cart and checkout: "Pay £X"; checkout fields are labelled.
  - Support: "Contact support" and "Send request"; Certificates: "Download".
  - Player: "Previous lecture"/"Next lecture" and "Programme content"; My learning: "Start course".
  - Help:
    - "Everything" → "All topics";
    - "Show more" → "Show more articles";
    - "Still stuck?" → "Didn't find your answer?";
    - the "Categories" label → "Topics".
  - Verify: "Check" → "Check code", with a new title "Check a certificate".
  - Invite:
    - "Create an account to accept";
    - "Log in to accept";
    - "Log out and use another account";
    - "Go to {platform}".
  - Plan:
    - "Unlimited personal plan" → "Unlimited plan";
    - "Manage / resume" → "Manage or restart";
    - "Choose monthly/yearly billing".
  - Wallet:
    - "Your token wallet" → "Token wallet";
    - tabs "Grants"/"History" → "Your tokens"/"Activity";
    - "Go to wallet" → "Open my wallet".
  - Buy tokens: "Or choose your own amount", "How much to spend (GBP)".
  - Bundles: the disabled "Already yours" button → a link to My learning.
  - Quiz: "Previous question"/"Next question"; assignment: "Submit assignment".
  - Login: "Stay logged in as …"; maintenance: "Staff log in".
  - The home, catalogue, course and thank-you pages have restructured headings.
- **Studio:**
  - Builder:
    - the tab "Publish" → "Review and submit" (or "Review and publish"), plus a header button with the same name;
    - the locked-curriculum banner → "Create new draft" or "See review status".
  - Dashboard: the "To mark" and "Unanswered" stats are gone (use Needs attention).
  - Revenue:
    - "Sales & earnings" → "Sales and earnings";
    - "Pending" → "Your share";
    - "Earnings by course" → "Top courses".
  - Payouts: "Add" → "Add method".
  - Pricing: "Save company sales".
  - Coupons: "Create coupon"; "Off" → "Turned off".
  - Details: "Undo" → "Discard".
  - Marking:
    - "To mark, oldest first";
    - "Return to try again";
    - "Back to the list";
    - "Previous/Next piece of work".
  - Certificate: "Design a certificate".
  - Students: "Enrolled"; the "Average progress" stat removed.
- **Staff areas:**
  - The People and Support homes lost their hub cards (use "Go to" or the attention lines), and Curriculum's "Quick links" → "Go to".
  - Finance:
    - "Finance overview" → "Finance";
    - "See orders";
    - card titles are `h2`.
  - Teaching:
    - "Next 7 days";
    - "See all";
    - "Open timetable";
    - the four figures link to My groups, Timetable, Registers and Marking;
    - "You have no groups yet".
  - Admin:
    - "Platform health" is an aria-label;
    - "Open audit log";
    - "Details" → the Integrations link.
  - The sub-hub cards lost their "Open" text.
  - "Holiday calendars and closures" → "Closures and holidays".
  - Staff: "Reactivate" → "Restore access".
  - Registers: "Done" → "Taken".
  - Quality checks: "See check forms" and "Start a check".
  - Knowledge base: "View", "View the Help page".
  - Area shell: "…part of your role".
- **Console, top level:**
  - Courses:
    - "Edit course" → "Edit in course builder" or "Change pricing and access";
    - the "Version history" button removed;
    - "Limit to these days";
    - "Clear selection";
    - "Parent category";
    - "Save category".
  - Approvals: "Approve changes"/"Reject changes" for course changes.
  - Students:
    - title "Student management" → "Learners";
    - "Search learners";
    - "Learner details";
    - "Suspend account", "Delete account", "Reactivate account".
  - Tickets: a new "Assigned" filter; the Support home's unassigned line opens `?assigned=none`.
  - Staff: a "No role" option in the role filter; the People home's no-role line opens `?role=none`.
  - Instructors:
    - "Edit public profile";
    - "Suspend instructor"/"Reactivate instructor";
    - "Open details";
    - "Approve application";
    - "Cancel invitation"/"Yes, cancel it".
  - Sales:
    - "Refund order" or a "Refund" button per item;
    - the confirm button says "Refund £X";
    - "All their orders (n)";
    - "Show all customers";
    - "Export all orders"/"Export this list".
  - Payouts:
    - title "Payout management";
    - the schedule form moved to Settings;
    - "See all requests";
    - "Pay now";
    - "Send payment"/"Mark as paid".
  - Subscriptions:
    - the plan "Settings" tab removed;
    - "Prices";
    - "Stop selling"/"Start selling again";
    - "End at renewal".
  - Promotions:
    - tabs "All promotions"/"Subscription discounts";
    - "Edit promotion";
    - "Switch off";
    - modal tabs "Who and what"/"Orders".
  - Settings: plural tab names.
  - Certificates: "Open full-size PDF".
  - `LoadMore` end text "That's all" → "End of the list".
- **Console subfolders:**
  - Programme: "Open builder"; tab "Structure" → "Modules".
  - Cohort:
    - "Edit details";
    - "Set/Change start date", then a dialog with "Save start date";
    - "Follow the previous module".
  - Roles: "Edit role".
  - KSBs: "Fetch standard", "Create set", "Use this"; "Change standard" now confirms.
  - Offers: "Save offer".
  - Workshops:
    - "Edit workshop";
    - "Mark attendance";
    - "Save workshop"/"Save session";
    - "Update from timetable";
    - "Join meeting".
  - Company packages:
    - "Seat inventory";
    - "Packages on offer";
    - "Save package"/"Create package";
    - "Move seat"/"End seat";
    - "Search courses";
    - "Send quote"/"Withdraw quote";
    - "Seats given".
  - Cases:
    - "Approve request"/"Decline request";
    - "Send refund";
    - "Record departure" plus a confirm step;
    - "Search companies".
  - Live training:
    - "Mark as reviewing";
    - "Place in group";
    - "Add company";
    - "Assign tutor";
    - "Confirm dates";
    - "Approve tutor".
  - Reports: "Confirm match", "Reject attendance".
  - Messages: "Publish announcement"/"Send notification".
  - Tickets: "Attach file".
  - Seat swaps: "Waiting for you", "Approve swap"/"Reject swap".
  - OTJ: "Show more logs".
  - B2C: "Unlock for N tokens".
- **New data (later the same day):**
  - Studio dashboard:
    - the "Average rating" card → the rating sits on the Courses card;
    - a new "Sales this month" card;
    - course rows show "N sections, M lessons";
    - a new "Recent activity" card.
  - Studio Sales and earnings:
    - the "Earned, all time"/"Available"/"Paid out" cards → "Sales"/"Earnings"/"Courses sold";
    - a "Period" select;
    - "Recent transactions" with "Show more transactions".
  - Studio Students:
    - the placeholder "Search by name or email";
    - Status and Enrolled columns → Quizzes passed, Assignments and Certificate;
    - rows open a learner modal.
  - Studio Payouts: an "Earnings period" column.
  - Console Sales:
    - the overview list "All orders" → "Orders in this period";
    - the Orders tab has a "Date range" select.
  - Console Subscriptions:
    - "All plan changes"/"All subscription payments" → "Changes to this plan"/"Payments for this plan";
    - a Plan select on both tabs.
  - Companies: a "Filter by payment" select.
  - People home: the payment line opens `?billing=awaiting_payment`, and there are new failed-payment and suspended lines.
  - Learner subscription card: a "Price" fact.

**Still to do:**
- the backend suite and the E2E scripts e2e_m24 to e2e_m35 (when the user says);
- the screenshot review (on hold);
- the production migrations (with the user's OK).

## M35 Finance and Support areas, Admin › Integrations (2026-12-02, built; tests written, run at the end of the day per R15)

Brief: `docs/milestones/M35-finance-support.md`. Plan: `docs/features/role-areas-v1/plan.md` §2, §4 M35.
Decisions from the user (2026-12-02): **Q3 no** (refunds keep today's finance permissions; no role rows change);
**Q6 a simple article list** (Support starts a knowledge base, public on `/help`).

**Built** (endpoints `backend/apps/platform/console/finance.py`, `support.py`, `integrations.py`; services
`backend/apps/engagement/help.py`; pages in `frontend/src/pages/staff/{finance,support,admin}/` and
`frontend/src/pages/help/`)
- **Finance overview** `/finance` (replaces the old platform dashboard there): revenue from every stream against
  the period before (learner orders, subscriptions, company packages, programme seats), refunds, payouts waiting,
  what companies still owe, revenue per day, revenue by stream and a "Needs attention" list.
  - Company money is counted once: packages paid in full at their GBP value, packages by instalments per paid
    instalment, programme seat orders when paid.
- **Company billing** `/finance/company-billing`: KPIs, then Orders (packages and programme seats merged on one
  keyset), Instalments (by due date; upcoming, overdue, failed, paid) and Refunds (no postponements). Read only;
  links to Company packages and Refunds and departures. Open to `finance.view` or `companies.manage`.
- **Monthly plans** `/finance/monthly-plans`: learners paying a programme monthly; overdue plans with when access
  pauses.
- **Support home** `/support-desk`: cards for Tickets, Reviews and reports, Messages and announcements, Knowledge
  base. The old Communications page is split into **Tickets** and **Messages and announcements** (announcements and
  wording still Admin's); `/support-desk/communications?tab=…` redirects.
- **Knowledge base** `/support-desk/help`: write, edit, publish, unpublish, archive help articles (rich text
  cleaned with nh3; the address stays fixed after the first publish). **Public help centre** `/help` and
  `/help/:slug`: search, categories, related articles, a friendly page for a missing article; the footer and the
  learner's Help & support page link to it, and a new request suggests matching articles.
- **Admin console home** `/console`: platform health grid (moved from the old dashboard; `/health` now opens to
  `settings.manage` too), integrations to check, recent audit entries, cards. **Integrations**
  `/console/integrations`: Teams (new check), Email, Stripe, Bunny video, file storage, Breathe HR (new summary),
  live checks cached a minute, background work; never a key.
- Retired: `pages/console/DashboardPage.tsx` and `pages/console/CommunicationsPage.tsx` (their parts live on above);
  the unused `/console/overview` and `/console/activity` endpoints stay for now (M36 clean-up).

**Migrations for the user to run (add only, new table):** `engagement 0016_m35_help_articles` (table
`engagement.help_articles`) and `engagement 0017_m35_help_security` (reference RLS). Not run anywhere yet: the
Support home and knowledge base fail until they are. The Finance and Admin pages need no migration (smoke-tested on
dev: every new endpoint 200, 8 to 37 queries).

**Tests written (not run yet, R15)**
- `apps/platform/tests/test_m35_finance_support.py`: each company stream counted once (full, instalments, programme
  seats); waiting figures and attention; orders merged across two tables with a keyset (no repeats); instalment
  states; refunds without postponements; a bad cursor is a 400; permissions (Finance, Company accounts, Support);
  articles cleaned, drafts not public, the address kept after publish, search, categories, duplicate titles, archive;
  Support home figures and the announcements figure only for Admin; integrations without secrets (mocked checks);
  `/health` for Admin and Finance only.
- `core/tests/test_staff_areas.py`: probes for the Finance overview, monthly plans, company billing and
  instalments, Support home and articles.
- `tools/harness/e2e_m35.js`: Finance's three pages; Support's home, tickets, messages and the old link; an article
  written, published, found on `/help`, opened and suggested to a learner; Admin home and Integrations; each area
  closed to the others; dark and phone screenshots with an overflow check.

**Run on dev 2026-12-02:** `engagement 0016_m35_help_articles` and `0017_m35_help_security` applied (owner
connection). Smoke test (rolled back): an article was written (script removed), published, listed in Support, found
on the public list, the article page and categories, and suggested for "I can't reset my password". Every call was 200.
Still owed on the e2e and production branches.

**Reviewer findings (2026-12-02), all fixed unless said**
1. `test_permissions` would have failed: it created the Finance user twice (same email). Fixed.
2. "Still owed", overdue and failed counted the unpaid instalments of refunded, voided or expired packages
   (nothing voids them when a package ends). They are now left out of every figure and filter (`DEAD_UNPAID`);
   new test `test_ended_package_owes_nothing`.
3. Needs attention sent Finance-only staff to Refunds and departures (`companies.manage`). Without that permission
   the row now opens Company billing's refunds to decide. Tested.
4. Suggestions on a new support request needed every word ("I can't reset my password" found nothing). New
   public `GET /engagement/help/suggestions`: any word of 3+ letters except filler words, title hits first, top 3.
   Tested.
5. Health alerts for outside services now link to `/console/integrations`. **Not changed:** `notify_staff` still
   tells every staff member, so non-Admin staff get a link they can't open (true before M35 for most staff
   alerts). Routing staff notifications by permission is left for M36.
6. The Teams tile now drops the cached Graph token before checking, so it really signs in (at most once a minute).
7. `/help` paging: the cursor held the whole title and could pass the 512-character limit. It now holds only the
   id. Tested.
8. **Not changed:** public search also matches words inside the body's HTML tags (for example "strong"). Rare in
   practice; a plain-text search column would need another migration. Noted for M36.
9. Two articles saved at the same moment with the same title gave a 500. Now retried with a suffix.
10. to 14.:
    - The monthly-plans docstring is corrected.
    - "Failed payments" counts failed orders only, matching the page it links to.
    - The health tile type is the generated API type.
    - The Integrations page no longer shows a setting name or guesses the mail mode.
    - Company billing's tabs have real tab panels (`TabsContent`).

**Checks run**
- ruff clean, `manage.py check` and `makemigrations --check` clean, `tsc -b` and `vite build` pass (again after the
  review fixes; the types were regenerated for `/help/suggestions`). Entry chunk
  222.32 kB (+2.9 kB: the new Finance, Support and Admin menu entries and their icons, and the `/help` routes;
  every page is its own chunk).

## M34 Curriculum Quality hub (2026-12-02, built; tests written, run at the end of the day per R15)

Brief: `docs/milestones/M34-curriculum-quality.md`. Plan: `docs/features/role-areas-v1/plan.md` §3, §4 M34.

**Built** (new app `backend/apps/quality/`, endpoints `backend/apps/platform/console/quality.py`, pages in
`frontend/src/pages/staff/curriculum/quality/`)
- **Menu group "Quality":** Overview · Quality checks · Check forms · KSB coverage · Published content · Curriculum
  reports, plus Course approvals and Marketplace catalogue (unchanged). Overview cards follow their pages' permissions.
- **Check forms** `/curriculum/quality/forms`: the provider's own checklists (run on a programme, a module or a
  group; ordered items with guidance); edit, archive, restore. Items keep their keys across edits.
- **Quality checks** `/curriculum/quality/checks` and `/curriculum/quality/checks/:id`: start from a form on a
  target; judge each item met / not met / not applicable with a note; summary; complete (every item judged, an
  action for anything not met); sign off. Actions: what, who, by when, close and reopen (also after sign-off).
  A check copies its form; the target's name is kept on the check.
- **KSB coverage** `/curriculum/quality/ksb-coverage`: per programme, KSBs mapped and the gaps (shared
  `ksb_coverage()` in `console/curriculum.py`, also used by the Curriculum home).
- **Published content** `/curriculum/quality/content`: the provider's programmes and courses with their published
  version, changes or review state, and a version history sheet.
- **Curriculum reports** `/curriculum/quality/reports`: per cohort, progress, completion, OTJ RAG and attendance.
  `learning.records.otj_summary` takes the cohort's weeks so the report doesn't rebuild each learner's schedule.

**Migrations for the user to run (add only):** `core 0006_quality_schema` (CREATE SCHEMA `quality` + grants),
`quality 0001_initial` (tables `quality.check_templates`, `quality.checks`, `quality.actions`) and
`quality 0002_security` (staff-only FORCE RLS). **Run on dev 2026-12-02**; still owed on the e2e and production
branches.

**Tests written (not run yet, R15)**
- `apps/quality/tests/test_quality.py`: KSB coverage and gaps; content list and versions; the cohort report;
  forms keep item keys and archived forms can't start checks; the check flow (start, save, complete refused until
  judged and until an action exists, sign off, locked after); saving a completed check reopens it; module and group
  targets and their errors; permissions per role.
- `core/tests/test_staff_areas.py`: probes for overview, KSB coverage, content, reports and checks;
  `core/tests/test_rls.py`: `quality` added to the domain schemas.
- `tools/harness/e2e_m34.js`: a designer writes a form, starts, judges, adds an action, completes and signs off a
  check, then closes the action; opens KSB coverage, content history and reports; a cohort manager runs checks but
  can't write forms or see approvals; dark and phone screenshots with an overflow check.

**Checks run**
- ruff clean, `manage.py check` and `makemigrations --check` clean, `tsc -b` and `vite build` pass (after the
  review fixes too). Entry chunk 219.45 kB (+2.3 kB: the Quality menu entries, icons and route titles; each page is its own chunk).
- Smoke-tested on dev (rolled back): every Quality endpoint answers 200 (7–20 queries); form, start, save,
  complete refused without an action, complete, last action refused, sign off, close the action. It caught one bug:
  `FOR UPDATE OF` can't name a schema-qualified table, so the check row is now locked by a join-free query first.

**Reviewer findings** (fixed unless said)
- Deleting the last action of a completed "not met" check let it be signed off with nothing to do. The server now
  refuses (`last_action`), sign-off checks again, and the bin is hidden in that case (tested).
- No row locks: a save racing a sign-off (or completing racing an action delete) could leave a signed-off check
  editable or with no outcome. Every write now locks the check row (`select_for_update`) for its transaction.
- Complete with unsaved answers lost its messages (the save remounted the page) and went on after a failed save.
  Save and complete are now one mutation; messages come from the promise.
- Ticking an action waited for the round trip (and would have failed the E2E): it now updates at once and rolls
  back on an error.
- The programme pickers only offered the first 25 programmes, and a reports-only user lost the filter (403). New
  `GET /console/quality/programmes` (all programmes by title, up to 500; read or `reports.view`).
- Cohort report: program settings in one query instead of one per programme; attendance counts only the learner's
  current group's sessions (it could pass 100% after a move). A query-budget test now covers checks, content,
  report and forms.
- A key sent twice in a form gave two items one answer slot: repeats get a new key (tested).
- The Approvals card now counts pending certificates too, like the sidebar badge.
- The OTJ bar used 700 ms with no reduced-motion handling and never animated: now `useFill`, 300 ms,
  `motion-reduce`. The report row's fixed minimum widths could overflow at `lg`: removed.
- Saving a completed check now says it goes back in progress. A test now checks the quality tables keep FORCE RLS.
- Not changed: actions belong to the check, not to an item, so "an action for anything not met" means at least one
  action per check. Linking actions to items would be a model change; ask if wanted.

**Client question 56** (added): a separate Quality permission, and whether sign-off must be by someone other than
the person who ran the check. Built with defaults: run with Build programs or Manage cohorts; forms and sign-off with
Build programs; anyone with that permission may sign off their own check.

## M33 Curriculum Library hub (2026-12-02, built; tests written, run at the end of the day per R15)

Brief: `docs/milestones/M33-curriculum-library.md`. Plan: `docs/features/role-areas-v1/plan.md` §3, §4 M33.

**Built** (services `backend/apps/catalog/library.py`, endpoints `backend/apps/platform/console/library.py`, pages in
`frontend/src/pages/staff/curriculum/library/`)
- **Menu group "Library":** Overview · KSB standards · Week templates · Question bank · Free courses. The Overview's
  cards follow the same permissions as their pages.
- **KSB standards** `/curriculum/library/ksbs`: the standards library outside any programme (the programme's chooser,
  now shared). Open a standard to see its KSBs by kind; builders fetch, upload, write their own and add KSBs; cohort
  managers read only.
- **Week templates** `/curriculum/library/weeks`: saved weeks (components, OTJ and CPD hours, source, times used);
  rename, describe, archive, restore. Builder: a week's menu **Save as week template** (a small button on a
  published programme); a module's menu **Insert a week template** (new week last in the module).
- **Question bank** `/curriculum/library/questions`: questions with tags, filtered by words, tag and type; the
  builder's question form (now a shared `QuestionEditor`) plus tags; archive and restore. Builder quiz editor:
  **Add from bank** (copies in the order ticked) and **Save to the question bank** on each question.
- **Free courses** `/curriculum/library/free-courses`: the catalogue list filtered to the provider's free short
  courses (new `price=free` filter on `/console/curriculum/catalogue`).
- **Copy, never link:** bank questions become new quiz questions; a template becomes a new week with new lecture
  keys, its quiz questions and assignment settings. Only drafts receive copies. Templates are snapshots; live-session
  dates and links, prerequisites, token prices and KSB mapping are not copied; deleted files are left out.
- Every change is audited. Copying into or saving from a course also needs the right to edit that course.
- Deviation from the plan: the bank lives in `catalog` (no `assess` app exists) and is one provider-wide bank with
  tags instead of several banks.

**Migrations for the user to run (add only, new tables):** `catalog 0017_m33_library` (tables
`catalog.bank_questions`, `catalog.week_templates`) and `catalog 0018_m33_library_security` (staff-only FORCE
RLS). Not run anywhere yet: the Library's endpoints fail until they are.

**Tests written (not run yet, R15)**
- `apps/catalog/tests/test_library.py`: bank create, tag cleaning, filters and tag counts; answers checked (no right
  answer, one option, two right on single choice, unknown type, blank without an answer); edit, archive, keyset
  paging and a bad cursor; add to a draft quiz copies in order without repeats (and editing the bank leaves the
  quiz alone); a published quiz refuses; save a quiz question to the bank; save and insert a week (3 components,
  new keys, quiz questions and assignment copied, use count; a later source edit doesn't change it); empty week,
  rename, archive, published programme refuses; permissions per role (designer, cohort manager, tutor,
  instructor); the free filter never returns a programme.
- `core/tests/test_staff_areas.py`: probes for the overview, the bank and week templates.
- `tools/harness/e2e_m33.js`: a designer writes a tagged bank question, creates a programme, adds it to a quiz
  from the bank, saves a quiz question back, saves a week as a template and inserts it into another module,
  archives and restores the template, opens KSB standards and Free courses; a cohort manager sees KSB standards
  only and read-only; dark and phone screenshots with an overflow check.

**Checks run**
- ruff clean, `makemigrations --check` clean, `tsc -b` and `vite build` pass. Entry chunk 217.2 kB (+2.0 kB: the
  Library menu entries, icons and route titles; each page is its own chunk).
- Not smoke-tested on dev: the new tables need the migrations above first.

**Reviewer findings** (all fixed)
- The tag queries used the table name unquoted (`catalog"."bank_questions`): the overview and tag filter would
  have answered 500. Now quoted, and the overview counts distinct tags instead of the 200-row list.
- Copy endpoints only checked "may edit this course", which also lets a staff member who co-teaches an instructor's
  course or runs a company through. Now the provider's own courses only (404 otherwise; tested).
- The bank dropped case sensitivity and the question's picture: both are now columns, kept both ways (tested).
  Migration 0017 was regenerated for this; it had not been run anywhere.
- An archived template could still be inserted (now refused, tested); half-filled matching pairs passed the server
  (now refused, tested); 13+ tags gave a validation error (the first 12 are kept, the form says so).
- The template list loaded every full snapshot: a `summary` column now holds kinds and hours, and the list defers
  the content.
- Teams details of live sessions aren't copied: now written in the brief.
- Frontend: the save-week dialog kept the last name; a "save to bank" error never cleared; closing the bank editor
  lost changes without asking; the KSB page told read-only staff to add standards; the hub used the privacy art
  (now `curriculum`); a builder edit refetched the Library's lists (now left alone).
- E2E: the template restore is now awaited and checked.

## M32 Teaching area (2026-12-02, built; tests written, run at the end of the day per R15)

Brief: `docs/milestones/M32-teaching-area.md`. Plan: `docs/features/role-areas-v1/plan.md` §4 M32.

**Built** (`backend/apps/platform/console/teaching.py`, pages in `frontend/src/pages/staff/teaching/`)
- **Menu:** Today · My groups · Timetable · Registers · Recordings · Marking · Hours to approve · Workshops. A tutor
  lands on Today.
- **Today** `/teaching`: figures (groups and learners, registers to take, work to mark, hours waiting in my groups),
  today's sessions with join link and register, registers to take (finished sessions of the last 30 days with
  nobody marked), the next 7 days.
- **My groups** `/teaching/groups` → **the group** `/teaching/groups/:id`: learners with progress, attendance
  (attended of held) and OTJ (RAG, counted, expected, waiting); the existing session list; **Message the group**
  (a `group_message` notification and email to every learner holding a place, sent once per dialog key).
- **Timetable** `/teaching/timetable`: the Delivery calendar (now `TimetableCalendar`, shared) for my groups'
  sessions and their cohorts' workshops.
- **Registers** `/teaching/registers` (To take / Done) and **Recordings** `/teaching/recordings` (All / No
  recording yet; upload or replace) over my groups' finished sessions, using the existing attendance form and
  upload.
- **Marking** `/teaching/marking`: the studio's marking screen (now `MarkingQueue` + a `MarkingProvider`) saving
  through Teaching's endpoints, for hand-ins and essays from learners in my groups. The studio queue now comes from a
  shared `grading_rows(scope)`; its results are unchanged.
- **Scope:** every endpoint needs `groups.teach` and reads only groups whose tutor is the caller; anything else is
  404. The shared session endpoints (`program_live._group`) now also answer 404, not 403, when a tutor asks for
  another tutor's group or session, so nothing confirms it exists (the M20 test now expects 404).
- The Delivery tutor picker shows each tutor's email (two people can share a name).

**Migration (insert only):** `engagement 0015_group_message_template` (the message wording). Run on **dev**
(2026-12-02, user's OK); still owed on the e2e and production branches. Group messages can't be sent without it.

**Tests written (not run yet, R15)**
- `apps/delivery/tests/test_teaching.py`: Today's figures and registers; another tutor's group, learners, message,
  sessions, attendance (read and write) are 404; registers move to Done once marked and attendance counts; marking
  is scoped (another group's hand-in and file 404, mine passes), and the learner is told; the message reaches only
  my group's learners, and the same key never sends twice; the calendar shows only my sessions and limits the
  range.
- `core/tests/test_staff_areas.py`: probes for Today and Marking.
- `tools/harness/e2e_m32.js`: the Super admin makes a new Tutor a group's tutor (Curriculum › Groups), the tutor
  walks Today, the group (learners, sessions, message), Timetable, Registers (opens the register), Recordings and
  Marking, a group that isn't theirs is not found, then the old tutor is put back (in a `finally`); dark and phone
  screenshots with an overflow check.

**Checks run**
- ruff clean, `makemigrations --check` clean (the data migration is written), `tsc -b` and `vite build` pass. Entry
  chunk 215.2 kB (+2.0 kB: the Teaching menu entries, their icons and route titles; each page is its own chunk).
- Every endpoint answered on dev as a real tutor (16 groups, 48 learners, 4 registers to take, 72 done, 76 past
  sessions for recordings).

**Reviewer findings**
- Fixed: the E2E tracked one page twice (a 404 would fail the run); another tutor's session gave 403 (now 404,
  tested); the file-scope test used a submission id (now real files); "the learner is told" was untested; marking
  from Teaching left the group page's progress stale (all of Teaching, the studio queue and vice versa now
  refresh; approving hours refreshes the group's OTJ); the marking hooks were joined with a cast (now one structural
  type both satisfy); a session still running counted as a register to take (now only finished ones); a retried
  message could send twice (the dialog's key dedupes it); the E2E could leave a group with the wrong tutor.
- Explained: Today's "Hours to approve" counts my groups only ("in your groups"); the Hours page itself also lists
  every learner for someone who is a cohort manager too. Grading another group's essay attempt has no test of its
  own (a quiz with an essay needs a full builder setup); it uses the same scope as hand-ins, which is tested.

## M31 Curriculum Delivery hub (2026-12-02, built; tests written, run at the end of the day per R15)

Brief: `docs/milestones/M31-curriculum-delivery-hub.md`. Plan: `docs/features/role-areas-v1/plan.md` §4 M31.

**Built** (`backend/apps/platform/console/delivery.py`, pages in `frontend/src/pages/staff/curriculum/delivery/`)
- **Delivery** `/curriculum/delivery` (`GET /console/delivery/overview`): cards with live figures for Cohorts, Groups
  (active, needing a tutor, full), Timetables (sessions in 7 days), Holiday calendars and closures (next bank
  holiday), Teams meetings, Workshops, Learner placement (learners with no group), Hours, Seat swaps and Live
  training. A card shows only when the person can open its page (the server sends null otherwise).
- **Cohorts** `/curriculum/delivery/cohorts`: every cohort with programme, dates, status, groups, learners,
  "without a tutor", "no sessions planned"; status and programme filters, search, keyset pages.
- **Groups** `/curriculum/delivery/groups`: a board of every active group of the current cohorts, by cohort; tutor,
  timetable, size bar, "Needs a tutor" and "Full" flags and tabs; cohort, tutor and search filters; **Assign tutor**
  (the existing group update) and **Move learners** for cohort managers.
- **Timetables** `/curriculum/delivery/calendar`: month and week views of live sessions and workshops across
  cohorts, with bank holidays and closures shaded; cohort and tutor filters; a list of days on a phone. Days are
  the provider's (`general.time_zone`); at most 42 days per request.
- **Learner placement** `/curriculum/delivery/placement`: "Not in a group" (tick learners of one programme, pick a
  group, Place) and "Move between groups". `POST /console/delivery/placement` goes through
  `learning.placement.place` per personal or company enrolment, in one transaction, so capacity and company seats
  hold.
- **Closures** `/curriculum/delivery/closures`: moved here from Curriculum Home. Home's quick links now include
  Delivery and Timetables.
- **Menu:** Delivery now reads Overview · Cohorts · Groups · Timetables · Learner placement · Closures and holidays ·
  Workshops · Hours · Seat swaps · Short-course live training.
- Fixed on the way: Curriculum Home's attention icons and three M29 notes used a colour class that doesn't exist
  (`text-*-soft-text`); they now use the real tokens.

**No migrations.**

**Tests written (not run yet, R15)**
- `apps/delivery/tests/test_delivery_hub.py`: cards per role (Cohort manager, Curriculum designer, Finance 403),
  board flags, filters, keyset pages, bad cursor 400, assigning a tutor (designer 403), cohorts list, calendar with
  workshops, the cohort filter keeping programme-wide workshops, the range limit, a designer's workshop has no link,
  placement (full group refused, place, move, other programme refused, designer 403).
- `core/tests/test_staff_areas.py`: probes for overview, groups, cohorts and placement.
- `tools/harness/e2e_m31.js`: hub cards, cohorts, board tabs and tutor change (put back), month and week calendar,
  place and move (and move back), designer read-only, dark and phone screenshots with an overflow check.

**Checks run**
- ruff (check and format) clean; `tsc -b` and `vite build` pass. Entry chunk 213.2 kB (+2.2 kB: the new menu
  entries, their icons and route titles; the pages are their own chunks of 6 to 9 kB).
- Every endpoint answered on dev with real data (8 cohorts, 16 groups, 38 events in five weeks; a 60-day range
  gets 400).

**Reviewer findings, all fixed**
- The test and the E2E expected no Seat swaps card for a Cohort manager, but the default role holds
  `seats.approve_swap`. Both now expect it; a designer is checked for null.
- The Teams card and calendar workshops linked a Curriculum designer to Workshops (cohort managers only). Teams is
  now for cohort managers; a workshop's link is null for readers and shows as plain text.
- Move between groups offered people whose place had ended, so the whole move failed; they are no longer offered.
- The calendar and "today" used UTC; they now use the provider's time zone.
- Ticked learners hidden by a search were still sent; a search now clears the ticks.
- The E2E place step could pass without placing, and "move back" could pick someone else or wait for a toast that
  had gone. It now waits for the group list, checks the POST response and moves the same person back by name.
- A cohort filter dropped programme-wide workshops; duplicate React keys in the calendar; the closures figure
  counted cohort-only closures (the page lists provider-wide ones); with no cohorts the next bank holiday came from
  any division (now the provider's default calendar); the same learner listed twice (own place and a company seat)
  is refused in one request; the board had no cohort filter; the month grid used invalid grid roles (now a list);
  a tampered cursor gave 500 (now 400).

## M30 Curriculum Home and Programmes and courses (2026-12-02, built; tests written, run at the end of the day per R15)

Brief: `docs/milestones/M30-curriculum-home-and-catalogue.md`. Plan: `docs/features/role-areas-v1/plan.md` §4 M30.

**Built**
- **Curriculum Home** `/curriculum` (`GET /console/curriculum/home`):
  - figures: programmes, short courses, cohorts running, learners on programmes (null for what the person can't open);
  - **Needs attention**, from existing data, each line opening the page that fixes it: groups with no tutor, cohorts
    starting within 28 days (or running) with no session planned, programmes and short courses with unpublished
    changes, programmes with KSBs no component covers, and the waiting queues (hours, seat swaps, course approvals,
    live-training requests);
  - quick links, New programme and New short course;
  - Closures and bank holidays (moved from the old programme list until the Delivery hub, M31).
- **Programmes and courses** `/curriculum/catalogue` (`GET /console/curriculum/catalogue`): programmes and the
  provider's own short courses in one list, with kind tabs, status filter (incl. in review), search, unpublished
  changes, cohorts running, learners and last change. A programme opens its page, a course the builder.
- The old programme list (`/curriculum/programs`, `/console/programs`) redirects to the hub's Programmes tab.
- **Menu:** Home · Programmes and courses (with Certificates) · Delivery · Quality (Course approvals and the
  **Marketplace catalogue**, the old Courses page with every course and the categories).
- The builder's trail goes back to Programmes and courses. Curriculum pages say "programme" (British English).
- Builder, programme, cohort and session changes refresh the Home and the hub.

**No migrations.**

**Tests written (not run yet, R15)**
- `apps/delivery/tests/test_curriculum_home.py`: each role sees only its lines; null figures; Finance and learners
  refused; KSB gaps; the hub lists programmes and our courses only, follows permissions and pages by keyset.
- `core/tests/test_staff_areas.py`: probes for both endpoints.
- `tools/harness/e2e_m30.js`: Home, the hub and its tabs, old links, New short course, narrower roles, dark and
  phone screenshots with an overflow check.

**Checks run**
- `tsc -b` and `vite build` pass. Entry chunk 211.0 kB (+1.1 kB since M29: the new route titles and the area
  `homeFor` lists; the menus stay in the staff chunk).
- ruff is clean. Both endpoints answered 200 on dev with real data (Home: 5 programmes, 13 short courses, 4 cohorts
  running, 32 learners).

**Reviewer findings, all fixed**
- The "Programmes and courses" quick link showed for people who can enter Curriculum but not open the hub (seat
  swaps or companies only). Home now sends `links.catalogue`.
- Home's queue lines went stale after a decision: the global mutation refresh now covers Curriculum Home as well
  as the badges. Changing a programme's KSB standard, its KSB map, or a standard refreshes Home's KSB line.
- The KSB gap count now matches the KSB tab: only components of each programme's newest version count, and
  every programme is checked (not the first 50 by title).
- "Published" no longer lists rows shown as "In review"; a sent-back version counts as unpublished changes.
- The hub's learner count uses the same rule as Home's (`holds_place`).
- Home counts only the four queues it shows (it used to run every badge count).
- The old `/curriculum/programs?q=…` keeps its search; "Clear filters" also clears the kind; empty-state wording
  follows what the person can create; "1 cohort" and "1 learner" read right on a phone.
- `CompanyCourseDialog` moved to `programme-parts.tsx`, so Home and the hub no longer load the Courses page; unused
  `ProgramRow` removed. Entry chunk unchanged at 211.0 kB.
- Test added: a Company accounts person gets no hub link and a 403 from the hub.

## M29 People area and staff invites (2026-12-02, built; tests written, run at the end of the day per R15)

Brief: `docs/milestones/M29-people-and-staff-invites.md`. Plan: `docs/features/role-areas-v1/plan.md` (R2, R3, R6, R9,
R13, R14).

**Built**
- **People home** `/people`: one card per section the person may open (Staff, Roles and permissions, Learners,
  Instructors, Companies and employers), each with its figures. `GET /console/people/overview` returns null for a
  card the caller can't open.
- **People › Staff** `/people/staff`:
  - a list of everyone on the staff (search, status, role filters, keyset pages) with roles, main area, status and
    last sign-in;
  - **Invite staff**: up to 20 emails at once, roles, main area and job title;
  - **Invitations**: resend (a fresh 7 days) or withdraw;
  - a side sheet per person to change roles, main area and job title, and to suspend or reactivate.
- **Accept page** `/staff/invite/:token`: who invited you, the roles and the area; Accept lands in the main area.
- **Roles and permissions** (renamed from "Staff roles") shows the areas each role opens.
- **Main area (R6)**: `/me` has `staff_main_area`, sent only while the person's roles still open it. Sign-in lands
  there, otherwise in their first area.
- **Rules** (`apps/identity/staff_invites.py`):
  - nobody gives or takes a role holding access they don't have themselves (superusers exempt), and nobody suspends
    someone whose roles they couldn't give;
  - accepting needs the signed-in account to own the invited, verified address (when verification is required);
  - accepting adds the roles and never removes any;
  - suspending switches `is_staff` off and keeps the roles; nobody suspends themselves; the last role manager can't
    be suspended or lose the role.
- **Permissions:** new `people.invite` (invite, edit and suspend staff) and `inclusion.view` (the inclusion pages, was
  `roles.manage`).
- **Roles:** built-in Admin is renamed **Super admin**. New built-in **People manager**.
- Every change is in the audit log (`staff.invite`, `staff.update`, `staff.suspend`, …).

**Migrations** (0010 and 0011 applied on the `dev` branch on 2026-12-02 at the user's request; `e2e` and production still need them)
- `identity 0010_staff_invites`: three new tables (`staff_invites`, `staff_invite_roles` staff only;
  `staff_profiles` read by its own user). Additive.
- `identity 0011_people_manager_role`: data. It adds `people.invite` and `inclusion.view` to every role holding
  `roles.manage`, inserts "People manager", and renames the built-in "Admin" role to "Super admin" (the one rename
  the user approved on 2026-12-02). Nothing is removed.
- Also still waiting from earlier today: `delivery 0008_min_one_seat` on the `e2e` and production branches.
- On a branch without 0010, the People home and Staff pages fail, and `/me` fails for staff because it reads
  `staff_profiles`.

**Tests written (not run yet, R15)**
- `apps/identity/tests/test_staff_invites.py`: accept and land with exactly the invited roles; several emails; no
  invite without `people.invite`; a People manager can't give Super admin; the main area must be opened by the
  roles; revoked, expired, tampered and someone else's links refused; unverified address refused; suspend and
  reactivate; no self-suspend; last manager; edit roles and area; overview cards follow permissions; the data
  migration.
- `core/tests/test_staff_areas.py`: new probes for People › Staff, the People home and the inclusion pages.
- `tools/harness/e2e_m29.js` (with `e2e_staff_invite_token.py` standing in for the email): home cards, invite, accept
  and land in Teaching, suspend and reactivate, People manager can't tick Super admin, role area chips, dark and
  phone screenshots with an overflow check.
- Renamed "Admin" → "Super admin" in the test factory, `test_programs.py`, `e2e_staff.py` and `e2e_m27_setup.py`.

**Checks run**
- `tsc -b` and `vite build` pass. Entry chunk 209.9 kB (+1.1 kB: the accept route and the main-area landing).
- ruff check and format are clean; `makemigrations --check` is clean.

**Reviewer findings, all fixed**
- **Critical, escalation through Roles and permissions.** People manager holds `roles.manage`, and the roles
  endpoints didn't check "no more than you hold": they could widen their own role, build an all-powerful role, join
  Super admin or strip a Super admin. Now creating, editing or deleting a role, and giving or taking one, is refused
  (403) when the role has access the caller lacks (superusers exempt).
- **High, suspended staff looked like learners.** A suspended Super admin (is_staff off) lost the staff-account guards:
  someone with `people.manage` could change their sign-in email. `identity.services.is_staff_account` (staff, or has a
  staff profile) now guards account edits, account suspend, anonymise and `can_delete`, and the Learners list and its
  figures leave staff out. Editing a staff account also needs the editor to hold all of the person's access.
- Revoke, resend and the refresh of a pending invitation lock the row, so none can interleave with an accept.
- Two invitations to one email at the same moment queue on a per-email lock (no new migration needed).
- Only a superuser edits, suspends or reactivates a superuser; a superuser can be given any main area.
- `LoginPage` reads `/me` with the generated `MeOut` type, not a hand-written one.
- Accepting checks the expiry again under the lock, and checks the sender still holds the access (an invitation from
  someone since suspended stops working).
- The staff sheet sends a main area only when it was changed, and stays open on the person after a change that a
  filter would hide.
- Tests for each are in `test_staff_invites.py` (written, not run).

**Landing without a main area (user request, same day)**
- Each area now has "home" permissions: the ones that make it someone's real job (`homeFor` in
  `lib/area-entry.ts`, `AREA_HOME` in `core/staff_perms.py`). Staff with no main area land in the first area whose
  home permissions they hold, else their first area. A side door no longer decides: `companies.manage` opening
  Curriculum's live training, or `people.view` opening People.
- Result per default role: Super admin, Curriculum designer, Cohort manager → Curriculum; Tutor → Teaching;
  People manager and Company accounts → People; Finance → Finance; Support → Support. This also fixes the M28 notes
  "Support staff land in People" and "Company accounts lands in Curriculum".
- The invite dialog and the staff panel suggest the same area (`home_areas` on each role option).
- Test: `DefaultAreaTest` in `test_staff_invites.py` (written, not run).

## M28 Areas foundation (2026-12-02, built; tests written, run at the end of the day per R15)

Brief: `docs/milestones/M28-areas-foundation.md`. Plan: `docs/features/role-areas-v1/plan.md` (R1–R15).

**Built**
- **Six staff areas**, each with its own sidebar, artwork and tab titles:
  - Curriculum `/curriculum`, Teaching `/teaching`, People `/people`, Finance `/finance`, Support `/support-desk`;
  - the Admin console `/console`, now only settings, the audit log and inclusion.
- **One shell** for all of them: `pages/staff/StaffAreaShell.tsx`.
  - It keeps the 2-step sign-in gate, the badges and one search across every area the person works in.
  - Someone outside an area sees "This area isn't part of your job", with links to their own areas.
  - A page they can't open says so. An area home they can't open (the Finance overview without `finance.view`)
    sends them to their first page instead.
- **Registry:**
  - `lib/area-entry.ts` (small, main bundle) says who may enter each area, and is used by Switch to and sign-in.
  - `lib/areas.ts` (staff chunk) holds the menus and artwork. In development it checks that the two lists agree.
- **Menus:** `features/staff/nav.ts`. `features/console/nav.ts` keeps only the admin list.
- **Routes:** `app/staff-routes.tsx`. Every page is moved, not rebuilt; the table is in the brief.
  - Old `/console/...` addresses redirect to the new ones, keeping the query and hash.
  - `/console?…` and `/console#health` (the old dashboard, and the health alert's link) open the Finance overview.
  - Old `/console/otj` links open Teaching for a tutor and Curriculum for a cohort manager.
- **Hard-coded links** in 15 console pages point at the new addresses.
- **Instructor studio** is for marketplace instructors only (R4).
  - Staff build provider courses and programmes in Curriculum at `/curriculum/build/:id/…`. This differs from the
    brief's `/curriculum/courses/:id`, which would clash with the Courses list.
  - Old studio builder links forward there, keeping the query and hash.
  - The builder's trail and Back go to the programme or to Courses. The Pricing tab on a provider course needs
    `finance.manage`.
- **Switch to** lists each staff area the person may enter. Staff land in their first area after sign-in (order:
  Curriculum, Teaching, People, Finance, Support, Admin console) until M29 stores a main area. `?next=` wins.
- People: the Students tab is renamed "Learners".
- `named()` (`lib/preload.ts`) now passes props through, for the area shells.

**Bug fixed (found by the reviewer; it existed before M28 on the server)**
- Any staff account could open a provider course in the builder and change its price.
- `studio.editable()` now needs `courses.manage` for a provider course and `programs.build` for a programme.
- `PUT /studio/courses/{id}/price` on a provider course needs `finance.manage`.

**Tests written (not run yet, R15)**
- `core/tests/test_staff_areas.py`:
  - 11 probes across the six areas, for every default role, plus a staff account with no role and a learner;
  - the builder and pricing rules above.
- `tools/harness/e2e_m28.js`: landing per role, Switch to, closed areas, old links, the studio, and dark and phone
  screenshots with an overflow check.

**Checks run**
- `tsc -b` and `vite build` pass. The entry chunk is 208.8 kB (+1 kB): Switch to reads only `area-entry.ts`.
- ruff is clean. No migrations.

**Reviewer findings left for later (with reasons)**
- **Cohort managers don't see Teaching.** They lose "My groups", but that page only lists groups they tutor.
  Their Hours and Workshops are in Curriculum.
- **Some cross-area links open "no access" for people without that area.** Examples: Courses › "Course reports"
  (Finance), and Finance overview › "Pending approvals" and "View all" activity. These are reviewed in M30 and M35,
  when those pages are rebuilt.
- **Sign-in from the Organisation tab:** staff who also run a company land in their staff area, not `/business`.
- **Odd landings until M29 adds a main area:** Support staff land in People › Learners. The "Company accounts"
  role lands in Curriculum › Short-course live training.
- **Staff who run a company but aren't instructors** can no longer open their company's courses through the studio.
  This was already the case for company admins without the instructor flag.

## Everyone can learn and buy for themselves; "Buy seats for your team"; one seat minimum (2026-12-02, user decision)

- **Learning for yourself is the default (replaces M25 V1 and V6).** Company accounts (organisation sign-up) now have the
  full marketplace, like every account. `account_kind` still decides where they land after signing in (workspace first).
  - Backend: every `require_personal` refusal is removed (commerce cart, checkout, wishlist, plans, tokens; studio
    "apply to teach").
  - Frontend: `useVisibility().shop` and `useNavWho().shop` are always true. Removed: the "Also learn for yourself" menu
    item and dialog (`LearnForYourself.tsx`), `CompanyShopNotice`, `CompanyAccountGate` (which sent company accounts away
    from shop pages and forced them into their company), and the hidden Marketplace entry in Switch to.
  - Left in place: the `POST /identity/me/personal` endpoint and `make_personal` (nothing calls them now). Some
    `shop ? … : …` branches in the layouts are now always true, and `companyBottomNav` is unused.
- **Course page:** company owners and admins see **Buy seats for your team** under the buy buttons, as well as Add to
  cart. A course opens `/business/marketplace?tab=courses&q=<title>`; the Marketplace now reads `?q=` into its search.
  A programme opens the Programmes tab.
- **One seat minimum for programmes and modules** (courses already allowed one):
  - `ProgramSetting.min_seats_per_line` default 2 → 1. Migration `delivery 0008_min_one_seat` changes the column
    default and moves saved programme settings above 1 down to 1 (no rows added or removed).
  - **Applied on dev** with the user's OK: the 4 programme settings are now 1. e2e and production still need it.
  - **The Team plan keeps its minimum of 5** (user decision). The Billing page still says "At least 5 seats"; it now
    writes "seat" or "seats" correctly.
  - Not changed: `corporate.LiveCohort.min_learners` (how many people a live cohort needs to run; default already 1).
- Checks: ruff, the format check, `makemigrations --check` and `tsc -b` pass. No tests run (user decision for today).
  `identity.tests.test_account_kind` and the M25 E2E script still expect the old shop refusals; update them in the
  next test round.

## Company sign-up: false "Leave without saving?" fixed, billing details required (2026-12-02, user request)

- **Bug:** after **Create company** succeeded, the "Leave without saving?" prompt still appeared.
  - Cause: the form turned off the unsaved check only while saving. After the save, `isPending` went false and the
    form reported the name field as unsaved again, just before the move to `/business`, so the move was blocked.
  - Fix (`CompanyStartPage.tsx`): the check also stays off once the save has succeeded (`!signup.isSuccess`).
- **Leave warning:** it now covers every field. Before, it only watched the company name.
- **Required (user decision):** legal name, address line 1, town or city, postcode and country. VAT and address line 2
  stay optional.
  - Billing details is no longer a folding section, so the required fields can't be hidden.
  - The button stays disabled until all of them are filled.
  - Only the form checks them; the server still accepts a name alone. No format checks (user decision).
- Checks: `tsc -b` passes. No tests were run (user decision for today).
- **Follow-up:** `e2e_m24.js` and `e2e_m25.js` fill only the company name, so they need the billing fields added
  before the next test round.

## Merge of main (navigation upgrade) into company-signup (2026-11-30)

Every conflict was resolved by keeping both sides:
- **Kept from main:** the navigation structure (one menu list per area, tabs, Switch to, search and jump, leave-without-saving, live badges).
- **Your rules, added to the new menus** in `lib/nav.ts` (`shop` and `instructor` flags) and `nav-access.ts`:
  - company accounts see no shop links in the learner sidebar, avatar menu, phone drawer and bottom bar;
  - only instructors see the studio Money pages;
  - every console entry carries its area permission (`features/console/nav.ts`), matching the server since `identity 0007_console_area_permissions`. A page someone can't open shows "No access", and staff without the dashboard are sent to the first page they can open;
  - Marketplace is in the business menu;
  - the Switch to menu keeps company accounts in their company.
- **Console search and badges:** main's new groups and counts, each behind its permission.
- **`MeOut.staff_permissions`:** was declared twice after the merge. Now one typed list with all 15 codes, as `test_me_permissions` requires.
- **Migrations:** `identity 0009_merge_admin_seat_swaps` joins the two `0007`s. It has no operations, because both only add codes after checking first.
  - Dev already has both `0007`s; only `0009` (one row in `django_migrations`) is waiting.
  - e2e and production still need main's `0007_admin_role_seat_swaps`.
- **`NEEDS-USER.md`:** main's question is now #5.
- **Checks:** ruff, the format check, `makemigrations --check`, `tsc -b` and `vite build` pass (entry 207.8 kB: main's 202 kB plus M24–M27). The end-to-end scripts haven't been re-run since the merge.

## Company library: only own, plan and bought courses (2026-11-30, user decision "option A")

**Decision.** This replaces the old rule that every company could assign the whole LearnHub library for free. A company's library now has three kinds of course:
- its own courses;
- the courses in its business plan, if it has one;
- the courses it bought seats on in the Marketplace.

Bought courses use one seat per person. When seats run out, everyone else waits. They get a seat automatically when more are bought.

**Backend**
- New `apps/corporate/library.py`:
  - `free_rule`, `company_library`, `is_free`;
  - `free_seats` and `free_seats_by_course`;
  - `take_seat` uses the oldest purchase that still has a seat;
  - `fill_seats` gives seats to the people requirements are waiting on;
  - `waiting_for_seat`;
  - `seats_bought` runs the compliance refresh after the commit.
- `org/api` library: built from `company_library`, and each course has a new `seats_free` field (null means free).
- `corporate/assign.seat_check`: no seat check for free courses. Seats already bought stay usable after the package is switched off (`offering_id` is then null).
- `compliance/engine`:
  - `_enrol` only enrols on free courses directly;
  - `sync_assignments` ends with `fill_seats`.
- `RequirementOut.waiting_for_seat` added.
- `seats_bought` is called when a purchase is paid: checkout fulfilment, an instalment plan paid in full, and an accepted quote.
- `corporate/services.allocate_seat`:
  - takes `actor_id` when a requirement gives the seat. The history and audit lines name the person who made the requirement, because the audit table's RLS needs a user.
- No migrations.

**Frontend**
- Library page:
  - each bought course shows how many seats are left;
  - the description is new;
  - the empty state links to the Marketplace.
- Requirement form: shows seats left for each course, a seat notice, and a "no courses yet" link.
- Requirements page: "Waiting for a seat" with a link to buy more.
- The Assign seat notice handles a course that is no longer on sale.
- Refreshing compliance also refreshes the library.

**Tests**
- `core.tests.test_api_business`:
  - the library starts empty;
  - a requirement on a course the company hasn't bought gives `not_in_library`;
  - new `test_a_requirement_on_a_bought_course_uses_seats_and_waits_for_more`: 2 seats for 5 people means 2 enrolled and 3 waiting; buying 5 more gives 5 enrolled, 0 waiting and 2 seats free.
- `apps.corporate.tests.test_company_http`:
  - the per-seat assign test is rewritten;
  - new `test_seats_bought_stay_usable_after_the_package_is_switched_off`.
- The targeted reruns pass, as do the type check and the build.

**Dev data (read only)**
- Brightwater, KBC and Northwind are unaffected. They have no requirements on courses they haven't bought, and nobody is waiting.
- New test companies now start with an empty library, as intended.

## M24 Organisation setup wizard (2026-11-29, built)

Brief: `docs/milestones/M24-org-setup-wizard.md` (decisions W1–W14). `/business/start` is now one guided flow in
five steps: Your company → Your order → Payment → Invite your team → Ready.

**Built**
- **Company step (W10, W12):**
  - optional folding sections: billing details (legal name, address, VAT number), about your company (size,
    sector) and brand (logo, colour);
  - the company's domain is the owner's email domain. Webmail never becomes a domain: the setting
    `companies.webmail_domains` lists about 50 UK, EU and global providers and can be edited in the console.
- **Seats (W1–W3, W14):** the minimum seats per line applies only the first time a company buys that item. Payment
  is one-off by card, as in M22.
- **Invite your team (W5, W6, W13):**
  - paste email addresses or upload a CSV, and choose what each person gets: a seat or "join only";
  - every row is checked before anything is sent;
  - someone already in the company gets the seat at once; a new person's seat is **held** for their invite
    (`ProgramSeatHold`) and becomes theirs when they accept;
  - a revoked or expired invite frees the seat (worked out live, with no job);
  - inviting the same person again moves the held seat to the new invite;
  - the step can be skipped. Owners and admins only.
- **Top-ups (W4, W14):** "Add seats" in the wizard and on the Seats page. Any number from 1, at today's price, paid
  by card. From the wizard, Stripe returns to "Invite your team" with the list as it was (kept in this browser tab).
  People chosen for the full item move to the new seats.
- **Leavers (W8):** removing a person returns each seat they haven't started to the pool. A started seat stays used.
- **Asking to join (W7):**
  - a person with a verified email on the company's domain sees a "Your company uses LearnHub" banner on My
    learning and can ask to join;
  - admins approve or decline on the Invitations page; approving makes a free learner membership in the top unit;
  - both sides are notified (two new wording rows);
  - the company's member limit applies, as it does for invites;
  - after a "no", asking again within 7 days returns that answer without notifying the admins again;
  - Settings has a switch to turn asking to join off.
- **Ready step and checklist:** a list read from the company's data (invite, give seats, brand, departments,
  required training). It shows on the wizard's last step and as a card on the company overview (admins only; can be
  hidden on this device). "Give seats" appears only once the company has bought seats.
- **Receipts (W11):**
  - the company keeps ONE Stripe customer, shared with the Team plan, quotes and the billing portal;
  - each checkout updates it with the current legal name and address;
  - the VAT number goes in the customer's invoice custom field.

**Changed from M22 (by W13):** only owners and admins give seats. Managers could before, inside their own units; the
"Give a seat" button is now hidden from them. Swap requests are unchanged.

**Not done / differences from the brief (for the planner)**
- **W4:** after a top-up is paid, the waiting person is not placed automatically. The admin is brought back to their
  kept list and sends it. This avoids storing invitations on an unpaid order.
- A top-up is a new order line, so the item shows as two lines. They are told apart by "N left" in the menus.
- **W8:** a seat goes back to the pool only if it is "not started" (as brief §6 says). The program's swap cut-off is
  not used for leavers. Confirm which rule is wanted.
- If a held seat can't be given when the person accepts (for example, the intake is full), it goes back to the pool
  and the server logs it. The admin isn't told yet.
- **Team plan (W9):** unchanged. Its member limit and the program seats remain two separate things.

**Bugs found and fixed (screenshots and the reviewer agent)**
- **Billing details:**
  - editing them cleared the company's Stripe customer, which cut off the Team plan and the billing portal;
  - a company that already had a customer never sent its details.
  - Fixed: keep the one customer and update it.
- **Holds:**
  - inviting someone again revoked their invite, and the held seat went with it;
  - inviting them again with the same item counted the seat twice.
  - Fixed: the hold carries over.
- **Locks:** two admins inviting at once could deadlock. The lines are now locked in a fixed order.
- **Join requests:**
  - approving ignored the member limit;
  - each new request after a "no" emailed every admin again.
- **Webmail list:** too short for UK providers (BT, Sky, Virgin Media and others).
- **Stale data:**
  - removing a person, inviting and approving a join request now refresh seats and the checklist;
  - the join banner refreshes after 30 s instead of 5 minutes.
- **Error state:** the checklist now shows one instead of disappearing.
- **Types:**
  - the billing address in the API response is now a typed `SeatAddressOut`;
  - "X of Y given" now says "taken", because held seats count.
- **Screens:**
  - the seats artwork sat behind the page title and the stepper;
  - the seat menu on each invite row cut off long names (each row now stacks).
- **E2E timing:**
  - M3 sign-in now waits for the CSRF cookie;
  - the roles script waits for the console menu to load.

**Verified**
- Backend, after the reviewer fixes, 134 tests OK in 42 min. The run covered:
  - `apps.org`, `apps.corporate` (including the 13 `test_setup_wizard` tests) and `apps.engagement`;
  - `core.tests.test_rls`, `core.tests.test_api_contract` and `core.tests.test_query_budgets`.
- Ruff check and format are clean, and `makemigrations --check` is clean.
- Frontend: `tsc -b` passes. `vite build` main chunk 147.7 kB (was 146.4).
- `e2e_m24.js`, 6 steps, no console errors and no 5xx:
  1. signup with details;
  2. order and pay;
  3. invite with held seats;
  4. top-up of one seat;
  5. the invited person accepts and gets the seat;
  6. ask to join and approval; then settings, checklist, phone and dark mode.
- Earlier E2E: M6 and demo pass. M3 and roles failed on timing first; after the wait fixes, M24, M3 and roles all
  pass again on the final build.
- e2e branch migrated: org 0004–0005, corporate 0019–0021, engagement 0014.

**Migrations for the user (dev and production, `python manage.py migrate --database owner`; all additive)**
- `org 0004_setup_wizard`: new company columns, with defaults.
- `org 0005_join_requests_security`: new table `org.join_requests` and its RLS.
- `corporate 0019_program_seat_holds` and `0020_program_seat_holds_security`: new table and its RLS.
- `corporate 0021_program_seat_event_held`: a new choice only, no SQL change.
- `engagement 0014_company_join_templates`: inserts two notification wordings.

## Company courses from "Personal" (NEEDS-USER #4, option A) (2026-11-29, user decision)

A learner's assigned company course now shows on My learning and works in the player and Q&A from the "Personal"
workspace, without choosing the company under "Learning as" first.
- **Database:** two migrations that only ADD read policies. Nothing is dropped or rewritten, and writes are unchanged
  (learner progress writes already allowed active members).
  - `catalog 0015_member_read`, via the new `core.rls.member_read`:
    - courses: readable by an active member of the owning company, only for the courses they are enrolled on;
    - course content tables (versions, sections, lectures, modules, quizzes, media, …): readable by active members.
      That's what they already read after switching to the company, so nothing new is exposed.
  - `engagement 0013_member_qa`: active members read Q&A and announcements on their company's courses, and write
    their own questions, answers and votes.
- **Tests:** new `apps.learning.tests.test_company_course_personal` (3/3 pass):
  - My learning, the player, completing a lesson and asking a question all work from Personal;
  - a company course she isn't enrolled on stays hidden, and nothing is in the public catalogue;
  - a non-member sees nothing, and a leaver loses the course.
- **e2e branch:** both migrations applied. `e2e_m6.js` step 4 no longer switches company.
- **Checked after the user migrated dev (2026-11-29):**
  - The new rules cost almost nothing: on dev, the lecture query with them runs in 0.3 ms inside Postgres, and the
    membership lookup runs once per query (an InitPlan). Each query takes ~65 ms in total, which is the network
    round trip to Neon, the same as before.
  - The 20 s request and the stuck course page earlier came from a test suite loading the shared harness at the
    same time, not from the policies.
  - M6 rerun passes 13/13. Step 4 now passes in "Personal": the company course and its upcoming deadline both show.
  - Still not run: the full RLS, query-budget, learner, catalog and engagement suites (user said to leave them).
- **Migrations:** dev is done (the user ran `migrate --database owner`: catalog 0015, engagement 0013).
  Production still needs them, plus identity 0007.

## Test round for the 2026-11-28 work (roles, seeded programs, page width) (2026-11-28, user request)

**Backend.** The new tests (`core.tests.test_console_role_access`, `apps.catalog.tests.test_studio_shared_video`,
`apps.delivery.tests.test_seed_programs`): 15/15 pass. One test failed once on leftover rows in a reused test
database and passed alone.
- **Full suite, first run** (`test_lms_full`, ~3.3 h, started before the unlock fix): 542 tests, 9 failures and
  31 errors, all from test setup after the roles change, none in app code:
  - 31 `staff_roles_name_key` duplicates: `ProgramBase` (`test_programs`, reused by seats, buying, live, records)
    and `InclusionBase` created the "Admin" role again after `f.users()` had already created and assigned it.
    They now reuse it (the Tutor role is still made there). `factories.admin_role` creates it as a system role.
  - 9 console tests answered 403: `CommerceBase`'s staff account had no role (a staff account with no role sees no
    console area since the roles change). It now holds Admin.
  - Then `test_records` failed only on weekends: a teaching week ends on its Friday, so on a Saturday the current
    week is already owed (180 expected minutes, not 120). The test now works out the expected value the same way.
    The app's behaviour is correct.
  - The 13 affected modules rerun: 81 tests, all pass (records 3/3 after the date fix).
- **Full suite, final run** (2026-11-29, on the final code including the unlock fix): `Ran 546 tests … OK
  (skipped=1)`, ~3.4 h. Ruff and `makemigrations --check` clean.
- Why the earlier runs deadlocked: another process was running tests on the shared `test_lms` database at the same
  time, opening a connection every few seconds. Each run also closes the other sessions on its database when it
  starts, so the two runs broke each other. Our runs now use their own databases through the existing
  `TEST_DB_NAME` setting (`test_lms_programs`, `test_lms_full`). The other run was left alone.

**e2e branch** (the disposable one; never dev or production):
- The 44 pending migrations applied there (user request "run the e2e tests", NEEDS-USER #3 option A), including
  `identity 0007`. `showmigrations`: 0 pending.
- `seed_programs` run there: PCP, MM, ME and MBA seeded.
- One existing row changed: a leftover test video library (`vz.test`) was a second "default" library, so some
  test videos got thumbnails at an address that doesn't exist. Its `is_default` is now false. Nothing deleted.

**Harness fixes** (`tools/harness/`):
- `e2e_staff.py`: the staff account holds the Admin role (a staff account with no role now sees no console area).
  Role names after the password add one staff member per role.
- The harness uses its own Redis database (`redis://localhost:6379/9`, `E2E_REDIS_URL` overrides it) in `serve.py`,
  `lib.js` and `on_e2e.py`. A dev Celery worker on the same Redis was taking half the e2e tasks and running them
  against the dev database (they found nothing and did nothing), so M3's compliance statuses never appeared.
- `e2e_course.py`: the course title carries the run's timestamp (`Every Lecture Type (E2E) <stamp>`). Earlier runs
  left many courses with the same name, so the M6 and demo search steps matched several.
- `e2e_m4.js`: "Next" waits for the address to change, and the loop waits up to 5 s for the quiz or assignment
  before moving on. It was reading the previous lesson's page and skipping past the quiz. Failed requests are
  listed by address.
- `e2e_m6.js`: the footer now has a real privacy policy (Q29, 2026-11-16), so the check is "the link opens
  /privacy", not "no Privacy link". Applying to teach needs an account, so a visitor clicking "Teach on LearnHub"
  goes to sign-in and back to /teach. The script was written before both changes; neither is a regression.
- New `e2e_roles.js`, 6 steps:
  1. Curriculum designer: only programs and courses, "no access" on money pages, no studio Money.
  2. The four seeded programs: module 1 has a video, a quiz and the module task, and no reflection.
  3. Support: no announcements, templates or earnings.
  4. Finance: dashboard and payouts, not courses.
  5. Admin: every area.
  6. Page width: 90% on a wide screen, no sideways scroll on a phone.

**Real bugs the E2E runs found and fixed** (both older than today's work, in the B2C token flow):
1. **Unlocking with tokens answered 500 on every real request.** `platform.content_entitlements` is staff-write
   only (FORCE RLS), and a learner's own request has no staff key. The service tests wrapped every call in a staff
   context, which hid it. Fix (`apps/commerce/unlock.py`): after the service's own checks (price, balance, the
   spend), only the grant (entitlement, its link on the spend, the enrolment) runs as a narrow elevated write, for
   that user only. New `UnlockHttpTest` calls the real endpoint as the learner. Without the fix 2 of its tests fail
   with the same RLS error.
   - Reviewer round: only the entitlement insert is elevated now (`_grant`). The spend link and the enrolment
     don't need the staff key, so they run as the learner.
   - Two unlocks at the same time (two tabs) used to give a 500 on the unique constraint. The second is now refused
     as "already unlocked" (409, which the page treats as success) and its spend rolls back. Tested, as is the
     enrolment that opens the player.
   - Unlock and course-access tests: 24/24 pass. M6 re-run on the final code passes.
2. **After an unlock, the learner wasn't taken to the player.** The unlock hook refreshes the course, which removes
   the Unlock button, and React Query skips per-call `mutate(…, { onSuccess })` callbacks of an unmounted component.
   `features/b2c/UnlockButton.tsx` now awaits `mutateAsync`. M6 step 5a checks it.

**Harness bugs, not app bugs** (each one hid a real result):
- `e2e_m4.js` deleted the handout file before the browser finished uploading it. The upload step passed anyway (it
  waited for the word "handout", which the lesson title already contains), so a lecture file was never attached in
  23 harness runs. The step now waits for the file's "Download <name>" button. The file really attaches (checked in
  the database). Bunny's embedded-player probes and telemetry (`*.bunnyinfra.net`, `rum-metrics.bunny.net`) and
  cancelled requests no longer fail the run; any other failed request still does, with its address.
- `e2e_b2c.py`: a paid course needs its token price before it can be submitted (B2C publish checklist), so the
  fixture sets it first.
- M6 and demo: several checks matched more than one element after later screens added similar wording (the
  footer's "Verify a certificate", "Pricing tools", "No pending invitations", the course subtitle, and the header
  "Courses" link). Headings are matched exactly now, and the stats checks look only in the side column. The plans
  page heading is "Choose how you want to learn." since the B2C redesign.

**Open, for the user (not changed):** a learner's assigned company courses show on My learning only while that
company is chosen under "Learning as" in the account menu. Signed in as "Personal", company-owned courses aren't
readable (catalog RLS reads a company's private courses only in that company's context), so a learner who never
switches sees "No courses yet". The M6 learner now switches first, as designed. Changing it means widening a
database policy, which needs the user's decision.

**E2E results:** every script passes: `e2e_roles.js` (6/6), M1, M2, M3, M4 (32 steps), M5, M6 and demo. The final
clean run of the whole set is recorded below.

## Staff roles: every console area has a permission (2026-11-28, user request)

Problem: only the Programs pages and inclusion checked permissions. Every other console area (sales, payouts,
commissions, pricing, people, companies, settings, audit) was open to any staff account, and the Studio showed
"Sales & earnings" and "Payouts" to staff building programs. User decisions: the role matrix below as proposed;
Curriculum designers get programs **and** courses; the existing Admin role may be updated on Neon.

- **Permissions** (`core/staff_perms.py`): new `courses.manage`, `people.view`, `people.manage`, `finance.view`,
  `finance.manage`, `payouts.manage`, `support.manage`, `companies.manage`, `settings.manage`. `AREAS` maps a console
  area to (read code, change code); `console.common.staff(request, area)` checks the read code for GET and the
  change code otherwise. 25 console modules now name their area (courses, people, finance, payouts, support,
  companies, settings). `people.manage` was added so Support can view people but not suspend or approve them.
- **Mixed pages:** the dashboard needs `finance.view` (others land on their first allowed page); header search
  shows only result groups the person may open; sidebar badges are 0 for areas they can't open; the price-tier
  list is readable with `finance.view` or `companies.manage` (company packages need it).
- **Default roles:** Admin (all), Curriculum designer (programs.build, courses.manage, reports.view), Cohort manager
  (cohorts.manage, seats.approve_swap, reports.view), Tutor (groups.teach), new Finance (finance.view/manage,
  payouts.manage), new Support (support.manage, people.view), new Company accounts (companies.manage).
- **`/api/v1/identity/me`** returns `staff_permissions`; types regenerated.
- **Frontend:** console menu items carry `perm`; ConsoleShell hides what the person can't open, sends `/console`
  to the first allowed page without `finance.view`, and shows "You don't have access to this page" for a blocked
  menu path. Studio hides the Money section, and `/studio/revenue` and `/studio/payouts` redirect, for anyone who
  isn't an approved instructor.
- **Migration `identity 0007_console_area_permissions`** (adds only): Admin gains all new codes, Curriculum designer
  `courses.manage`, Cohort manager `seats.approve_swap`; inserts Finance, Support, Company accounts; staff with no
  role get Admin. Writes use queryset updates on the owner connection with the staff key (FORCE RLS).
  **Applied on dev 2026-11-28** (user approved). Still to run on e2e and production.
- **Reviewer findings fixed:**
  - `people.manage` could change an Admin's sign-in email (account takeover): editing a **staff** account now needs
    `roles.manage` (403 `staff_account`).
  - A course price is money: `PUT /console/courses/{id}/price` also needs `finance.manage`; the Courses sheet
    hides the price picker without it. The Instructors page hides "keeps %" without `finance.manage`.
  - Cross-area lists a page needs (new `common.staff_any`): the student lookup (`people.view`, `finance.view` or
    `companies.manage`: token wallets, company pages), course prices (`finance.view` or `companies.manage`:
    company package picker), the broadcast company list (`support.manage` or `settings.manage`: audit filter);
    the Pricing and Promotions switches save through settings with `finance.manage` (those keys only); search
    shows courses and instructors to `finance.view` (commission rule picker).
  - Migration 0007: also adds the new codes to any role holding `roles.manage` (an admin role renamed by the
    provider); staff with no role get a narrow "Console (legacy access)" role (the 9 area codes, no roles or
    programs) instead of Admin. On dev nobody was without a role, so dev is unaffected.
  - Changing roles refreshes `me`, so the menu updates at once.
- **User decisions after the review (same day):**
  - Announcements (broadcasts) and notification templates moved from Support to Settings (`settings.manage`);
    Communications hides those two tabs without it. Support keeps tickets, notifications and reviews.
  - Instructor money only with `finance.view`: the people endpoints blank earnings, the instructor's share,
    commission rules, balance, monthly earnings, payouts and a student's spend for anyone else, and the
    Instructors page hides those columns, tabs and the CSV money columns.
- **Tests:** new `core.tests.test_console_role_access`; factory staff (`f.users()`) and two console test files now
  hold the Admin role (`f.admin_role`).

## M23 seed: our own demo programs (2026-11-28, user decision)

The user chose not to export or import anything from LMS_v2 (closes NEEDS-USER #2). `seed_programs` now ships
four programs written by us, inspired by LMS_v2's module titles and weekly rhythm:
- **PCP** Project Controls Professional L6 (6 modules, 18 weeks), **MM** Marketing Manager L6 (4 modules, 16 weeks),
  **ME** Marketing Executive L4 (3 modules, 12 weeks) and, new, **MBA** Executive MBA (6 modules, 18 weeks).
- Every week has its own title: a live session and a reading (summary and key ideas). The last week of each module
  adds a module task (assignment). **No weekly reflection** (user decision, same day): removed from the files and
  from the command's standard week; on dev each program got version 2 without them (draft, delete, publish, the
  builder's own path; version 1 is retired, nothing deleted from it). OTJ and CPD minutes are set per component.
- **Each module also has one video and one quiz** (user request, same day). The quiz (4 questions: single choice,
  multiple response, true or false; pass mark 70%) sits in the module's last week before the module task. The video
  is an existing finished Bunny upload chosen by topic (e.g. `pm-5.mp4` "Scheduling and the critical path" for
  the scheduling module), shared, never copied. The seed finds it by file name; on an install without it the video
  is left out and the command says so (never a fake video). Command: new `finished_video()`, quiz questions,
  skipped-video note. On dev each program got **version 3** with them (draft, add, reorder, publish).
- **Bug fixed: a shared video showed "Couldn't load this / Course not found" in the builder.** `studio._video` only
  checked the first course that used the video (here an instructor's "Brand Identity Design"), so the program's
  editor got a 404 from `/studio/media/{id}` and `/details`. Now: seeing a video needs edit rights on ANY course
  that uses it (or being its uploader); changing it (parts, thumbnail, captions) needs ALL of them, else 403
  `video_shared`. Test: `apps.catalog.tests.test_studio_shared_video` (written, not yet run: the test database was
  held by another session).
- **Placeholder videos removed (user decision, same day).** Many "ready" videos on dev are demo placeholders from
  the old seed (no Bunny video behind them), and the first pick used 11 of them, so the builder showed "This video
  isn't on the video service" (409). `finished_video()` now requires a Bunny GUID and library. Dev got **version 4**
  of MBA, ME and MM without the 11 (PCP unchanged). Videos left: PCP 6 (`pm-1..6`), MM 1 (AI in marketing), MBA 1
  (`pm-3` Stakeholders), ME none. The seed files match. Real marketing and business videos are for the user to upload.
- Each program carries its KSBs inline (version `demo`, our own short wording), so it seeds offline with components
  mapped to KSBs. MBA uses a custom outcome set `LH-MBA`. If a standard with the same code is already imported,
  the seed uses that one instead.
- Files: `backend/apps/delivery/seed/programs/{pcp,mm,me,mba}.json`, made by a one-off generator (not in the repo).
  The command code is unchanged apart from comments.
- New test `test_shipped_programs_seed` seeds all four files; the file check now expects exactly the four.
- **Run on dev 2026-11-28** (user request): `seed_programs --offline --by admin@learnhub.example.com`, all four seeded.
  Dev has no superuser, hence `--by`. Local Redis wasn't running, so it ran with `REDIS_URL=` (in-memory cache,
  inline tasks) for that one command. Not run on e2e or production.
- The seed tests were cut off by Neon dropping the connection ("terminating connection due to administrator
  command"); the file checks passed. Re-run `apps.delivery.tests.test_seed_programs` when Neon is quiet.

## Navigation upgrade (2026-11-28, user request)

Plan: `/home/kent/.claude/plans/lovely-leaping-starlight.md`.

User decisions:
- build all four packages;
- merge related pages into tabs, with URLs unchanged;
- a fix migration for the Admin role;
- "Switch to" replaces "Learning as", with a follow-up decision on the company in use (end of this section).

### Built

**One navigation list per area.**
- Lists: `features/{console,org,studio,learning}/nav.ts`, using the types and helpers in `lib/nav.ts`.
- What it drives: sidebars, the phone bottom bar, the Account page's phone shortcuts, the avatar menu, search and badges.
- Who sees what: menus show only what the person can open.
  - Console items are filtered by staff permission, using a new `staff_permissions` field on `/identity/me`.
  - Business pages that are admin-only are hidden from managers.
  - A shared "No access" state says which permission to ask for.
  - Managers with no units get a friendly page.

**Shorter menus.**

| Area | Before | After | Notes |
|---|---|---|---|
| Console | 33 links | 16 entries | |
| Business | 22 links | 12 entries | |
| Learner | — | two groups | Adds "My live training" for company members, and the Inclusion test on phones. |

- An entry's sub-pages show as a tab strip.
- Groups fold and unfold (remembered).
- An icon-only mode with tooltips (remembered).
- Badges with live counts.

**Switching area.**
- One "Switch to" menu (`WorkspaceSwitcher`) replaces the Company dashboard and Admin console buttons (`AdminButtons.tsx` removed).
- It sits in the workspace sidebar, the public header from 1024 px up, and every phone drawer.
- The avatar menu keeps only personal items, now including Account, Orders and Help.

**Finding your way.**
- Scroll restoration:
  - a new page opens at the top;
  - Back returns to your place;
  - a filter, tab or panel change only in the query string doesn't jump to the top (a custom `getKey`).
- Focus moves to `<main>` with a page announcement.
- A skip link in every layout.
- Tab titles read "Name · Area · LearnHub" (`usePageName`). Hard-coded `document.title` was removed from 11 pages.
- Breadcrumbs on workspace detail pages, with a history-aware `BackLink`.
- Help and support works inside the business area (`/business/support`).
- The 404 page and workspace logos go to that area's home.

**Search and jump.**
- `JumpSearch` in the console, business and studio headers groups its results as pages, records, "Needs attention" and recently opened.
- The learner header search adds your pages, your courses, Continue and recent pages.
- Ctrl K / ⌘K or "/" opens it. On phones it opens full screen.

**Phone and tablet.**
- A public-site drawer below 1024 px, with Log in / Sign up for visitors.

**Live counts and "continue".**
- Console `nav-counts` gains:
  - hours to approve;
  - seat swaps;
  - company requests;
  - company cancellations;
  - instructor applications.

  Each is filled in only for staff who hold its permission.
- New `GET /org/nav-counts`:
  - managers: people overdue, scoped to their units;
  - admins also get invites, requests, swaps waiting and cancellations.
- New `GET /studio/nav-counts`: to mark, unanswered questions and unreplied written reviews.
- Badges refresh after any successful change (a `MutationCache` in `api/queryClient.ts`), as well as every 60 s.
- `MyCourse.last_lecture_title` feeds a "Continue: lesson" card on the learner sidebar. It adds one query per page, not per row.

**Other backend changes.**
- Console search gets programs and cohorts groups (only for staff who can open them) and a companies group.
- Reserved course slugs: `live`, `required`, `certificates`, `achievements` and `inclusion` are refused for new courses. A read-only check found no existing course on dev that uses one.

**Bundle.**
- The business and studio layouts now load lazily.
- The entry file grew from 148 to 199 kB because Rolldown folded the former side chunks into it (sonner, the notification bell, menus, icons).
- Measured as all the JavaScript loaded at start-up, it went **down** from 722 kB (225 kB gzipped, 34 files) to 718 kB (219 kB gzipped, 9 files).

### Migration
- `identity 0007_admin_role_seat_swaps` adds `seats.approve_swap` to the built-in Admin staff role. It changes one existing row (approved).
- **Applied to dev on 2026-11-28** with `migrate --database owner`.
- The first run failed safely and was rolled back. The project router sends model writes to `default`, so the save now passes `using=` explicitly.
- **e2e and production:** still to run.

### Review
The `reviewer` agent found no isolation gap.

Fixed:
- Query-only URL changes scrolled to the top.
- Badges stayed stale for up to a minute after a change.
- The course builder showed two back links and the wrong breadcrumb. It is now named after the course, and in staff mode it reads Console › Courses.
- `aria-current` was missing on highlighted entries for sub-pages.
- Badges weren't announced to screen readers.
- The studio badge claimed to count reviews; it now does.
- A manager with no units polled the counts into 403s.
- Duplicate ids between the drawer and the hidden sidebar.
- Recent pages outlived sign-out (now cleared).

Tests added:
- a manager's overdue count covers their units only;
- the seat-swap badge is filled only with the permission.

### Checks
- New backend tests:
  - `identity/tests/test_me_permissions.py`;
  - `catalog/tests/test_reserved_slugs.py`;
  - `org/tests/test_nav_counts.py`;
  - additions to the console access, studio, learner and program seat tests.
- ruff is clean and `makemigrations --check` is clean.
- `tsc -b` and `vite build` pass; oxlint shows warnings only.
- **Not run:**
  - E2E (`e2e_nav.js` is not written yet);
  - the phone check;
  - the light and dark screenshots.

  `backend/.env.e2e` must point at learnhub's own e2e branch first.

### Company in use (user decision, same day)
"Learning as › Personal" was the only way back to the personal space. The company in use also decides:
- whether a studio course is company-private;
- which company enrolments a course page counts;
- how support tickets are tagged.

Decision: Marketplace, My learning, Admin console and "Train your team" in "Switch to" go back to the personal space. Instructor studio keeps the company, so company admins can still build its courses, and the menu says which company is in use. The avatar menu's subtitle shows the company in use everywhere. Required training and My live training list every company, so they don't depend on it.

### Assign training: course details (user request, same day)
Step 1 of `/business/assign` has a details panel for the picked course (`features/org/AssignCourseDetails.tsx`). On wide screens it sits beside the list and stays in view; on phones it sits below. It shows:
- the company's assigned and finished numbers;
- length, level, instructors, rating, learners, CPD hours and topics;
- the description and the sections with their lessons;
- a link to the full course page.

It reuses the catalogue detail endpoint, so there was no backend change. tsc and the build pass. Not yet checked by screenshot or phone check.

### Navigation, round 2 (2026-11-30, user picked ideas 1–4)
Illustrated for reviewers in `docs/navigation-changes.md` (sections 8–11).

1. **Preloading.**
   - `lib/preload.ts`: `named()` replaces the four copies of the lazy helper.
   - Links (`lib/router.tsx`) load the target page's chunks when pointed at for 80 ms, on focus or on touch. Skipped for new tabs and when the browser saves data.
   - Route `handle.prefetch` also warms the data for `/courses/:slug` (`prefetchCourse`, with `currencyNow()`) and the business person page (`prefetchPerson`). Both share `queryOptions` with the page's hook.
   - JumpSearch warms the highlighted result.
2. **Filters in the address.**
   - `lib/url-state.ts` `useUrlState`: local state, then a debounced history replace. Writes in the same moment are batched, and its own writes are marked. A foreign navigation or POP only wins when it changes that key.
   - Applied to 25 console list files (key list in navigation-changes.md §9) by a helper agent, then reviewed.
   - Fixed along the way: Inclusion results' old effect wrote a cleared search back.
3. **Unsaved changes.**
   - One store (`lib/unsaved.ts`) and one prompt (`components/ui/unsaved.tsx`, in SiteRoot, a single `useBlocker`) replace the builder's hook and the curriculum's own blocker. Two blockers on one page break each other.
   - New on 16 forms; 5 existing ones (4 builder tabs, console Settings) moved onto it. List in §10.
   - `release()` covers forms that move on after saving.
4. **Needs attention.**
   - All three dashboards already had the panel. They now also list the badge-counted work they missed (§11), via `waitingFor()` in `lib/nav.ts`, filtered like the menu.

Also: `AssignPage.tsx` had been reformatted by prettier defaults (571 changed lines). It was rebuilt from HEAD plus the real change (93 lines), with identical behaviour. The repo has no prettier config; the house style is single quotes, no semicolons and long lines.

Bundle: entry 199 → 202 kB (preloader and prompt). All start-up JavaScript went 718 → 706 kB (219 → 216 kB gzipped). `tsc -b` and `vite build` pass. No backend change.

Reviewer findings, all fixed:
- the browser's "Leave site?" fired on Stripe, portal, download and sign-out redirects; all now use `leavePage()`;
- Q&A, Communications and log-hours forms lost text when only the query changed; they use `query: true`, and the prompt ignores filter writes;
- filter typing flooded recent pages; now skipped, with one entry per page;
- a late filter write could land on the next page; writes are dropped once the path changes;
- the studio review count and its "Waiting for a reply" list now share one rule (backend `_waiting_for_reply`, test added);
- dashboard wording now says "refund or change"; the instructor applications row opens its tab; no "nothing needs you" flash while counts load;
- typed filters gained `allowed`; Courses and Promotions tabs clear their filters;
- touch preloading waits for the finger to stay put;
- import order and comment placement.

Kept as they are, deliberately:
- "Clear filters" makes one address replace per filter; the result is correct.
- Badges refresh on any change; this was the earlier decision.

The reviewer also showed that the marking "carry-over" bug reported earlier wasn't real: the form was already keyed by item. That change was reverted.

Pre-existing issues the helper noticed, not fixed:
- console Tickets: "All statuses" can't be chosen;
- Pricing "Export CSV" ignores the search box;
- Token pricing tabs aren't in the address;
- Templates: typing in the template search can swap the open template without asking.

Not run: E2E, the phone check and screenshots (the `.env.e2e` blocker, as above).

### Backend suite (same day)
The full run (537 tests) lost its Neon connection many times. Nearly every one of its 216 errors was a dropped connection. Re-running the affected apps (163 tests), then the remaining failures on their own, found:
- **Fixed: the new studio badge test.** It expected an unreplied review that the test never created. It now creates a written review (counted) and a rating-only one (not counted), replies, and checks the count drops to 0.
- **Fixed: a date bug in `delivery.tests.test_records`.** A teaching week ends on Friday, so at the weekend three weeks have ended, not two. The test failed every Saturday and Sunday. Only the test changed.
- **Passes on its own: `integrations.tests.test_sync`** (26 tests). The earlier errors came from a deadlock while clearing tables, which then broke the following tests.
- **Still failing, not from this work: 3 heartbeat tests in `learning.tests.test_learning`.** They import `fakeredis`, which is neither installed nor in `requirements-dev.txt` (since commit 8fc30a9). Adding it needs the user's yes.

Neon was very slow throughout, at about a minute per test. A clean full run is still owed.

After the review fixes: `core.tests.test_api_studio` passes (7 tests, including the shared "waiting for a reply" rule). Ruff, `tsc -b`, oxlint and `vite build` are clean. The entry file is 202 kB; all start-up JS is 707 KiB, down from 718.

## Inclusion test (2026-11-25, user request)

A learner questionnaire built from the client's `safeguarding-questions.json`: six sections of ten questions, each answered on a 0 to 3 scale. Admins edit it and read the results in the console. User decisions: results and the editor are for admins only; the test is optional and can be taken again; flag thresholds are edited by admins.

- **Backend:** new app and schema `inclusion` (`apps/inclusion`, `core/migrations/0005_inclusion_schema.py`).
  - Sections and questions are reference data, with RLS `reference`. Attempts have RLS `personal`: the learner or staff.
  - Nothing links to a company, so an employer can never read answers. `lms_readonly` gets no grant on this schema, because any role can set the staff key itself.
  - Each submitted attempt keeps a copy of the questions, answers and section scores. Flags are recomputed from the current thresholds whenever a threshold changes or a section is deleted.
  - Advisory locks: one per learner, so a save and a submit never create two drafts; and one for flags, so threshold edits run one at a time and submissions wait for them.
  - Learner endpoints: `GET /api/v1/inclusion/me`, `PUT /me/draft`, `POST /me/submit`.
- **Console** (`apps/platform/console/inclusion.py`): `/console/inclusion/questions`, sections (create, edit, delete, reorder), questions (create, edit, delete, reorder), and `/console/inclusion/results` (keyset list with search, a flagged filter and a section filter, plus a detail view with earlier attempts).
  - Admins only: superusers, or anyone holding `roles.manage`. Every edit and every opened result is written to the audit log.
- **Frontend:**
  - Learner page `/learn/inclusion` ("Inclusion test" in the My learning sidebar). A consent note comes first; questions go one section at a time and save as the learner goes; the thank-you screen offers "Take it again", which starts from the last answers.
  - Console pages "Inclusion results" and "Inclusion questions" (new nav section "Learner support").
  - New backdrop `spectrum`.
- **Migrations:** `core 0005_inclusion_schema`, then `inclusion 0001_initial`, `0002_seed_questions` (insert-only) and `0003_security`.
- **Review** (`reviewer` agent) found no access gap. Fixed: autosave racing with submit (server locks, and the page now queues saves and waits for them before sending); flags going stale when two admins edit at once; the read-only role's grant; the score bar's motion duration; the section state carrying over between attempts in the results; and the results filter not refreshing after a new section.
  - Raised with the client rather than decided: keeping and deleting answers, the right to withdraw, and what happens after a flag (client questions #50 and #51).
- **Company access (user decision, same day):**
  - A company's owners and admins read their current members' latest answers in Business › People › Inclusion results (`/business/inclusion`), through `GET /api/v1/inclusion/company/results` and `/results/{id}`.
  - The database enforces it: migration `inclusion 0004_company_admin_read` adds a SELECT-only policy that requires the caller to be an active owner or admin of the request's company, and the learner an active member. Managers, learners, other companies and removed members see nothing.
  - The results view is shared with the console (`features/inclusion/ResultsView.tsx`, `scope` console or company). The learner's consent note now says company owners and admins can see the answers.
  - Client question #52 asks the client to confirm.
- **Checks:** all 11 inclusion tests pass, as do the row-security and API-contract tests, the type check and the production build. Neon dropped the network during the full run, so four tests were re-run on their own and passed. The main chunk is 147 kB, up from 143 kB because of the new backdrop and the sign-in switch.

## Learner / organisation sign-in (2026-11-25, user request)

- Header (logged out, desktop): a "For organisations" button opens `/login?as=org`.
- `/login` and `/signup` have a Learner / Organisation switch (`pages/auth/AudienceSwitch.tsx`). The choice is in the URL (`?as=org`) and `next` is kept when switching.
- Organisation mode only changes the wording and where you land. Log in goes to `/business` for someone who is an owner, admin or manager of a company (the guard sends companies still setting up to `/business/start`). Someone who manages no company, platform staff included, goes to `/business/start` to set one up, instead of being bounced to `/learn`. Sign-up goes to `/business/start`. An explicit `?next=` always wins. There is still one account system, and the backend is unchanged.
- Known gap: a sign-up that needs email confirmation loses `?next=` (the link opens a new tab), so an organisation then lands on `/learn`. The "Set up your company" route is still reachable from there.
- Also fixed: on `/courses`, the course-count skeleton was a `<div>` inside a `<p>` (a React console error).
- Checked: type check passes. Screenshots of the header, the two log-in sides and organisation sign-up, in light and dark. Phone width 375 px with no horizontal scroll.

## Finishing the "built, checks owed" milestones (2026-11-25, in progress)

User request: finalise M4, M5, M6, B2C, B2B, M17 and M18–M22 (browser tests, phone checks, reviewer).
- **Setup on this Linux machine:** hooks call `python3` (the guard works again); ruff, waitress, Playwright and
  Chromium installed. The `e2e` Neon branch was **reset from dev** (user decision), so it is fully migrated.
- **Harness:** always forces `MAIL_MODE=console` (serve.py, on_e2e.py, lib.js), so E2E never sends real email;
  `lib.js` reads `E2E_DEMO_PASSWORD` from `backend/.env.e2e` if it isn't in the environment.
- **Waiting on the user:** `backend/.env.e2e` (e2e URLs + demo password). E2E, phone checks and Lighthouse need it.
- **Reviewer, M17:** a "signal receivers garbage-collected" finding was checked and is false (the real receivers
  fire). Real findings (transactions held across Breathe calls, disconnect undone by a running sync, sync races,
  manager seeing company-wide training records, training not imported at link time, archived units, untyped
  counts) are being fixed with tests together with the missing M17 tests. Frontend fixed: People page leave badges
  (one request per page, past 200 people), HR page offline crash, "Breathe" on the Units badge. New client
  question #48 (Breathe line managers become company managers automatically).
- **M17 tests now exist:** `apps/integrations/tests/` (client 17, secrets 5, sync 24, API 6): **52 tests OK**;
  `test_api_contract` + `test_rls` OK; ruff clean. Review fixes done with tests: a sync reads Breathe with no
  transaction open (claim, fetch, then write under a lock; request paths use an 8 s timeout and one retry); a
  paused or disconnected connection's runs are cancelled ("failed", code `cancelled`, nobody notified) and never
  reopen the connection; one claim per run and `select_for_update` before the busy check; training imports take
  the org lock (never twice); managers see training records only for their own people; compliance is assigned at
  link time so training counts at once; archived units are never used; `HrRunCountsOut` types the run counts
  (types regenerated, the HR page's cast removed); case-insensitive email suggestions. Found by the tests: the
  training title spelling could change between loads. **Not built:** the brief's sync "dry run" (needs a new
  column). Still company-wide for managers: the overview counts and department people counts.
- **Harness for M17:** `tools/harness/fake_breathe.py` (accepts `e2e-fake-breathe-key-0001` only) is installed in
  `e2e_wsgi.py` and in the new worker entry `e2e_celery.py` (serve.py starts `celery -A e2e_celery`).
- **Reviewer, whole frontend (M4–M6, B2C, B2B):** fixed 17 items, among them: console Approvals click did nothing
  (two URL setters overwrote each other; new `usePatchParams`), "Tokens added" shown before payment, links to tabs
  and params pages ignored, 11 routes without titles, hard-coded "30-day refund", destructive actions without
  confirmation, stale learner caches after B2C admin changes, wrong access/grant/ledger codes, money formatting for
  non-2-decimal currencies, lecture token unlock button on the course page, My learning capped at 24 courses, B2B
  "Confirming payment" spinning after an old abandoned checkout, wording and reduced-motion scrolls. Main entry
  142.9 → 143.3 kB (route titles). New client question #49 (the console's "2× fair price" token rule).

## Local setup on Linux and dev migrations (2026-11-17)

- **Every API call returned 500 locally.** `REDIS_URL` is set but no Redis ran on this machine. Redis now runs in
  Docker (`learnhub-redis`, `redis:7.4-alpine`, bound to 127.0.0.1:6379, restarts with Docker).
- **Dev was 27 migrations behind** (the M18–M22 set and `learning.0016`), so the course lists failed on
  `commerce.program_offers`. With the user's OK, `migrate --database owner` ran on dev: all applied, none pending.
- **Bug fixed: `identity.0006_staff_roles_seed_and_security` failed on any database that has staff users**
  ("cannot ALTER TABLE staff_role_assignments because it has pending trigger events"): the seeded assignments
  left deferred foreign-key checks queued before RLS was switched on. Tests never saw it (no staff exist at
  migration time). Fix: `SET CONSTRAINTS ALL IMMEDIATE` between the seed and the RLS steps; the result is unchanged.
  The e2e branch and production need this fix before they migrate.

## Programs v1: cross-milestone review and fixes (2026-11-17, part of the long-tests box)

The `reviewer` read all Programs work (M18 to M23) for problems that only show up across milestones. Fixed:
- **A refunded live learner kept their group.** A refund (and a lapsed re-grant) now clears the cohort and group,
  and gives back future workshop places. A later module unlock never brings the old group back.
- **A paid live learner waiting for a group could be charged again.** A place in the cohort with no group now
  counts as owned.
- **Buying one module showed every live session of the group**, with join links and recordings. The learner now
  sees only the sessions of the modules they own.
- **Expired access kept its place.** One rule, `learning.models.holds_place()` (active or completed, and access not
  run out), now drives group and cohort counts, the tutor's register, attendance marking and workshop booking.
  Its SQL twin is the new `learning.0016_seat_counts_access` (replaces the count function's body; no table or row
  changes).
- **A bad company seat payment was dropped silently.** A wrong amount or a payment through an old checkout page
  now raises: the error is stored on the Stripe event (Console) and Stripe retries, as for B2C.
- A released or swapped company seat gives back its future workshop places.
- Staff can place a seat holder whose personal enrolment was refunded (the company seat is used).
- A hand-written response type in `features/programs/ui.tsx` now comes from the generated schema.
- `seed_programs` creates its offers **switched off**, so nothing goes on sale at a placeholder price.

**Tests:** new `test_refund_gives_the_place_back` (B2C), and the B2B wrong-amount test now expects the stored error.
Run: `test_program_buying`, `test_program_seats`, `apps.delivery`, `apps.learning`: 44 tests OK.
`makemigrations --check` clean, ruff clean, `tsc -b` clean, `vite build` passes (entry 142.9 kB, unchanged).

**Recorded, not fixed:** client questions #45 (one person with a personal place and a company seat), #46 (a seat
holder leaving the company), #47 (module learners and workshops). B2B seat orders get no invoice row (the seat
orders list is their record). Console seat swaps: the newest 100 (known limit since M22).

**Migration the user must run:** `learning.0016_seat_counts_access` (with the others, `--database owner`).

## M23 Seed the real programs (2026-11-17, Part 2 built; Part 1 waits for the user)

Brief: `docs/milestones/M23-merge-and-seed.md`.

**Part 1, the old live cohorts merge, is not built.** The plan's merge doesn't fit the data (old cohorts belong to
short courses). The options are in `docs/NEEDS-USER.md` #1. Nothing on the old live tables was changed.

**Part 2: `python manage.py seed_programs`** (`apps/delivery/management/commands/seed_programs.py`)
- Reads one file per program from `backend/apps/delivery/seed/programs/*.json`. Today these are PCP, MM and ME.
- The files are **provisional** (`docs/NEEDS-USER.md` #2): the real module titles and standards from LMS_v2, with
  4 weeks of LMS_v2's standard week per module. MBA has no file until its modules are known. When the real
  structure is exported, only the files change.
- The standard week: a live session (2 h OTJ and CPD), a reading (2 h) and a reflection assignment (30 min).
  LMS_v2's recording and video slots are left out: recordings come from each group's Teams session, and a video
  needs a real upload.
- For each program, through the normal services:
  - the program, owned by the platform, published;
  - its KSB standard: already imported, given in the file, or looked up on the standards feed (`--offline` skips
    the feed); components mapped to KSBs where the file maps them;
  - settings: the standard and an OTJ target of 6 hours a week (from the file);
  - offers: the whole program live and recorded, and each module recorded, at one placeholder tier (client
    question #33). The provider sets real prices in the console;
  - a running cohort (the latest intake at least three weeks old that still has two weeks to teach, else the
    Monday three weeks ago) and a planned one (the next intake), each with two groups, the demo tutor and a weekly
    timetable;
  - 12 demo learners (`<key>.learnerNN@learnhub.example.com`, no usable password) placed in the groups;
  - planned sessions for every group, and for the running cohort: attendance for past sessions, completed
    readings, and two OTJ logs each (one approved by the tutor, one waiting).
- One transaction per program. A program whose slug exists is skipped. `--only PCP MM` seeds some; `--by` names
  the staff author (default: the first superuser).
- It never notifies anyone, never sends mail and never creates Teams meetings:
  - `engagement.notify.muted()` (new) wraps the whole seed, so no notice or email goes out whatever the templates
    say;
  - `plan_sessions` gained `sync=False`. Staff create the meetings from the console.
- The tutor is always the demo tutor (`tutor@learnhub.example.com`, no password), never a real staff member. It gets
  a role that may only teach groups (an existing one, else a new "Tutor" role), never an admin role.
- `--by` with an unknown email stops with an error instead of falling back.

**Reviewer fixes**
- The seed could notify demo learners (OTJ approvals) and email them if staff switched that template's email on.
- On about half of all dates the "running" cohort had already finished (an intake up to 20 weeks old for a
  12-week program).
- Demo groups could be given to a real staff tutor. A matching role could be an admin role.
- A mistyped `--by` was silently ignored.
- Known limit: automatic OTJ hours for completed readings are dated the seed day (the service dates them "today").

**Tests:** `apps.delivery.tests.test_seed_programs`, 3 tests, OK:
- a program from a test file: published, standard and mapped KSBs, settings, offers, two cohorts with two groups
  each, 12 learners placed, sessions, attendance, readings and OTJ logs;
- with Teams counted as connected, no meeting job is queued; no notification is created;
- the demo tutor has no password and only a teaching role;
- a second run creates nothing (16 tables counted);
- for every day of a year and every real file, the running cohort is three weeks old or more and still has weeks
  left;
- the real files are valid.

ruff is clean.

**Full backend suite (2026-11-17, first long-test run):** 465 tests, 464 passed, 1 failed:
`core.tests.test_query_budgets` "me" (11 → 10 queries). The cause: platform settings are cached for 60 s, and on
Neon a page round takes over a minute, so a settings reload landed in one count but not the other. The budget test
now leaves out settings reads (a fixed, timed cost, never per row). Re-run: 4 tests OK (with the seed tests).

**Not run on Neon.** It is a command the user runs (`docs/user-actions.md` #5), after the M18 to M22 migrations.

## M22 B2B program seats: company signup, orders, allocation, swaps, line manager view (2026-11-16, built; long tests pending by user decision)

Brief: `docs/milestones/M22-b2b-program-seats.md`. Plan D8–D11, D22. **D29 is lifted for B2B**: companies can buy
seats on programs and modules.

**Tests: small targeted tests only.**
- `apps.corporate.tests.test_program_seats` covers:
  - signup locks the workspace;
  - order rules;
  - checkout and the paid webhook (wrong amount refused, retries ignored);
  - expiry;
  - an old Stripe page's expiry not resetting a newer one, and a just-paid page never replaced;
  - allocation (group placement, module scope, no seat left, a manager's area, release before starting);
  - swaps (company step, cut-off reason, tutor refused, provider reject and approve, the old progress kept);
  - the team view's scope and a query count that doesn't grow with rows.
- Regression set: `core.tests.test_api_contract`, `core.tests.test_rls`, `apps.commerce.tests.test_program_buying`, `apps.delivery`, `apps.org`, `apps.corporate` and `apps.learning` pass (147 tests); after the reviewer fixes, `test_program_seats`, `test_program_buying` and `apps.delivery` pass again (29 tests).
- ruff, `makemigrations --check`, `tsc -b`, oxlint and `vite build` are clean.
- The main entry is 142.9 kB (was 140 kB): the new routes, the menu item and the workspace guard.

**Built**
- **Data (additive, new tables).** `SeatPurchase.offering` and `AllocationEvent.allocation` are NOT NULL, so program
  seats have their own tables rather than altering those columns:
  - `corporate.ProgramSeatOrder`, `ProgramSeatLine`, `ProgramSeatAllocation`, `SeatSwapRequest`, `ProgramSeatEvent`
    (the audit trail);
  - `company_only` RLS on all of them, plus composite foreign keys so two companies' rows can never be linked;
  - `Organization.onboarding_state` (db_default `active`: existing companies are unchanged);
  - three `ProgramSetting` columns (minimum seats per line, swap cut-off mode and value);
  - `EnrollmentModule.Source.SEAT`;
  - staff permission `seats.approve_swap`.
- **Signup and the gate** (`POST /corporate/program-seats/signup`, `/business/start`): the company starts at
  `ordering`.
  - `core.permissions` refuses every workspace endpoint with `workspace_locked` until the first order is paid. Only
    setup, catalogue, draft and checkout pass `allow_setup`. It is still one query.
  - The frontend guard sends a company still being set up to `/business/start`.
  - The user menu has "Train your team" and "Finish setting up …".
- **Order** (one draft per company): server prices from the offer's tier in the company's currency, seats ≥ the
  program's minimum, and live lines need an intake with enough places across every line.
  - Checkout re-prices; `prices_changed` re-saves the draft.
  - Changing an order closes its open Stripe page first; a page that was paid a moment ago is kept (`already_paid`).
  - The webhook checks session, amount and currency, then opens the workspace. Expiry of the current page only
    goes back to the draft.
- **Allocation** (`/business/program-seats`): owner, admin or a manager for people in their units.
  - It gives a company enrolment that covers exactly what the person's active seats pay for (`_resync`): the whole
    program, or modules.
  - Live seats go to the group with the most room. A full intake leaves the person in the cohort and cohort
    managers are told.
  - Placement locks are now advisory (`placement._advisory`), and capacity is counted through
    `learning.cohort_seat_counts`, so company and learner requests can place without seeing others' rows.
  - Release only before the learner has started.
- **Swaps**:
  - A request; the company step is skipped when the requester may approve it (owner, admin, or the new person's
    line manager).
  - Past the program's cut-off (progress % or cohort week), a reason is required and the request is flagged.
  - The provider decides in Console › Seat swaps (`seats.approve_swap`). Approving revokes the old enrolment
    (progress kept) and gives the seat to the new person, in the old group first.
  - Every step is in `ProgramSeatEvent` and the audit log, with notifications to approvers and requester.
- **Line manager view** (`/business/team`): progress, KSBs met, OTJ RAG and hours, and attendance, for the caller's
  area. Keyset pages; a table on desktop, cards on a phone.
- Console › Programs › Settings has a "Company seats" card.

**Reviewer fixes**
- An expiry webhook from an older Stripe page reset the order waiting on a newer one (charged, never credited).
- A just-paid page could be replaced on a second "Pay".
- `/business/start` fell into an endless skeleton after payment and for admins of open companies.
- Staff placing a seat holder from the console created a free personal enrolment. `place()` now uses their company
  enrolment.
- A returning seat holder skipped the capacity check: a seat-less enrolment now leaves its group.
- KSB data is now batched across programs.
- Holders were stale after a company swap decision.
- The new person's managers are now told about swaps.
- The places check now spans every line on the same intake.
- The team view now has a Ring.

**Known limits (recorded, not fixed)**
- Releasing one seat is refused once the person has started anything on that program, because the check is on the
  shared enrolment; use a swap.
- Console › Seat swaps shows the newest 100.
- The team view's queries grow per program on the page (component lists) and per cohort schedule (cached), not
  per row.

**Client questions:** #35 updated; new #41 (company prices), #42 (holding intake places), #43 (company refunds),
#44 (who approves for the company).

**User actions:** tick **Approve company seat swaps** on a staff role (`docs/user-actions.md` #3).

**Migrations the user must run** (`python manage.py migrate --database owner`; all additive):
- `org.0003_onboarding_state`
- `delivery.0007_seat_settings`
- `learning.0015_enrollment_module_seat` (choices only, no SQL change)
- `corporate.0017_program_seats`
- `corporate.0018_program_seats_security` (RLS and composite foreign keys)
- `engagement.0012_program_seat_templates` (inserts four notice wordings)

## M21 B2C buying: program offers, seats, modules, monthly payments (2026-11-16, built; long tests pending by user decision)

Brief: `docs/milestones/M21-b2c-buying.md`. Plan D5–D7, D10. **D29 is lifted for B2C**: a published program with an
active offer is listed, priced ("From £X") and sold. B2B selling stays hidden until M22.

**Tests: small targeted tests only.** The new `apps.commerce.tests.test_program_buying` (offer rules and permissions,
listing, emptiest-group placement, full intakes, module-only access in the player, refund then token unlock, the whole
monthly plan: first payment fulfils, repeats ignored, wrong amount refused, failure pauses after the grace period, late
payment restores, last payment completes and cancels, token module unlock) passes. `core.tests.test_api_contract`,
`core.tests.test_rls`, `apps.commerce.tests.test_commerce`, `test_unlock`, `apps.learning`, `apps.catalog`,
`apps.delivery` and `core.tests.test_api_learner` pass. ruff (check + format), `makemigrations --check`, `tsc -b`,
oxlint and `vite build` are clean; the main entry is still 140 kB.
- **Watch in the long tests:** `core.tests.test_query_budgets.test_pages_do_not_query_per_row` failed twice on
  pages M21 doesn't touch (compliance dashboard 14 → 13, then assignments 10 → 9): the count went **down** on the
  second call, a warm-cache effect, not growth. Look at it in the full-suite run.

- **Offers** (`commerce.ProgramOffer`, Console › Programs › program › **Offers**, `programs.build`): whole program or
  one module, live or recorded, a price tier, tokens for recorded modules (D6), up to 24 monthly payments for live
  places (D7). Switched off, never deleted. Database constraints back every rule.
- **Intakes**: the program's planned/open/running cohorts with an active group; places left = the groups' spare
  places capped by the cohort. Counted by the SECURITY DEFINER `learning.cohort_seat_counts` (numbers only).
- **Checkout** (`POST /commerce/programs/checkout`): server-side price from the tier; a live place needs an intake.
  Paid in full = a normal order (existing webhook, amount check, receipt, success page). After payment the learner
  goes to the active group with the most spare places (`placement.place` re-checks under a lock); if a race filled
  every group they keep the place in the cohort without a group and cohort managers are notified.
- **What an enrolment covers**: `Enrollment.scope` (`program`/`modules`) and `learning.EnrollmentModule`. The player
  refuses lessons in other modules (`module_locked`) and marks them locked with a "See buying options" link.
- **Monthly payments** (`commerce.InstalmentPlan`, `InstalmentPayment`): Stripe Checkout in subscription mode with an
  inline monthly price of ⌈price ÷ N⌉. Each paid invoice is counted once (unique invoice id); the first fulfils the
  order; after the Nth the subscription is cancelled (an already-cancelled subscription counts as done). A failed
  payment sets `grace_until` (setting `payments.instalment_grace_days`, default 7) and access pauses then; the
  player says "Your access is paused" and the notice links to Account › Orders, which shows "2 of 6 paid" and an
  "Update your card" button (Stripe billing portal). While a plan runs, nothing else is sold for that program.
- **Tokens** (`POST /commerce/programs/unlock-module`): recorded modules, spent once under an advisory lock.
- **Refunds**: a program paid in full follows the refund window, but only when it is all the learner holds in that
  program; monthly plans are refunded by staff in Stripe (client question #34).
- **Reviewer fixes**: a refunded module came back after any later unlock; a second purchase cut the enrolment loose
  from its monthly plan (stopped plans kept access; paused learners were offered a second plan); a lost Stripe
  cancel response could end a fully paid plan; refunding one line revoked access bought in other orders; one query
  per order on the orders list; offers of a removed module couldn't be switched off and null PATCH values gave a 500;
  paused learners got a generic error.
- **Client questions**: #33 and #34 now record the defaults; new #39 (grace period) and #40 (who sets prices).
- **Deferred**: coupons and promotions don't apply to programs; no waitlist when every group is full (#31); recorded
  learners don't yet see the group's session recordings (a "master recording" per program).
- **Migrations the user must run** (`python manage.py migrate --database owner`; all additive):
  - `commerce.0011_program_offers`, `commerce.0012_program_offers_security`
  - `learning.0013_enrollment_scope_modules`, `learning.0014_enrollment_modules_security` (a SECURITY DEFINER function)
  - `engagement.0011_program_buying_templates` (inserts two notice wordings)

## M20 Live sessions, recordings and workshops (2026-11-16, built; long tests pending by user decision)

Brief: `docs/milestones/M20-live-sessions-workshops.md`. Plan D3, D14, D17–D19, D24. Teams setup guide:
`docs/teams-setup.md` (the user action is in `docs/user-actions.md`).

**Tests: small targeted tests only.** `apps.delivery` (including the new `test_live`: planning, scope, join window,
manual and Teams attendance → OTJ with a fake Graph transport, workshop capacity, booking and CPD), `apps.learning`,
`core.tests.test_api_contract` and `core.tests.test_rls` all pass. ruff (check + format) is clean,
`makemigrations --check` is clean, and `tsc -b`, oxlint and `vite build` pass. The main entry is 140 kB (+2 kB for the
new routes).

- **Sessions** (`delivery.LiveSession`, one per group and live component):
  - "Plan sessions" dates each one on the group's weekday inside the component's week, falling back to the next
    working day if that day is off. Weekend groups keep their own day.
  - Times come from the group timetable in the provider time zone (`general.time_zone`) and are stored in UTC.
  - Re-planning moves only future sessions with no attendance, never brings back a cancelled one, and never deletes.
  - Managers move or cancel sessions. Tutors (their own groups only) add links, mark attendance and upload
    recordings.
- **Teams** (`catalog/teams.py`, app-only Graph): meetings are created or moved after commit by Celery, and only the
  attendee join link is kept. Attendance reports are matched by email, and staff marks always win. Recordings are
  copied by the `delivery.live_followup` beat job (every 30 min) and **streamed through the Celery worker** to Bunny
  (not a Bunny fetch: Graph needs a token).
  - The job claims each recording first, tries up to 5 times, and one failure never stops the rest.
  - It tries attendance for 2 days.
  - Without Teams everything works by hand: paste a link, mark attendance, upload the recording (TUS).
- **Attendance → OTJ**: present (≥ setting `learning.live_present_min`, default 3) gives one automatic OTJ entry per
  session or workshop, capped at the length. Re-marking updates it and marking absent removes it.
- **Workshops** (`delivery.Workshop`, `learning.WorkshopBooking`): capacity under a per-workshop advisory lock.
  Learners only see their own rows under RLS, so places are counted by a SECURITY DEFINER function that returns
  counts only. "Present" gives the workshop's expected OTJ minutes, and attended workshops add CPD to the record and
  the program certificate.
- **Join window**: the link is sent only from `learning.live_join_early_min` (default 15) minutes before until the
  end, in the Sessions page and in the player.
- **Screens**:
  - console: the cohort group sheet's Live sessions, **My teaching** (`/console/teaching`, tutors) and
    **Workshops** (`/console/workshops`);
  - learner: **Live sessions** (`/learn/:slug/sessions`), linked from the player and My record.
- **New settings**: `learning.live_present_min`, `learning.live_join_early_min`, `learning.recording_pull_after_min`,
  `learning.teams_record_automatically` (client question #37).
- **Reviewer fixes**:
  - the workshop "Present" mark gave session minutes instead of expected OTJ minutes;
  - tutors could write to any workshop (now read only, per brief B6; client question #38);
  - re-planning brought back cancelled sessions;
  - weekend groups got no sessions;
  - the recording job could copy twice, and one error stopped the run;
  - jobs weren't ordered and attendance was retried forever;
  - N+1 on recording libraries;
  - the player ignored cancellation and the join setting;
  - a too-short or too-long timetable caused a 500;
  - capacity changes raced bookings;
  - a cleared Teams link left the session stranded;
  - two meetings could be created at once;
  - uploads were possible before the event;
  - stale caches (booking after "full", My teaching);
  - the workshop program picker showed only the first page;
  - "Attended" showed under the threshold;
  - phone overflow on long titles.
- **Learned the hard way:** `SELECT … FOR UPDATE` on a reference table fails for learners under RLS (they can't
  update it), so booking uses an advisory lock. Learner counts across users need a SECURITY DEFINER function.
- **Deferred**:
  - recorded-mode learners (the program's master recording) come with M21 buying modes;
  - no notifications yet for moved or cancelled sessions;
  - a recording upload's progress is lost if the sheet is closed, though the upload carries on.
- **Migrations the user must run** (`python manage.py migrate --database owner`; all additive):
  - `delivery.0005_livesession_workshop`, `delivery.0006_live_security`
  - `learning.0010_sessionattendance_workshopbooking`, `learning.0011_live_security`,
    `learning.0012_workshop_booked_counts` (a SECURITY DEFINER function)

## M19 KSBs, off-the-job hours and CPD (2026-11-16, built; long tests pending by user decision)

Brief: `docs/milestones/M19-ksb-otj-cpd.md`. Plan D12–D15, D25.

**Tests: small targeted tests only.** `apps.delivery` (programs + records), `apps.learning`,
`core.tests.test_api_contract` and `core.tests.test_rls` all pass. ruff (check + format) is clean,
`makemigrations --check` is clean, and `tsc -b` and `vite build` pass. The main entry is still 138 kB.

- **KSB standards** (catalog, reference data): `KsbStandard`, `KsbItem`, `ComponentKsb` (keyed by `lecture_key`,
  so the mapping survives new versions).
  - Import fetches by code from the setting `learning.ksb_feed_url`: https only, allow-listed hosts, no redirects,
    capped at 2 MB. Upload of the same JSON (IfATE shape or a plain shape, object or list) is the fallback.
  - Custom standards and items serve programs that aren't apprenticeships.
  - Console paths are `/console/ksb-imports/fetch|upload` and `/console/ksb-standards`.
- **Program settings** (`delivery.ProgramSetting`): the standard, the OTJ target (none / hours per week /
  total hours), the amber % and the daily cap. Console program page has new **KSBs** and **Settings** tabs.
- **Components** gain `expected_otj_min` (up to 1440: one ledger entry) and `cpd_min`, edited in the lesson editor
  for programs.
- **Off-the-job ledger** (`learning.OtjEntry`, unique per enrolment + source + ref): automatic entries when a
  component is completed. Learner logs (cap per day, row lock, no future days or days before joining) wait for the
  group's tutor or a cohort manager, who approves or rejects with a reason. The learner is notified. Nobody can
  approve their own hours.
- **RAG**: expected = target × teaching weeks **ended** in the learner's own span (from the day they joined).
  `total_hours` is pro-rated to that span.
- **KSB status** is computed from completion. **CPD** rolls up by module and program. **Module certificates** are
  issued when a module's required components are done, and their codes verify on `/verify` (new SECURITY DEFINER
  function).
- **Screens**:
  - learner `/learn/:slug/record` (Hours, KSBs, CPD, Certificates), linked from the player and from My learning;
  - console "Hours to approve" (`/console/programs/otj`);
  - a learner record sheet from the cohort page.
- **Reviewer fixes**:
  - RAG counted a week as owed on its first day, and owed late joiners weeks they couldn't log;
  - self-approval was possible;
  - OTJ minutes over 1440 were cut silently;
  - module certificate codes didn't verify;
  - the completion hook re-inserted every entry and queried Module and User on every flush (now it inserts only
    what is new);
  - My record went stale after completing a component;
  - hand-written response types, the upload shape (list), the feed size cap, the reject reason carrying over,
    the chip labels, and a clearer message when a tutor opens another group's record.
- **Deferred**:
  - module certificate PDF and KSBs on the program certificate (D25), which use the existing templates later;
  - the CPD roll-up by week;
  - the company (line manager) view, which comes in M22;
  - the Skills England feed URL is unverified, so upload is the fallback.
- **Migrations the user must run** (`python manage.py migrate --database owner`; all additive):
  - `catalog.0013`, `catalog.0014_ksb_security`
  - `delivery.0003_programsetting`, `delivery.0004_program_settings_security`
  - `learning.0007`, `learning.0008_programs_security`, `learning.0009_verify_module_certificate`
  - `engagement.0010_program_record_templates`

## M18 Program structure (2026-11-16, built; long tests pending by user decision)

Brief: `docs/milestones/M18-program-structure.md`. Plan and decisions D1–D28: `docs/features/programs-v1/plan.md`.

**Tests: small targeted tests only (user decision, 2026-11-16).** Ran `apps.delivery`, `apps.catalog`,
`core.tests.test_api_contract` and `core.tests.test_rls`, plus `apps.commerce.tests.test_unlock` and `test_packages`
after the review fixes (47 tests, all pass). **Long tests pending:** the full
suite, `e2e_m18.js`, the phone check and the light/dark screenshots. ruff (check + format) clean,
`makemigrations --check` clean, `tsc -b` and `vite build` pass. The main entry is 137 kB with vendors split out,
and the new pages are lazy chunks.

- **Programs in the catalog.** `Course.kind` is short or program. New `Module` per course version
  (`module_key` is stable across drafts). `Section.module` makes sections the program's weeks, and lectures are
  its components. Weeks keep one global position order (module by module), so progress, the player and certificates
  read them unchanged. Studio: `POST /studio/programs` (needs `programs.build`), plus module add, rename, reorder
  and delete (only when empty). Weeks reorder inside a module, and move between modules with a drop. The publish
  checklist asks for at least one module, no empty module and every week in a module.
- **Staff roles** (`identity.StaffRole`, `StaffRoleAssignment`, `core/staff_perms.py`). Permissions:
  `programs.build`, `cohorts.manage`, `groups.teach`, `roles.manage`, `reports.view`. Default roles are Admin,
  Curriculum designer, Cohort manager and Tutor. The seed migration gives Admin to every existing staff user.
  System roles can't be deleted, and the last role manager can't be removed.
- **Delivery app** (schema `delivery`): `Cohort`, `CohortModule` (optional per-module start), `Group` (tutor
  with `groups.teach`, weekday and times, capacity), `Holiday` (GOV.UK bank holidays for 3 divisions, synced
  monthly by Celery beat and by `sync_bank_holidays`), `Closure` (one cohort or provider-wide). A pure calendar
  (`calendar.py`) dates the weeks from the cohort start. It skips weekends, holidays and closures, turns a week
  with no working day into a break and warns on overlapping module starts. Schedules are cached in Redis, and a
  bump on any change refreshes them. Placement (`learning/placement.py`) locks the group and checks group and
  cohort capacity.
- **Console** (`/console/programs`, `/console/programs/:id`, `/console/cohorts/:id`, `/console/roles`).
  Programs list, new program, provider closures and holiday sync. Program: cohorts and structure. Cohort: status,
  edit, schedule with module start overrides, groups with members (add by email), closures. Staff roles: role
  cards, permissions and members. Every change is audited. New art variant `curriculum`.
- **Learner.** The player groups weeks under modules, with each week's dates, days off and a "This week" badge,
  and shows the learner's group (timetable and tutor). The course page shows "Program content" (modules, weeks,
  components).

**Migrations the user must run** (owner connection; all additive):
`core.0004_delivery_schema`, `catalog.0010_course_kind_module_section_module_and_more`, `catalog.0011_module_security`,
`catalog.0012_module_position_unique`, `identity.0005_staffrole_staffroleassignment`, `identity.0006_staff_roles_seed_and_security`, `delivery.0001_initial`, `delivery.0002_security`,
`learning.0006_enrollment_cohort_enrollment_group_and_more`. Then run `python manage.py sync_bank_holidays` once.

**Reviewer pass (2026-11-16), fixed:**
- Deleting a group with only ended enrolments gave a 500 (protected FK). Any enrolment now blocks the delete with a clear message.
- Cohort end dates went stale after a program was republished. Publishing now refreshes them after commit.
- "Last role manager" was never enforced, because any superuser counted. Superusers no longer count, and role
  changes lock every manager role first (no write skew).
- Curriculum designers could list learners' names and emails. Group members now need `cohorts.manage`, in the
  API and the UI.
- My learning now shows the group, the cohort and this (or the next) week's dates.
- The default cohort calendar and the minimum working days per teaching week are provider settings
  (`learning.program_calendar`, `learning.program_min_working_days`), not constants.
- Module positions are unique per version (a deferred constraint, migration `catalog.0012_module_position_unique`).
  Module and week changes lock the version row.
- Schedule cache bumps run after commit, and writers compute end dates fresh. Provider-wide closures and the
  holiday sync refresh end dates inline, without needing a worker. A calendar error is a 400, not a 500.
- Closures and module start dates are refused on finished or cancelled cohorts. A cohort's capacity can't drop
  below its placed learners, and group edits lock the group (capacity race).
- The programs list uses a keyset cursor. It returns `can_build`, `can_manage` and the default calendar, so the
  page hides buttons people can't use.
- Weeks can move to another module from the ••• menu, so keyboard and touch users can do it, and an empty module
  can receive a week. "Add week" only spins on its own module.
- A superuser who isn't staff now gets every permission. Identity 0006 seeds a frozen copy of the default roles.
  `delivery` was added to the RLS structure test.
- Route names differ from the brief: `/studio/modules/{id}/weeks/order`, and console `/program-cohorts/…`,
  `/program-groups/…` and `/program-closures/…`.

**Decided by the user (2026-11-16): programs are hidden from selling until M21.** `Course.SELLABLE_KINDS` filters
the catalogue and search, cart and checkout, plan enrolment, token unlocks, packages and the business library.
Programs need no price to publish. The course page shows "Places are arranged by your training provider"
instead of buy buttons. Learners join only through staff placing them in a group.

Bugs found and fixed while building: Ninja path params broke under `from __future__ import annotations`.
`POST /programs/closures` was caught by `/programs/{program_id}`, so the routes moved to `/program-*` prefixes.
An unsaved `Group`'s pk is a DB default, so the code now checks `_state.adding`. Two schema names duplicated
corporate live training, so they were renamed.

## M17 HR system: Breathe HR (2026-11-16, built; tests pending by user decision)

**Tests: not written or run (user decision, 2026-11-16: "finish breathe and skip the tests").** No backend
tests for `apps.integrations`, no `e2e_m17.js`, no phone check or screenshots, no reviewer pass. Checked with
ruff (check + format), `makemigrations --check` (no changes), `tsc -b` and `vite build`. The brief's test list
(`docs/milestones/M17-hr-system.md`) is the to-do list when tests come back.

- **Backend app `apps.integrations`** (schema `integrations`, 7 tables, all `company_only` RLS, composite
  same-company foreign keys): `HrConnection`, `ExternalPerson`, `ExternalDepartment`, `HrTrainingMap`,
  `ExternalTrainingRecord`, `ExternalLeave`, `HrSyncRun`.
  - API key encrypted at rest (Fernet, key from `CREDENTIAL_ENCRYPTION_KEY`); never returned by any endpoint.
  - Breathe client (httpx): host allow-list (`api.breathehr.com`, `api.sandbox.breathehr.info`), no redirects,
    rate limit, retries honouring `Retry-After`, `Link` pagination with a loop guard.
  - Sync: **hourly** (Celery beat `hr-sync-hourly`, minute 15, one run per company per hour) plus **Sync now**
    (Q24). One run at a time per company (409 `already_running`).
  - People: never added automatically. Matched by email as a suggestion; an admin links, invites (normal
    invitation email) or ignores. Leavers are **flagged**, never removed (Q27). Departments link to units (or
    create one); linked people are placed in it (add-only), line managers become unit managers (Q25/26).
  - Training: each Breathe course title maps to a requirement; records become `CompletionRecord`s (source
    import, expiry from the requirement), then compliance recomputes and renewals open (Q28).
  - Leave: approved leave only, never the reason; "On leave until …" for admins and managers (Q23).
  - Notifications: `hr_sync_failed`, `hr_people_to_review`, `hr_connection_attention` (insert-only migration),
    all linking to `/business/hr-system`. Every change is audited.
  - 19 endpoints under `/api/v1/integrations/hr…`, all typed (`Hr*` schemas); prefix added to `TYPED_PREFIXES`.
    Admin for changes, manager (own scope) for reads.
- **Frontend:** `/business/hr-system` (Company nav, "HR system", new `handover` backdrop). Connect card (key,
  live/sandbox, feature switches, what we read and never do); connection card (status, last sync, Sync now,
  Check connection, Replace key, Pause/Resume, Settings, Disconnect); four counters; tabs People (review queue,
  filters, search, side sheet to link / choose someone / invite / ignore / review again), Departments, Training,
  History. Polls every 3 s while a sync runs, then refreshes people, units and compliance. Managers see it
  read-only. Badges elsewhere: Person page "Synced from Breathe HR", "Leaver in …", leave; People page "On leave
  until …" (one call per page); Units page linked Breathe departments.
- **Entry chunk 127 KB → 133.6 KB**: the two new backdrops (`folio`, `handover`) and the footer/hash-scroll code
  load on every page. The HR page is its own 30 KB chunk.

### Migrations the user must run (dev and e2e; adds a schema, tables and rows only)
`python manage.py migrate --database owner`: core **0003_integrations_schema** (creates schema `integrations` +
grants), integrations **0001_initial** and **0002_security** (RLS + composite keys), engagement
**0009_hr_system_templates** (inserts three notification wordings). Check first with `sqlmigrate`.
**Dev: applied by the user on 2026-11-16 (SQL reviewed first; `check` clean). e2e: still to run.**

### Setting the user must add
`CREDENTIAL_ENCRYPTION_KEY` in `backend/.env` (any random string, 32+ characters; keep it: changing it makes
saved HR keys unreadable and admins must re-enter them). Without it the page says HR connections aren't set
up yet. New dependency: `cryptography` (approved in the brief); run `pip install -r requirements.txt`.

## Polish and client answers (2026-11-16)

- Client questions 23–28 answered and closed (leave to admins and managers, hourly + Sync now, departments,
  managers, leavers flagged, training counts). Q29: **privacy and terms pages written** (`/privacy`, `/terms`,
  live values from settings: platform name, contact email, refund window, VAT); still need the client's legal
  review. Sign-up links to both.
- New console setting `general.contact_email` (validated as an email). Footer rebuilt as four real columns
  (Learn, Business, LearnHub, Legal); mail links only appear once the contact email is set. `#teams` and other
  hash links scroll to their target after the page loads.
- "Publish without review" restored in the studio submit (the M5 brief still lists it).

## Testing round (2026-11-16)

Full backend suite run and every failure fixed. All but two were stale tests after the team's rule changes
(publish now needs a cash/free price, error shape, seat counts, query budgets warming caches): tests updated,
new helper `priced_for_publish` in `core/tests/factories.py`. **Two real bugs fixed:** B2C subscription checkout
returned 500 (wrong gateway call signature; a new autospec test pins it), and invalid `pattern` regexes on three
console forms (browsers rejected them). E2E M1 and M5 passed; M4, M6 and demo not re-run (tests then paused).

## Step 2: M6 polish, code part (2026-11-15)

**Tests: pending (user decision).** Not done yet, by decision: query-budget tests, Lighthouse, `e2e_demo.js`,
the phone check, the reviewer pass and the hands-on keyboard/contrast checks (P3). Checked with `tsc -b`,
`vite build`, ruff and `manage.py check`.

- **P1 placeholders:** `ComingSoon` removed. Footer entries were plain text: now real links (catalogue, plans,
  verify, team plans, company workspace, "Book a demo" to the plans page's sales email, teach, help). "Privacy"
  removed: no policy page yet (client question 29). `/design` (sample data) is registered only in development.
- **P2 performance:** vendor chunks (`vendor-react`, `vendor-query`, `vendor-radix`) via Rolldown
  `codeSplitting`. Main entry **351 KB → 127 KB** minified (target < 300 KB). First-load JS about the same
  (+9 KB), but vendor code now caches across deploys. Thumbnails were already lazy; remaining `<img>` are logos.
- **P4 titles:** every route has `handle: { title }`; `SiteRoot` sets "Title · LearnHub" (layout effect, so pages
  that set their own still win); the course page uses the course name. Before, ~70 routes shared one title.
- **P4 wording:** the console token page showed "F02" and "the backend" to staff; reworded.
- **P4b mockup gaps:** header search has instant suggestions (mockup 37): categories and courses as you type,
  "Search for …", keyboard combobox (`useSearchSuggestions`). My learning (mockup 42) has a side column: counts,
  **Upcoming deadlines** (open company requirements, soonest first; there are no assignment due dates in the
  data model) and **My certificates** with download. No backend change.
- **P5 artwork:** the six B2C pages drew their own backdrop on top of the layout's (doubled shapes): removed.
  Route → artwork table completed in `frontend/README.md`.
- **P6:** `docs/demo-script.md` (5 personas, logins as "ask Zeeka").
- **P7:** `docs/deploy.md` (env vars by name, settings guard, migrations, webhooks, processes, `.htaccess`,
  smoke checks). `check --deploy` locally stops on the secret key and `FRONTEND_URL` only (dev values).

## Step 1: make the B2C work usable (2026-11-15, user's own repo `learnhub_demo`)

**Tests: pending (user decision, 2026-11-15: no tests or E2E until the user asks).** Checked only with
`manage.py check`, ruff on the changed files and `tsc -b`.

- **Routes:** already wired before this step (the PR1/PR2 notes below say "not router-wired"; that is out of
  date). `/wallet`, `/wallet/buy`, `/wallet/result`, `/subscription`, `/packages`, `/checkout/review`, console
  `token-pricing`, `wallets`, `packages`; user menu and console nav entries exist.
- **Checkout types:** the corporate schemas were already renamed `CorporateCheckoutIn/Out`. Regenerated
  `schema.d.ts` (it was also behind the team's backend: postponements, departures, token rate fields) and
  removed the `useCheckout` cast workaround. `sendHeartbeat` now defaults `flush_now` (the old types had been
  hand-edited to make it optional).
- **Player access for full-course unlocks (bug):** a full-course token unlock or a cash package created only a
  `ContentEntitlement`, so "Start learning" led to a player with no enrolment. User decision: enrol on full access.
  - `apps/commerce/unlock.py::enrol_on_course_access` creates (idempotently) a personal `Enrollment`
    (source `purchase`, or `admin_grant` for a staff grant; `source_ref` = the entitlement; expiry = the
    entitlement's). Called by `unlock_course` and `packages.fulfil_package`.
  - New `POST /api/v1/commerce/tokens/access/course/{course_id}/enrol` (`CourseAccessEnrolOut`) for access gained
    before this change; the course page calls it from "Start learning" (`useEnrolWithAccess`).
  - The Unlimited plan already enrolled through `plan/enroll`; single-lecture unlocks stay on the course page.
  - Known gap: revoking or refunding an entitlement does not yet end its enrolment.
- **Bug:** the course page's access badge keys (`package`, `token`, `admin`, `legacy`) never matched the
  resolver's sources, so it always said "You have access". Keys fixed.
- No migration.

## Site-wide dark-mode native-control fix (2026-11-12)

- Native form controls now inherit the active browser `color-scheme`; `select` option
  sheets have explicit surface/text colours, fixing white Windows/Chrome dropdowns with
  unreadable dark-mode text across every shared `NativeSelect` usage.
- Browser autofill, native popup scrollbars, the document/root canvas and the browser
  theme colour now follow light/dark mode without white flashes.
- Intentional white document surfaces (certificate previews and QR codes) are unchanged.
- Verification: TypeScript and the production build pass; focused lint is clean. A
  headless Chrome dark-mode capture confirmed the page canvas, loading state, header and
  footer remain dark. The live logged-in Chrome inspection was unavailable because its
  window was minimised; the compiled CSS contains the native option/autofill rules.

## B2C-FE PR1 — Learner wallet & monetization UI (2026-11-11, built, not yet router-wired)

Developer A (B2C), branch `feat/frontend-b2c-v2`. The learner-facing half of the B2C v2 frontend.
Owner decision (2026-11-11): build the learner surface first, admin console after.

**Shared baseline (integrator step, done first):** regenerated `frontend/src/api/schema.d.ts` from the
audited backend (`tools/dump_openapi.py` → `openapi-typescript`). The committed schema predated the
whole token backend; it now carries all 15 `/commerce/tokens/*` learner endpoints and the
`/console/pricing/token/*` + `/console/wallet/*` admin surface.

**New files**
- `frontend/src/features/b2c/api.ts` — typed query/mutation hooks for wallet, packs, rate, top-up
  limits, access resolver, unlock, cash packages, subscriptions. Every money/wallet call sends
  `X-Org-Id: ''` (personal). No amount is computed in the browser.
- `frontend/src/features/b2c/UnlockButton.tsx` — the single content gate. The server access resolver
  decides whether to show a purchase prompt at all, so a person with existing access (subscription,
  package, legacy, prior unlock) is never asked to pay again. Confirm-to-spend dialog; 409 treated as
  already-unlocked; insufficient balance routes to buy tokens. No optimistic unlock.
- `frontend/src/pages/b2c/WalletPage.tsx` — balance, expiring-soon (FEFO) warning, grants + ledger tabs.
- `frontend/src/pages/b2c/TokenBuyPage.tsx` — token packs + custom top-up (truthful "no rate configured"
  state when `/rate` is null; min/max from `/topup-limits`; token estimate is preview-only).
- `frontend/src/pages/b2c/TokenResultPage.tsx` — Stripe return for packs/top-ups. Polls the wallet
  balance against a pre-checkout baseline (sessionStorage); never grants from the URL; graceful timeout.
- `frontend/src/pages/b2c/SubscriptionPage.tsx` — unlimited personal plan: plans, checkout, active
  status (active/trialing/past_due), renewal/cancel state; manage/cancel via the Stripe billing portal.
- `frontend/src/pages/b2c/PackagesPage.tsx` — cash course bundles; success lands on My Learning (real
  server-granted enrolments).
- `docs/features/b2c-monetization-v2/frontend-b2c-route-manifest.md` — route/nav manifest for the integrator.

**Workaround (contained):** `frontend/src/features/commerce/api.ts` `useCheckout` now asserts the true
commerce checkout shape, because the B2B `apps/corporate/api.py` reuses the Ninja class names
`CheckoutIn`/`CheckoutOut` and corrupts the generated types. Runtime is unaffected. See NEEDS-USER item 0.

**Checks:** `tsc -b` clean, `oxlint` clean on the new files, `vite build` passes (main entry unchanged at
339 kB — the B2C pages aren't bundled until the integrator wires the router). No automated UI tests added
yet; no E2E yet; no browser screenshots yet.

## B2C-FE PR2 — CoursePage, catalogue exposure, admin console (2026-11-11, built, not router-wired)

Continues PR1 on the same branch.

**Backend (additive, typed):** `apps/catalog` now exposes the B2C token fields the learner UI needs.
`CourseDetail` gains `full_course_token_price`, `token_pricing_mode`, `in_subscription`; `LectureOut`
gains `id` (the unlock/access `target_id`), `token_price`, `is_free_preview`, `excluded_from_subscription`.
Populated in `apps/catalog/api.py::course_detail` (the curriculum selector already loads the rows; no
`.only()` to extend). Test added: `core/tests/test_m1_marketplace.py::…::test_course_detail_exposes_b2c_token_fields`.
`manage.py check` clean, `makemigrations --check` clean (no model/migration change). **The focused test
could not be run to green** — the shared Neon dev DB killed the connection mid-run ("terminating connection
due to administrator command" / deadlock), the documented shared-branch hazard; the change is verified by
`check`, the OpenAPI rebuild and `tsc`.

**Frontend added:**
- `pages/CoursePage.tsx` — resolver-gated: an already-entitled person (subscription/package/legacy/token)
  sees "Unlocked via …" and Start learning instead of any purchase prompt; a token full-course unlock path
  (`UnlockButton`) when `full_course_token_price` is set; per-lecture token badges in the curriculum; an
  "included in the Unlimited plan" cross-link.
- `features/b2c/console.ts` — admin hooks: price tiers, packs CRUD, rates, top-up policies, bonus campaigns,
  token audit, wallet detail/ledger/adjust, student search. Bodies typed straight from the schema.
- `pages/console/b2c/TokenPricingPage.tsx` — tabs: packs, exchange rate (handles `RATE_EFFECTIVE_FROM_PAST`),
  top-up limits, bonus campaigns (activation shown as blocked by F02), audit (paged).
- `pages/console/b2c/AdminWalletPage.tsx` — learner search → balance, grants, ledger, mandatory-reason adjust.

**Checks:** `tsc -b` clean, `oxlint` clean on all B2C files, `vite build` passes.

**Deferred (documented in NEEDS-USER 0b/0c):** player in-token-unlock (deliverable 7 — needs player-outline
exposure of lecture pk/token_price/lock-reason + the entitlement-vs-enrolment question); admin
per-course/-lecture price + distribution-preview UI (`__UNSET__` sentinels); per-material unlock (materials
not in the curriculum/player outline). **Deferred by boundary:** PlansPage team-subscription removal
(deliverable 10) — it is B2B company billing; left to B2B coordination per the owner's "don't touch B2B".

**Git writes (branch/commit) still not performed — awaiting owner authorization.**


## B2C-01 — Unified Content Access Engine (2026-11-10, landed)

Milestone brief: `docs/milestones/M9-b2c-token-unlock.md` (done section at the end).
The additive foundation for B2C content authorization. **No wallet spending, no Stripe
changes, no B2B logic changes.** New `platform.ContentEntitlement`, `platform.AccessAuditLog`
and `apps.platform.access.resolve()` wire into `learning._check_unlocked` for personal
enrolments. B2B assignments bypass the B2C resolver (`Enrollment.org_id IS NOT NULL`).

Migrations generated (NOT applied to Neon by this milestone):
- `platform 0004_accessauditlog_contententitlement` — the two new tables, all additive.
- `platform 0005_b2c_access_engine_rls_and_backfill` — user-scoped RLS on both tables
  plus idempotent `legacy_purchase` backfill (`ContentEntitlement` mirror for every
  non-expired personal `Enrollment`). Safe to re-run; the existing `Enrollment` row is
  never touched.

Unblocks: M-wallet / M10 (cash package fulfilment), M12 (course-outline bulk fast path,
Bunny/Azure/live-join gating), M16 (grandfathering completion).

## Where things stand (2026-11-08)
| Area | State |
|---|---|
| Backend | Complete for the demo: 191 tests in 42 files (counted 2026-11-08; the last full run was 103 at M3, the next is in the verification pass), ruff clean. All learner/business/studio/console APIs exist. |
| M0 foundation | Done: design system (`/design`), layouts, sign-in, workspace switcher, home, course page, My learning, HR compliance overview |
| M1 marketplace | Done |
| M2 learning | Done |
| M3 business | Done |
| M4 studio | Built (checkpoint, pushed). Its E2E, phone check and reviewer pass are moved to the final test round after M6 (user decision, 2026-11-07) |
| M5 console | Built: P1–P20 committed, every M5-gaps line ticked. Lean verification (section V); the full pass is deferred (below) |
| M6 polish | To do |
| Testing | **All browser testing happens after M6** (user decision): the E2E scripts for M4 to M6, the phone check, the reviewer and a full-site demo run. Backend tests are still written with each change |
| Deployment | To do: production migrate + seed, public webhooks (Stripe, Bunny), Azure CORS |

## M5 review fixes (2026-11-08, planner review; commit "M5 review fixes")
- **Stripe events added by the user (production endpoint `https://learnhub.abcsolutions.ai/api/v1/commerce/webhooks/stripe`):**
  `checkout.session.async_payment_failed` closes the pending order as failed and tells the buyer;
  `customer.subscription.paused / resumed / trial_will_end` tell the subscriber (access already follows the
  status); `pending_update_*` re-sync; `invoice_payment.paid` and `payout.paid` are stored and ignored on purpose.
  The handler also uses `invoice.payment_failed` and `charge.succeeded`: add them in Stripe. New wording:
  engagement **0008_payment_notices** (insert only), applied on dev and e2e; production runs it on deploy. Tested.
- **Forgot password (user request):** `/account/password/reset` (email → link, same answer for unknown addresses)
  and `/account/password/reset/key/:key` (link checked first; new password with show/hide, strength meter and
  confirm; expired or used links offer a new one). Uses allauth's headless reset endpoints; the email links to
  `FRONTEND_URL`. Backend test covers the whole flow, one-time links and unknown emails.
- **Bug (user): a fully watched video said parts were skipped.** The lecture was saved with length 0 (the video
  was attached before Bunny finished encoding it), and completion ignored lectures without a length. Completion
  now uses Bunny's length for the video when the lecture has none, and when Bunny reports a length, lectures
  still at 0 get it. Tested. Existing lectures already at 0 with a ready video keep showing 0 as their length
  (a one-off data fix on Neon needs the user's OK); they do complete now.
- **Bug (user): "Learning as" Personal / company did nothing.** Switching removed cached data but did not reload
  what was on screen. It now resets those queries (the page reloads for the new space) and confirms the switch.
- **Bug (user, 2026-11-08): "Lecture finished" but the lecture wasn't ticked.** With Redis on, watch time sits
  in Redis until the once-a-minute Celery flush, so the player's check 2.5 s after the end found nothing. The
  beat sent when a video ends (`heartbeat` with `ended: true`) is now written at once and returns
  `completed`; the player says "Lecture complete", or explains that skipped parts mean it isn't complete yet.
  The rule is unchanged (real watch time ≥ the lecture's minimum, 90% by default). Tests added.
- **Neon migrations and seeds (user said Claude Code runs them).** `showmigrations` was checked before each run;
  every pending migration was additive. **dev:** already migrated and seeded when checked (by the planner, 08:26 UTC);
  then identity **0003_instructor_invites** applied, and `seed_console_demo` re-run (added the instructor earnings
  and 25 certificates). **e2e:** the 11 pending migrations (engagement 0005, catalog 0005, identity 0002, the 9 M5
  ones) applied, then identity **0003_instructor_invites**; `seed_console_demo` ran. `seed_demo` on both: demo
  data already there, so it refused and changed nothing (never reset). e2e runs use `tools/harness/on_e2e.py`
  (loads `backend/.env.e2e` without printing it).
- **2-step sign-in QR code:** `GET /identity/mfa/totp-qr` draws the pending key's QR as SVG on the server with
  allauth's own `qrcode` (no new dependency); the set-up card shows it next to the key. Only signed-in users
  with a set-up in progress get one; the key is never in the response as text (tested).
- **Studio > course builder > Certificate tab (mockup 23):** pick the platform default, an approved platform
  template or an approved own design; design your own (style, colours, wording, what's shown, signatory) with
  the live preview. Own designs go to staff for approval (pending / not approved with the reason shown); editing
  an approved one sends it back for approval.
- **`seed_console_demo` earnings:** seeded paid orders get sale earnings and refunded items refund earnings,
  dated like the order, so commissions, balances and payouts match sales (adds rows only; tested).
- **Settings > default currency** now decides a new visitor's first currency (server: `?currency=` → saved
  preference → setting → GBP, active currencies only; the currency menu shows the same). Tested.
- **Pending instructor invitations (client question 22):** new table `identity.instructor_invites` (staff-only
  RLS). Console > Instructors > Invitations lists invitations not yet accepted or cancelled (expired ones too),
  with Resend (fresh 7 days, audited) and Cancel (every emailed link for it stops working, audited). Inviting the
  same email again reuses the pending row. Accepting closes it. Links sent before this change still work.
- Checks (lean, section V): ruff clean, `makemigrations --check` clean, `tsc -b` and `vite build` pass (main entry
  unchanged at 372 kB). Tests run: seed, MFA QR, default currency, console people (invites), API contract, RLS: all OK.
  The full suite is not run now (user, 2026-11-08): it belongs to the verification pass.

## M5 console (2026-11-08, built; verification pass pending)
Every control in mockups 26, 25, 45, 05, 22, 20, 13, 33, 30, 36, 18 and 02 is wired to the real API; no
`ComingSoon` page is left. Packages, one commit each: P1 contract/routes/nav/search, P2 `seed_console_demo`,
P3 dashboard, P4 approvals, P5 courses, P6 students and instructors, P7 sales, P8 subscriptions, P9 pricing,
P10 promotions, P11 commissions, P12 payouts (+ `/studio/payouts`), P13 certificates, P14 communications,
P15 moderation (+ learner Report), P16 companies, P17 reports, P18 settings (+ 2-step sign-in), P19 audit.
Built by four parallel helpers by area plus the coordinator; every helper's suites were re-run by the
coordinator before committing (B 36, D 31, A+C 69 tests: all OK).

**Checks run (lean, section V):** backend tests per area (above), ruff, `makemigrations --check` clean,
`tsc -b` and `vite build` pass. The main entry chunk grew 363 → 372 kB: the site-wide wrapper (`SiteRoot`:
banner, maintenance page, branding) and the 2-step sign-in hooks load on every page by design.

**Seeding:** `python manage.py seed_console_demo` after `seed_demo` (dev and e2e, after the migrations). Adds
only; every row has a fixed marker, a second run adds nothing (tested). Seeded learners have no password. Its
orders get instructor earnings through the real `record_sale` / `record_refund` path (review fix, below).

**Bugs found and fixed while integrating**
- Duplicate schema names across helpers (`ConsoleReportOut`, `ConsoleActivityOut`, `ConsoleCoursePriceIn`): renamed.
- Price rule "Apply" crashed (`select_for_update` over a nullable join): it now locks the rule row only.
- `/people/{user_id}` swallowed `/people/students` (405): account routes moved to `/people/accounts/…`.
- Maintenance mode and cached settings leaked between tests: the test base now clears the cache after each test.
- The seed duplicated rows on a re-run (shared random stream): each order now has its own stream.

**Known limits (not hidden in the UI)**
- The language setting sets `<html lang>` only (the UI is English).
- Subscription promotions are redeemed through Stripe coupons, so their per-person limit is not counted.
- `SchemaTransactionTestCase` does not restore the seeded `revenue_shares` rows; tests that change them reset them.

**Staff bell:** applications, course and template submissions, tickets and replies, reported content, learner
refunds, payout requests and due payouts, FX failures and red health tiles (once an hour per service).

**E2E:** `tools/harness/e2e_m5.js` (acceptance 1–17) and the fixture `tools/harness/e2e_staff.py` are written,
**not run**. Their labels come from the builders' reports; reconcile on the first red run. 2-step sign-in with a
real TOTP code is a manual step in that pass.

### Verification pass M4 + M5 (deferred by the user, run later)
Full backend suite, `e2e_m4.js`, `e2e_m5.js` (acceptance 1–17), M1–M3 E2E reruns, phone check on every console
route, light/dark screenshots vs mockups, reviewer agent.

## Migrations the user must run on Neon
- `python manage.py migrate --database owner`: engagement **0005** (M2): inserts the "work_marked" notification wording. Adds only.
- Same command, **on dev and on e2e**, for two new columns (2026-11-07). Both add a nullable column only; no existing data changes. The app's table grants already cover new columns:
  - catalog **0005** `lectures.prerequisite_key` (prerequisite lessons);
  - identity **0002** `instructor_profiles.platform_fee_bps` (each instructor's platform fee).
  Until they run, the studio, player and console pages that read these columns fail on Neon.
- **Done 2026-11-08 by Claude Code (user's answer): all of the above and the M5 set below ran on dev and e2e,
  plus identity 0003_instructor_invites (new table, staff-only RLS).** Nothing is pending.
- **M5 (dev and e2e, same command; adds tables, columns and rows only, checked with `sqlmigrate`):** catalog **0006_console**, learning **0004_console** and **0005_console_a_verify** (a new certificate-check function; the old one stays), commerce **0004_console**, payouts **0003_console**, engagement **0006_console** and **0007_console_templates** (inserts notification wording), payouts **0004_console_c_request_failed** (choices only, no SQL), platform **0003_console_settings** (inserts settings). The console fails on Neon until these run.

## Settings still needed
- **Production web server (LiteSpeed): app links opened directly return 404** (`/login`, email links such as
  `/account/password/reset/key/…`, any refresh). The site's `.htaccess` needs the single-page-app fallback below,
  added **after** any existing rules that send `/api` and `/_allauth` to Django (not shipped in the build, so it
  can't overwrite those rules):
  ```
  RewriteEngine On
  RewriteCond %{REQUEST_URI} !^/(api|_allauth|admin|static|media)(/|$)
  RewriteCond %{REQUEST_FILENAME} !-f
  RewriteCond %{REQUEST_FILENAME} !-d
  RewriteRule ^ /index.html [L]
  ```
- **Production: `FRONTEND_URL`** = the site's public https address (e.g. `https://learn.example.com`). Every link in emails (sign-up confirmation, notifications, reminders) and Stripe's return pages use it. Unset, it was `http://localhost:5173`; production now refuses to start without a public https value.
- Azure storage account → Resource sharing (CORS) → Blob service: allow the frontend origin, methods PUT/GET/HEAD, headers `*`. Without it, browser file uploads fail (assignment hand-ins, and later studio files).
- Google/Microsoft sign-in: app registrations (`MICROSOFT_LOGIN_*`, `GOOGLE_*`); the buttons appear automatically.

## Live service checks (all PASS; they never print secrets)
| Service | Check |
|---|---|
| Azure Blob (learnhubfilesdemo / lmsdemo-resources) | `python manage.py check_storage` |
| Stripe test sandbox "KBC sandbox" | `python manage.py stripe_setup` |
| Microsoft Graph email (MAIL_MODE console for now) | `python manage.py check_mail <address>` |
| Bunny Stream library 798627 | `python manage.py check_bunny` |

Local Stripe webhooks: `stripe listen --forward-to localhost:8000/api/v1/commerce/webhooks/stripe --events checkout.session.completed,checkout.session.async_payment_succeeded,checkout.session.expired,customer.subscription.created,customer.subscription.updated,customer.subscription.deleted,invoice.paid`

---

## Basic payouts with an admin-set fee (2026-11-07, user decision; closes NEEDS-USER 2)
The user asked for something simple and flexible for the demo:
- **Default fee for new instructors.** Staff set the platform's cut of a marketplace sale (for example 20%). `GET/PUT /console/platform-fee` stores it as the marketplace row of `payouts.revenue_shares` (`instructor_bps = 10000 - fee`), so there is one source of truth.
- **Kept on approval.** Approving an instructor (`POST /console/instructors/{id}/decision`) copies the default at that moment into `instructor_profiles.platform_fee_bps`. Changing the default later only affects instructors approved after the change (and anyone with no fee of their own).
- **Per-instructor fee.** `PUT /console/instructors/{id}/fee` with `{"fee_pct": 12.5}` sets a custom fee; `{"fee_pct": null}` returns them to the default. `GET /console/instructors` shows `platform_fee_pct` and `fee_is_custom`. Every change is audited.
- **Where it applies.** `payouts.services.record_sale` uses the instructor's own fee for marketplace sales. Sales through the instructor's own coupon (97%) and the subscription pool (25%) keep their channel rates. Each earning line stores the rate it was made at (`share_bps`), so changing a fee never rewrites past earnings.
- **Instructor view.** `GET /studio/revenue` returns `platform_fee_pct` and `fee_is_custom`. The Sales & earnings page says "You keep X% of each marketplace sale".
- The console screens for these settings are built in M5 (P4 Instructors, money settings). The API is ready and tested.
- Not built (out of scope by the user's choice): a payout request button, payout schedule settings, more than one payout method, and Stripe Connect onboarding. The monthly bundle, £25 minimum and 30-day hold stay as they are (client question 2).
- Tests: `apps/payouts/tests/test_payouts.py::test_instructor_fee_replaces_default_on_marketplace_only`, and the fee steps in `core/tests/test_api_console.py`.

## Prerequisite lessons (2026-11-07, user request; closes NEEDS-USER 3)
**What it does.** An instructor can make a lesson require another lesson first ("Require students to complete another lesson first" in mockup 12). The learner can't open the locked lesson until the earlier one is complete.

**Rules**
- Data: `catalog.lectures.prerequisite_key` (nullable UUID). It points to the other lesson's `lecture_key`, not its id, because keys stay the same across course versions (new drafts copy the field).
- When the instructor sets it (`PATCH /studio/lectures/{id}` with `prerequisite_key`, or `null` to remove it), `services._check_prerequisite` rejects:
  - the lesson itself;
  - a lesson from another course or version;
  - a lesson that comes later in the course order (module position, then lesson position).
  The error code is `bad_prerequisite`.
- Lessons can be moved or deleted after the prerequisite is set. If the prerequisite is then missing or comes after the lesson, the **publish checklist** shows "Lesson 'X' needs a prerequisite that comes before it." and blocks submitting.
- Learner side (`apps/learning/api.py::_check_unlocked`, run inside `_lecture`): the lesson content, heartbeat, mark complete, quiz start, assignment hand-in and upload, file downloads and new notes all answer **403 `locked`, "Finish “X” first."** until the prerequisite has a completed progress row. If the prerequisite is missing from the live version, nothing is locked (fail-open, so learners are never stuck).
- The player outline (`GET /learning/enrollments/{id}`) gives each lesson `locked`, `prerequisite_key` and `prerequisite_title`, using the same rule with no extra queries.

**UI**
- Studio, Lesson settings card: a "Prerequisite lesson" switch. When it's on, a list of the lessons before this one (numbered `1.2 Title`), with the previous lesson chosen by default. A broken prerequisite is shown as "Missing lesson" with an error.
- Player: a lock icon and "Finish “X” first" in the course outline. Opening a locked lesson shows a locked screen with a button to go to the prerequisite. The page never asks the server for a locked lesson. "Resume" skips locked lessons.

**Tests:** `core/tests/test_api_studio.py::PrerequisiteTest`, covering the studio rules, the checklist after a reorder, the 403 lock, unlocking after completion, and the outline flags.

## M4 change log (everything changed since M3, for the planner's review)
Checkpoint commit `bff6820`, then the payouts and prerequisite work above.
- **Studio screens:** teach/apply; dashboard; my courses; the course builder:
  - Details: outcomes, requirements, rich-text description;
  - Curriculum: the mockup-12 inline editor;
  - Pricing, Coupons and Publish (checklist, submit, versions).
  Also: students, marking (files, rubric scores, essay prompts), Q&A, reviews and announcements, revenue, payouts. New artwork: `storyboard` and `coins`.
- **Studio API (all typed, in `studio_schemas.py`):**
  - dashboard;
  - instructor status on `/identity/me`;
  - submission file download;
  - draft status on course rows;
  - video details, parts, key moments, thumbnail, subtitles and fetch-by-link;
  - the editor tree carries the video's file name and size, and `prerequisite_key`.
- **Bunny:**
  - connect timeout and one retry; network errors return 503 (they used to be 500s);
  - status poll fallback when webhooks can't reach a laptop;
  - the publish checklist refreshes unfinished videos;
  - reapplying after rejection resets the application to pending.
- **Stripe:** the thank-you page asks Stripe for the Checkout Session when the webhook hasn't arrived (rate-limited, same checks as the webhook). The page no longer waits for ever: it shows a slow state and a retry button.
- **Learner:**
  - video parts and key moments listed under the video, and clicking one seeks the player;
  - notes capture the current second, which can be edited (`PATCH /learning/notes/{id}`), and clicking the time seeks the video;
  - prerequisite locks.
- **Fixes:**
  - feedback showed `<p>` tags: the learner views now render rich text safely (`RichOrText`);
  - `core.html.plain` stored `&amp;`: it now unescapes. Old dev rows are left as they are;
  - learner answers were rendered as HTML on the marking screen (XSS risk): now plain text;
  - the Swagger docs page lacked CSRF;
  - sign-up with an existing email now shows a safe hint (no account probing);
  - the contract test reads files as UTF-8.
- **Payouts:** basic fee settings (see above).
- **Migrations to apply:** catalog 0005, identity 0002 (see the top of this file).

## Extra (agreed with the user, 2026-11-07): video parts, notes moments, thumbnails (built)
Built 2026-11-07, waiting for the user's manual test.
- API: `GET studio/media/{id}/details`, `PUT studio/media/{id}/parts`, `PUT studio/media/{id}/thumbnail`; learner lecture content has `parts` and `moments` (from Bunny, cached 10 min, refreshed on save); `PATCH learning/notes/{id}` (time, clear time, text). Tests in test_api_studio / test_api_learner.
- Bunny thumbnails: the API can't pick a frame by second, so the picker offers Bunny's 5 frames or an https image link (file upload would stream through Django). The pull zone blocks requests without a referrer: `<img>` tags send one; **the production domain must be in Bunny's allowed referrers**.
- Webhook fallbacks for laptops: the order poll asks Stripe for the Checkout Session, the video status poll asks Bunny (both rate-limited, same checks as the webhooks).
1. **Instructor, in the builder's video sheet (both saved to Bunny through its API, so they show in Bunny's own player):**
   - **Parts = Bunny chapters:** name + start time (pick from the preview or type `mm:ss`); each part runs to the next one's start.
   - **Key moments = Bunny moments:** a label at a single second (e.g. "Key formula", "Common mistake").
2. **Learner: the video's parts and key moments** in Bunny's player, and also listed under the video in our style (parts as a list, moments as chips); clicking one seeks the player there (player.js `setCurrentTime`, no reload).
3. **Learner notes moments** (our style, nothing drawn in the iframe): a new note gets the current second automatically; the time can be edited by hand (`mm:ss`) before or after saving; notes are listed under the video and clicking the time seeks the video instantly. Private to the learner (notes are already private rows; needs a note-update endpoint for the time).
4. **Thumbnail picker** in the video sheet: the frame at a given second, or an uploaded image, saved to Bunny.
Keep Bunny's player (no custom player, no hls.js).

## Curriculum redesign to mockup 12 (2026-11-07, user request)
- The drawer is replaced by an inline editor: course content tree on the right (modules, drag + menu reorder, Add module, Bulk upload, tips), lesson editor in the centre (type list, video source upload / external link, file row, processed versions, subtitles, parts/moments/thumbnail), Lesson settings card (free preview, duration hh:mm:ss, completion %, required, Cancel / Save lesson). `?lesson=<id>` in the URL; phones show the list first.
- API (typed, tested): `POST studio/media/videos/fetch` (Bunny fetches a direct file link; found again by a marker title, since Bunny's fetch returns no id), `POST/DELETE studio/media/{id}/captions` (.srt/.vtt up to 1 MB: **the one upload that passes through Django, approved by the user**, forwarded to Bunny, never stored), details add `resolutions` and `captions`, the editor tree's video adds `filename` and `size_bytes`.
- Prerequisite lesson: built later the same day (section above). No autosave claim.
- Also fixed today: learner feedback showed `<p>` tags; `core.html.plain` stored `&amp;` (now stores the text); learner answers were rendered as HTML on the marking screen (stored-XSS risk, now plain text); course description uses the rich-text editor.

## M3 business (done)
- **Screens (all `/business/*` placeholders replaced):**
  - training matrix: KPI strip, URL filters (`unit`, `role`, `status`, `req`, `q`), sticky header/column, keyset "Load more", legend; cell → side sheet with the person's requirement: Extend, Exempt / Revoke, Record completion, Void, Send reminder, history timeline; phone = list of people by worst status;
  - requirements: compliance ring, targets as chips, sheet form (Course, Schedule, Reminders, Who it applies to), archive with confirmation; read-only for managers;
  - reports: by requirement, by location, audit trail (admins), CSV export with unit filter;
  - people (KPIs, filters, keyset) and person page (Profile / Training tabs, role and unit edits, remove with confirmation);
  - locations & teams: tree with per-node actions, managers picker, job roles;
  - invitations (single or bulk) and the public `/invite/:token` page (expired/used, wrong account, sign up → confirm email → back to the invite → accept → company workspace);
  - course library (assigned/completed, progress sheet) and 3-step assign with an exact count;
  - billing (plan, seats, portal, buy seats via the M1 team-plan flow) and company settings with live branding preview.
- **Runtime branding:** company colours tint the sidebar's active item and the header (CSS variables on the layout root and the phone drawer only; tokens untouched; text colour picked for contrast). Logo shown when it is an https link.
- **Layout:** `lib/page-art.ts` lets any workspace route pick its artwork (`handle: { art }`); the header search is real (business → `/business/people?q=`) and hidden where an area has none. New artwork: `chartgrid` (reports), `orgchart` (people, invites), `floorplan` (units).
- **API (all additive, typed, tested; no migrations):**
  - every `/api/v1/org/` and `/api/v1/compliance/` endpoint is typed (both in `TYPED_PREFIXES`; `export.csv` in `NOT_JSON`);
  - person view: `units`, `job_roles`, `requirement_id` on records/exemptions, `void_reason`, revoked exemptions kept as history (`revoked_at`);
  - `org/invitations/{token}` returns `role`; units return `manager_ids`; dashboard returns `people_overdue`; `org/assign` accepts `dry_run`.
- **Bugs found and fixed:**
  - managers received the whole company's unit tree (now only their own units);
  - archived requirements' cells leaked into the matrix (status filter, phone worst status);
  - people and matrix lists were in UUID order (now alphabetical: keyset on name + id);
  - the header search box did nothing;
  - unit detail claimed "no training" for sites/teams (now per-unit summary);
  - removing a person flashed an error page; admins were offered "remove yourself";
  - role badges stayed stale after assigning managers; invite redirect used the invited role instead of the real one; a dead pending invite could be offered after email confirmation;
  - CSV download could be cancelled in Firefox/Safari; compliance actions waited for every list to refetch;
  - unit pickers indented by company depth for managers; custom radio groups had no arrow-key support;
  - `/business/units` overflowed on phones (implicit grid column);
  - `serve.py` never started the Celery worker when `REDIS_URL` lives in `backend/.env` (requirement statuses never computed in E2E);
  - a killed test run left rows in the reused test database (the test base now truncates once at the start of each run).
- **Verified:**
  - backend: full suite 103 tests OK (32 min on Neon), ruff clean, `makemigrations --check` clean, query budgets now cover the person view and assignments;
  - `tsc -b` and `vite build` pass; main chunk 384 KB (115 KB gzip), unchanged;
  - `tools/harness/e2e_m3.js`: 21 steps covering acceptance 1–10 (admin, manager and learner, invite sign-up with real email confirmation, CSV header, audit, billing, branding, phone); `e2e_m1.js` and `e2e_m2.js` re-run green;
  - phone overflow + light/dark screenshots on every business route and the invite page: `node tools/harness/phone_business.js shots/phone` (builds its own company, so no demo password is needed); screenshots checked against the specs and mockups 26/05/33.
- **Reviewer:** run on the whole M3 change; all 16 findings fixed (listed above).
- **Harness additions:** `e2e_org.py` (fresh company), `e2e_wsgi.py` records `email<TAB>token` in `invite.log` when the API enqueues an invite (the app never stores or logs the token), `e2e_verify_key.py` (allauth's HMAC confirmation key), `stop.py` (stops the harness processes), `phone_business.js`; `phone_check.js` can switch company (`E2E_DEMO_ORG`).
- **Type generation without a running server:** `tools/dump_openapi.py` writes `logs/openapi.json`; then `npx openapi-typescript ../logs/openapi.json -o src/api/schema.d.ts` in `frontend/`.
- **Lessons:** never run two Django test processes at once against Neon (shared `test_*` database: deadlocks, duplicate keys); Django 5.2 calls `_fixture_setup` at class level, so hook `setUpClass`.

## M2 learning (done)
- **Player** `/learn/:slug/lecture/:key`; `/learn/:slug` resumes; `/learn/:slug/qa/:id` and `/announcements/:id` are notification links.
  - Curriculum sidebar on desktop, drawer on phones; progress ring; prev/next.
  - Finishing the course shows a celebration dialog with the certificate.
- **Lecture kinds:**
  - video: Bunny iframe + player.js; resume, real watch time every 30 s and on leave; placeholder with manual complete when not uploaded;
  - reading, external link, download;
  - live session (countdown; join link from 15 min before);
  - quiz: 7 answer types, timer with auto-submit, drafts survive a reload, review after submitting;
  - assignment: text, https link, up to 5 files sent directly to Azure; rubric; feedback.
- **Tabs:** overview + files, notes (pinned to video time), Q&A, announcements, review.
- **Pages:**
  - certificates (PDF, verify link) and public `/verify/:code`;
  - achievements;
  - required training (per company);
  - notifications page and bell;
  - settings (profile, time zone, currency, password, notification preferences, companies);
  - support tickets.
- **Backend additions:**
  - typed responses for learning/engagement/identity;
  - reloadable quiz review;
  - `my/courses?slug=`;
  - `my-review`, `my/badges`;
  - assignment file uploads (`apps/learning/uploads.py` + purge job);
  - notifications for certificate issued and work marked;
  - badges for personal completions;
  - name sanitising;
  - free enrolment goes straight to the player;
  - order items carry the course slug.
- **Bugs fixed:**
  - the workspace bell was a fake dot;
  - the review-reply link 404'd;
  - badges could get the wrong name;
  - the file purge would have crashed on hand-ins;
  - the quiz result was lost after submit;
  - a stale-cache redirect after enrolling;
  - a self-vote error;
  - an 800 KB icon bundle.
- **Verified:** `tools/harness/e2e_m2.js` (18 steps, every lecture kind, desktop + phone), M1 E2E re-run, phone overflow check, light/dark screenshots.

## M1 marketplace (done)
- **Built:**
  - catalogue filters (sidebar + phone drawer), chips, sort, grid/list, infinite load;
  - course page buy modes;
  - cart with coupon + currency;
  - Stripe checkout + thank-you polling;
  - plans (personal trial, team seats, billing portal);
  - wishlist;
  - purchase history with refunds.
- **Verified:** `tools/harness/e2e_m1.js`.

## STANDING RULES (from the user; apply to every milestone)
1. **Artwork on every page** (no flat backgrounds): see `frontend/README.md` for the variant per area.
2. **Motion**:
   - View Transitions;
   - skeleton cross-fade;
   - stagger;
   - living numbers;
   - micro-interactions;
   - subtle (150-300 ms), reduced motion respected.
3. **Design**: the approved mockups, refined; light and dark mode.
4. **Security and data**:
   - secrets only in `.env`;
   - the app never uses `lms_owner`;
   - no `--fake`;
   - Neon only gains tables, columns and rows; anything touching existing data → ask the user.

## Working rules learned (bugs these prevent)
- Duplicate Ninja schema class names silently corrupt the OpenAPI types → the contract test.
- React Query mutation callbacks don't fire if the component unmounts → derive views from server state, not local flags set in `onSuccess`.
- Never decide a redirect from cached data while it's refetching.
- Grid children need `min-w-0`; tables with `sr-only` need a `relative` wrapper (phone overflow).
- Celery must run (with Redis) for badges and emails; tests run tasks eagerly.
- Import icons one by one (the whole lucide set is ~800 KB).

## Next
1. M5 console, starting fresh. It includes the console screens for the platform fee (default and per instructor).
2. M6 polish (check the main bundle size: ~520 KB minified / 160 KB gzipped).
3. **Final test round after M6** (user decision):
   - the full backend suite. The stopped run on 2026-11-07 had two unidentified errors, around tests #30 and #97: find them;
   - the E2E scripts for M4, M5, M6 and the demo, plus every earlier one;
   - the phone check on every route, in light and dark;
   - the reviewer over the whole branch;
   - a click-through of the whole demo.
4. Deployment.
5. **M17 HR system (Breathe HR)**, after the final test round (user decision, 2026-11-14).
   Brief: `docs/milestones/M17-hr-system.md`. Needs `CREDENTIAL_ENCRYPTION_KEY`, the
   `cryptography` pin and four additive migrations first (see `NEEDS-USER.md`).

## B2C-03 — PR 2 done (2026-11-11)

Admin monetization console endpoints + token-pricing contract wired in (PR 2 of 3).
Django-Ninja routes under `/api/v1/console/pricing/token/*`, mounted alongside the
existing cash pricing console via `apps/platform/console/__init__.py`. All endpoints
require `StaffSessionAuth` + `staff(request)`; mutations forward `actor`, `reason`,
and `request` to `apps.commerce.pricing_service`, which continues to own all state.

New files:
- `backend/apps/platform/console/token_pricing.py` — the whole token-pricing surface
  plus `Console…`-prefixed request/response schemas.
- `backend/apps/platform/tests/test_console_token_pricing.py` — 14 endpoint tests.

Modified:
- `backend/apps/platform/console/__init__.py` — registers the new module.
- `backend/apps/catalog/services.py` — `create_draft` now runs
  `pricing_service.migrate_token_pricing_on_republish` after `_copy_content`,
  wrapped in try/except so republish semantics never change on failure.

Endpoints: course list/detail/PATCH, `distribute-tokens` (server-authoritative,
Hamilton allocation; client-side amounts are ignored), per-lecture/per-material
PATCH, bulk course PATCH, token pack CRUD + soft delete, token rate list + create
(past `effective_from` → 400 `RATE_EFFECTIVE_FROM_PAST`), per-currency top-up policy
upsert, bonus campaign list/create/update (activation stays blocked → 409
`F02_BLOCKED`), audit page scoped to token-pricing targets.

UNSET vs null: PATCH bodies default each optional field to the string sentinel
`"__UNSET__"`. The endpoint reads `payload.dict(exclude_unset=True)`; missing →
UNSET (service leaves the column alone), explicit `null` → clears the column,
value → sets the column. `price_tier_id` is resolved to a `PriceTier` row (404 on
unknown id) before forwarding.

Contract test (`core/tests/test_api_contract.py`) still passes — the `Console`
schema-name prefix was already enforced for the console surface; every new schema
starts with `Console…` and every typed response declares its shape.

No new models or migrations. All BLOCKED items from PR 1 (C05, F02, T03, default
top-up bounds) remain BLOCKED.

## B2C-03 — PR 1 done (2026-11-10)

Admin monetization & token pricing — foundation layer (PR 1 of 3). Models, migrations,
service, and tests only. No API routes or UI yet (PR 2 / PR 3).

New tables (all additive):
- `commerce.token_packs`, `commerce.token_rates`, `commerce.topup_policies`,
  `commerce.bonus_campaigns`, `commerce.price_snapshots`.
- Partial unique index `uq_trate_one_open` — at most one open-ended `TokenRate` at a time.
- Partial unique index `uq_topup_active_cur` — at most one active `TopUpPolicy` per currency.

New columns (nullable / defaulted — existing rows unaffected):
- `catalog.courses`: `cash_price_tier_id`, `full_course_token_price`, `token_pricing_mode`.
- `catalog.lectures`: `token_price`, `is_free_preview`.
- `catalog.lecture_resources`: `token_price`, `is_free_preview`.

Service: `apps.commerce.pricing_service` (see M13 brief for signatures).
Audit reuses the existing `platform.audit_logs` partitioned table via
`apps.platform.services.audit()`.

Migrations the user must run (owner connection, Neon):
- `commerce.0005_tokenrate_pricesnapshot_topuppolicy_bonuscampaign_and_more`
- `commerce.0006_token_pricing_constraints`
- `catalog.0007_course_cash_price_tier_and_more`

BLOCKED items (still open — PR 2 cannot close):
- **C05** default auto-weights for token distribution.
- **T03** default grant expiry duration.
- **F02** bonus-campaign activation funding model.
- Default TopUp bounds per currency.

## Seat order: whole programme or chosen modules (2026-11-29)
- **Backend:** the seat catalogue (`corporate/program_seats.py`, `SeatProgramOut.modules`) now lists each programme's modules (key, title, position, weeks) in one query. `test_program_seats` asserts the modules.
- **Frontend:** `SeatOrderBuilder.tsx` is rebuilt. Each programme card has:
  - a module rail (bars sized by weeks that fill to show what the choice covers);
  - "How they learn" (only when recorded and live both exist);
  - "Whole programme" or "Choose modules" (a ticked list; "Not sold alone" when a module has no offer);
  - the saving against buying every module, plus a nudge to switch when every module is ticked;
  - an intake picker for live, one seat stepper (at least the minimum), and "Add to order", which adds one line per item.
- **The order** is grouped by programme, with per-line steppers and prices, and a warning when the whole programme and single modules are both in it. Saving, Stripe checkout and `prices_changed` work as before. Native radios and checkboxes keep it keyboard-accessible.
- **Verified:**
  - `tsc` and `vite build` pass; the main chunk is unchanged;
  - `e2e_m24` passes: it now ticks a module, then the whole programme, 2 seats each, and pays;
  - `/business/program-seats/buy` is added to the phone and dark checks. No overflow, no console errors, no 5xx;
  - light, dark and phone screenshots checked.
- **Data:** no migration. A module with no active offer of its own shows "Not sold alone"; admins add module offers in the console.

## M26: one-step company sign-up, then the Marketplace (2026-11-29)
User decisions (2026-11-29):
- "franchises" are the existing **Site** level, shown as "Sites or branches";
- buying happens in a **Marketplace in the workspace**;
- a Breathe HR key given at sign-up **connects and starts the first import**;
- companies stuck in the old setup **open on the owner's next visit** (no bulk update).

This replaces M22 D8/D9's "workspace opens once the first order is paid".

- **Backend**
  - `program_seats.signup`: the company is created **active**. New optional `sites` and `departments` (up to 50 each; trimmed, plain text, no repeats; at most 160 characters) become units under the company root.
  - The signup API also takes an optional `hr_api_key` and `hr_environment`. After the company is saved it calls `integrations.services.connect` and then `queue_sync`. A refused key returns `hr_error`, and the company is kept.
  - New `POST /corporate/program-seats/open`: opens a company left in `ordering` or `awaiting_payment`. It is safe to repeat and admin-only (`open_setup`, audited).
  - The checklist gains `buy` (any paid programme-seat order or course-seat purchase), pointing to `/business/marketplace`.
- **Frontend**
  - `/business/start` is one form. Every section except the name is optional: billing, about, **Sites and departments** (add-a-name lists), **HR system** (Breathe key and Live or Sandbox), and brand.
  - Saving goes straight to `/business`, with a toast, or a warning if Breathe refused the key. An owner of a stuck company is opened and sent to `/business`.
  - New **Marketplace** (`/business/marketplace`, first in the Company training nav):
    - tab "Programmes and modules": the seat order builder, which stays mounted when you switch tabs, so the order isn't lost;
    - tab "Courses": the course package catalogue with a search box. `PackagesPage` now exports `PackageCatalogue`.
  - Program seats has an **"Invite people with a seat"** section (the old wizard's invite step), placed below the seat cards. "Buy more seats" goes to the Marketplace.
- **Bug found by E2E and fixed:** switching Marketplace tabs used to wipe the order being built.
- **Verified**
  - `tsc` and `vite build` pass; the main chunk grew by under 1 kB.
  - `e2e_m24` (rewritten) passes all steps: form with a site and a department, then the dashboard with "Buy training", then the Marketplace order and payment, then invite with seats, then top-up, accept, ask to join, and settings. There are no console errors and no 5xx.
  - The phone and dark checks now include `/business/marketplace` and `?tab=courses`; no overflow; screenshots checked.
  - New tests in `test_setup_wizard.OpenSignupTest` (signup opens with units, HR key connected or refused, old setup opens). `test_program_seats` is updated for the open-at-signup flow.
- **No migration.** `/business/program-seats/buy` and `BuySeatsPage` still work (old links).

## M27: instructors' courses sold to companies (2026-11-29)
User decision (2026-11-29): do A, B and C; company sales pay the **same revenue share** as a marketplace sale.

- **A: what can be a company package.**
  - Console `create_offering`, and switching a package back on, need a **published** course. An instructor's course also needs the instructor's go-ahead (`_check_sellable`).
  - The company package list and recorded checkout hide packages on courses that are not published, or that the instructor has withdrawn.
  - The console package list shows who made each course ("LearnHub" or "By <instructor>") and flags packages companies can't see.
- **B: instructor earnings.**
  - `payouts.services.record_company_sale` creates one earning per instructor at the marketplace rate (a matching rule, else their own rate, else the default), on what the company paid in GBP, with the normal hold.
  - It is called on a full card payment (`fulfillment`), on each paid instalment (`instalments`) and on a paid quote (`quotes`). It is idempotent, using unique constraints per purchase and per instalment.
  - Live training (provider-delivered) and LearnHub's own courses earn no instructor share.
  - `record_company_refund` takes back the refunded part when a company refund is processed (`cancellations`), never more than is left.
- **C: opt-in.**
  - New `PUT /studio/courses/{id}/company-sales` (allowed, suggested price a seat). The studio course detail now includes `company_sales`.
  - The Pricing tab has a **"Sell to companies"** card. Turning it off switches the course's company packages off; seats already bought stay.
  - New `GET /console/corporate/suggestions` and a **"Suggested by instructors"** card in Console › Company packages, with learner price, suggested price, instructor share and "Make a package", which opens the form with the course chosen.
- **Migrations (additive only):**
  - `catalog 0016_m27_company_sales`: `courses.company_sales` and `company_price_gbp_minor`;
  - `payouts 0007_m27_company_sales`: `earnings.seat_purchase` and `seat_instalment`, plus 2 partial unique constraints.
  - Applied on **e2e** and, with the user's OK (2026-11-29), on **dev**.
- **Bug found by tests and fixed:** a second refund on the same purchase could take back more than was earned. Refunds are now capped by what's left.
- **Verified**
  - `apps.payouts` (including the new `test_company_sales`, 7 tests), `corporate test_checkout`, `test_cancellations` and the API contract test pass: 45 tests, then the 7 again after the fix. ruff is clean, and `makemigrations --check` is clean.
  - `tsc` and `vite build` pass.
  - New `tools/harness/e2e_m27.js` passes, with no console errors or 5xx: instructor opts in at £35, staff make the package from the suggestion, and the instructor sees "On sale to companies now". Phone and dark checks show no overflow.
- **Knock-on effect:** "Python for Absolute Beginners" on dev is an instructor's course (Daniel Reeve) that was never opted in. Under rule A, companies no longer see its packages until that instructor turns on "Sell to companies".
- **Non-GBP quotes and instalment plans fixed** (user asked, 2026-11-29). They used to store the foreign amount as if it were pence.
  - New `corporate/fx.gbp_total` converts at today's rate, the same way learner orders do. Purchases now store the real `gbp_total_minor` and `fx_rate`.
  - Quotes are valued when paid. If no rate exists then, the paid seats are still given and an error is logged.
  - Instalment plans are valued when staff create them.
  - Console quote creation refuses a currency we don't sell in, or one with no exchange rate.
  - Tests: `NonGbpCompanySalesTest`. A €250 quote at 1.25 is £200, and the instructor earns £140 at 70%. A EUR instalment plan is valued in pounds. A currency with no rate is refused.
  - Existing rows are not rewritten. Earlier non-GBP purchases (if any) keep their old pound value; rewriting them would change data, so it needs the user's OK.

## M25: who sees what, reviewer findings fixed (2026-11-29)
The reviewer's 9 findings on M25 (company accounts vs personal accounts) are fixed:
1. **Logging in while another account is signed in** no longer swaps accounts silently. The login page now says "You're signed in as X on this browser" and offers "Log out and continue" or "Stay signed in". Logging out also clears the remembered invite, the chosen company and every cached list (`forgetSession`).
2. **After confirming their email,** an organisation account goes to "Set up your company" (or "Open your workspace" if it already runs one), not to "Start learning". `e2e_m25` now follows that button instead of logging in again.
3. **No shop controls for company accounts:**
   - course and programme pages show "Buy seats for your team" (for managers) and "Also learn for yourself" in place of cart, buy, wishlist, unlock and subscribe (`CompanyShopNotice`);
   - the home page hides the plan offers;
   - `/plans` is a shop path (it redirects to the workspace);
   - the footer hides Plans and Teach, and "Training for teams" goes to the Marketplace.
4. **Server:** `POST /commerce/programs/unlock-module` now refuses company accounts. `POST /commerce/tokens/access/course/{id}/enrol` allows them, because it only opens access the person already has (for example, a staff grant). Tests are in `test_account_kind`.
5. **Server rule:** an owner, admin or manager invite accepted by an account made for it (signed up after the invite was sent, within a day) makes a company account, even if the sign-up cookie was lost. Learner invites and older accounts keep their kind (`org.services._company_kind_for_new_manager`, `NewManagerInviteTest`).
6. **The `signup_as` cookie** is cleared on logout, once the account is made, and whenever someone is signed in.
7. **On `/business/start`,** a manager (not owner or admin) whose company isn't open yet sees "Your company is still being set up" instead of the create form.
8. **"For organisations"** now also shows to signed-in learners who run no company (it goes to `/business/start`), as the brief's table says. *Note:* the brief mentions a "compliance" role, but `core/permissions.py` has none (owner, admin, manager, learner), so there is nothing to add for it.
9. **The `e2e_m25` console filter** no longer ignores every 401/403/404/409. It lists exactly the expected ones by URL. The 409 retry is gone.

**Bugs the stricter filter found, and fixed:**
- Accepting an invitation fetched the used invitation again (404), because switching workspace reset every query. Invitation previews are now left out of that reset.
- A newly invited manager with no team got "Couldn't load this" on the dashboard and no company name in the header. The dashboard now says "You don't manage a team yet". `GET /org/company` checks the role only, not managed teams. Test: `test_a_new_manager_with_no_team_still_sees_the_company`.

**Verified:**
- Backend: `apps.identity`, `apps.commerce` and `apps.org` (107 tests). Then `test_account_kind` (5 tests), the business API test and the API contract test pass again after the last fixes.
- ruff is clean.
- `tsc` and `vite build` pass. The entry chunk is 152.9 kB, the same as before.
- E2E: `e2e_m25`, `e2e_m24`, `e2e_m27`, `e2e_m3` and `e2e_m6` all pass with no console errors or 5xx.
  - `e2e_m25` also checks that a company account sees no buy buttons on a course page and is sent away from `/plans`.

No migrations.

## M26 and M27: reviewer findings fixed (2026-11-30)
The reviewer ran on M26 and M27. The user asked for all 7 findings and the nits to be fixed:
1. **One "can it be sold" rule for every way a company buys.**
   - New `apps/corporate/selling.py` (`sellable_offerings`, `why_not_sellable`, `check_offering`) is used by the package list, card checkout, console quotes (on creation and again before sending), instalment plans, live training requests and live checkout.
   - A course is sold only while published, not removed, and (for an instructor's course) opted in.
   - Quotes already sent while the course was on sale stay payable, and the instructor earns on them.
   - Old packages on dev were **not** switched off in bulk (that would change data). The rule now hides them instead.
2. **Sending the company sign-up twice** (double click or retry) within 2 minutes, with the same name, hands back the company the first request made. It doesn't connect Breathe HR again. Test: `test_the_same_signup_sent_twice_makes_one_company`.
3. **Refunds on invoice payments (quotes, instalment plans).**
   - The console's Refund dialog now says "Refund it in Stripe first, then record it here", with an optional Stripe refund ID.
   - Recording it takes the instructors' share back, like a card refund.
   - Amounts are typed and shown in the currency the company paid in, and can't exceed what was paid.
   - New fields: `ConsoleRefundIn.manual` and `reference`; `ConsoleCancellationOut.purchase_currency`, `purchase_exponent`, `purchase_total_minor` and `paid_by_invoice`.
4. **"Suggested by instructors"** works out instructor rates in one batch (`payouts.preview_rates`). Query-count test: same queries for 1 or 4 courses.
5. **A paid foreign-currency quote with no rate on the day** now uses the rate kept when the quote was made (new column `corporate_quotes.fx_rate`), instead of valuing the sale at £0.
6. **Two refunds at once on one purchase** can no longer take back more than was earned: the purchase row is locked while it is worked out.
7. **Managers on the Marketplace** see "Only company admins can buy programme seats" instead of an error, and can still browse the courses.

**Nits fixed:**
- Sign-up uses the generated `SeatSignupOut` type.
- The Pricing tab's company-sales line now fits the course's real state.
- The suggestions card shows an error state.
- The console shows the server's reason a package is off sale ("removed", "not published", "the instructor hasn't agreed").
- A search with no results says so.
- The stale top-up return path now points to the Marketplace.
- Instalment earnings now add up exactly to the purchase's pound value (test: `test_instalments_add_up_to_the_purchase_in_pounds`).

**Business questions added:** `docs/client-questions.md` rows 54 (co-instructor consent) and 55 (instructor share on live training).

**Migration (additive only):** `corporate 0022_m27_quote_fx_rate`, which adds the nullable `corporate_quotes.fx_rate` column. It is applied on **e2e** and, with the user's OK (2026-11-30), on **dev**.

**Verified:**
- 33 targeted backend tests pass: `test_company_sales` (with 5 new tests), `OpenSignupTest`, `test_cancellations` and the API contract test.
- ruff is clean. `makemigrations --check` is clean apart from the new migration listed above.
- `tsc` and `vite build` pass. The entry chunk is 152.9 kB, unchanged.
- E2E `e2e_m24` and `e2e_m27` pass with no console errors or 5xx, including phone and dark mode.
- **Not run this time** (the user asked to save time): the full corporate backend suite.
