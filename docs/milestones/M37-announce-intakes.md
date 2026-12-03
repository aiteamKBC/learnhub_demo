# M37 Announce live intakes (brief)

The plan is `docs/features/live-intakes-v1/plan.md`, decisions L1 to L12 and Q-L1 to Q-L5; read it
first. This is the first of four milestones (M37 to M40). M37 makes an intake public with its
dates, tells the right people, and lets anyone ask to be told about the next one. Booking a slot
(M38), the upgrade (M39) and private intakes (M40) come later. Don't build them now, but don't
block them either.

Standing rules (user):
- Tests are written but not run until the user says.
- No side panels: use centred modals and pop-up menus.
- The E2E scripts are not a constraint; list changed labels for the rewrite.
- Never commit or push.

## Work packages

### WP1 Data (additive migrations only)
- `delivery.Cohort` gains:
  - `booking_opens_on` (date, null);
  - `booking_closes_on` (date, null; must be on or after the opening date, and on or before
    `start_date`);
  - `min_learners` (positive int, null);
  - `announced_at` (datetime, null);
  - `announced_by` (user, null);
  - `slot_deadline` (date, null; used in M38);
  - `private_org` (FK `org.Organization`, null; used in M40).
  Add check constraints for the date rules.
- New `delivery.IntakeInterest`:
  - fields: `program` (FK course), `email` (lower-cased), `user` (null), `consent_at`,
    `unsubscribe_token` (unique, random), `last_told_at` (null), `created_at`;
  - one row per programme and email (unique).
  This is personal data on a platform table. RLS: staff read only; the public sign-up and
  unsubscribe go through services that run as the app. Follow how the other platform-level
  tables with personal data are protected (see `core/tests/test_rls.py` and existing
  `*_security` migrations).
- New wording rows (a data migration that only inserts):
  - `intake_announced`, for learners and business admins, with an email copy;
  - `intake_dates_changed`, for people already booked, with an email copy.

### WP2 Staff: intake settings and Announce
- The console cohort endpoints in `backend/apps/platform/console/programs.py` take and return the
  new fields. Validate the date rules with `ServiceError`.
- `POST /console/cohorts/{id}/announce`:
  - It may only run once (`already_announced` after that), only on a public intake
    (`private_org` empty), and only when the intake has a start date and an open or planned
    status.
  - It sets `announced_at`/`announced_by` and writes to the audit log.
  - It queues the announcement (WP4) as a Celery task, so the request stays fast.
- Changing `start_date`, `booking_opens_on` or `booking_closes_on` after announcing tells the
  people already booked (`intake_dates_changed`, deduplicated per intake and day).
- Screen (Curriculum › Delivery, the cohort page and the new-cohort dialog):
  - The intake form gains "Booking opens", "Booking closes", "Minimum learners" and, if
    groups exist, the "Slot deadline" field (shown only, used in M38).
  - An **Announce** button with a confirm dialog that says who will be told and how many:
    interest list N, recorded learners N, company admins N. Add a small count endpoint for this.
  - Once announced: an "Announced on … by …" line in place of the button.

### WP3 Public: what visitors see
- `programs.intakes()` and the catalogue `intakes` field:
  - list **announced, public** intakes even when they have no groups yet;
  - each intake also returns `booking_opens_on`, `booking_closes_on`, `booking_open` (bool:
    today is within the window and the status takes learners), `places_left` and
    `has_groups`;
  - each group returns weekday, times and the tutor's name if one is set (Q-L2).
  These are read-only. Booking stays as today; the slot choice is M38. Intakes that have
  **not** been announced stay hidden from the public, but staff checkout paths that use them
  keep working. Private intakes never appear (test it).
- **Programme page** (`frontend/src/pages/CoursePage.tsx` and `features/catalog/ProgramBuy.tsx`):
  - A **live intake banner**: "Next live intake starts 12 January. Booking closes 15
    December. 8 places left." (or "Booking opens 1 November").
  - Group slots as a small list of day, time and tutor, when they exist.
  - If no intake is open: "Dates coming soon", plus the interest form.
  - A live-only programme with no open intake shows no buy button (L12).
- **Catalogue cards** show the recorded offer only (L11). A programme with only live offers
  shows "Live intake" plus the next date, or "Dates coming soon".
- **Interest form:** "Tell me about the next intake".
  - Logged-out visitors give an email and tick a consent box (the wording is a plain
    sentence; the privacy link is `/legal/privacy` if that route exists, otherwise ask).
    Logged-in people get one button.
  - `POST /catalog/programs/{id}/interest`, public, rate-limited with the existing
    throttle pattern. It always answers the same way whether or not the email is already on
    the list, so it can't be used to discover addresses.
  - Signing up twice doesn't create a second row.
- **Unsubscribe:** `GET`/`POST /catalog/interest/unsubscribe?token=` and a small public page
  `/interest/unsubscribe`.

### WP4 Telling people (the announcement task)
For one intake, tell each group once (deduplicated per intake):
1. **The interest list for that programme.**
   - Logged-in people with an account: `notify(...)` with `intake_announced` (email copy).
   - Email-only rows: send the email through the existing email sender (find it in
     `apps/engagement`; Microsoft Graph), with the unsubscribe link.
   - Set `last_told_at`.
2. **Learners with an active recorded enrolment on that programme** (any module): `notify(...)`.
3. **Admins of companies that have bought seats on that programme**, through programme seat
   orders or allocations: `notify(...)`.
- Every `url=` must be a real frontend route: the programme page `/courses/<slug>` for learners
  and the business notice route for admins.
- Never print or log email addresses in bulk; log counts only.

### WP5 Business dashboard notice
- `GET /org/upcoming-intakes` (a business route; follow the existing org dashboard endpoint and
  its permission) lists announced public intakes, soonest first, for programmes the company
  has bought seats on. Each shows the programme, intake name, start date, booking window,
  places left and the programme page link.
- Business dashboard card "Upcoming live intakes". Each row has a **Book seats** link to the
  existing programme seats flow, and the card has a **Request your own intake** button,
  disabled with the hint "Coming soon" until M40. Never show a fake form.

### WP6 Retention job (Q-L3)
- A daily Celery beat task removes interest rows that are older than 24 months since
  `last_told_at` (or `created_at` if never told). It logs counts only.

## Acceptance
- [ ] Migrations are additive. `makemigrations --check` is clean, and the new migrations are listed
      for the user. Don't run them on Neon.
- [ ] Every new endpoint has a typed 200 schema with a unique name. The contract test prefixes are
      updated if needed.
- [ ] Tests (written, not run):
  - [ ] the date rules;
  - [ ] Announce only once;
  - [ ] the announcement reaches the interest list, recorded learners and company admins
        exactly once each;
  - [ ] private and unannounced intakes are never public;
  - [ ] the interest sign-up gives the same answer for a known email and doesn't make a
        duplicate;
  - [ ] unsubscribe;
  - [ ] the retention job;
  - [ ] the business endpoint only shows that company's programmes;
  - [ ] staff permission checks (`courses.manage` or the cohort permission the console already
        uses).
- [ ] `npm run gen:api`, then `tsc -b`, oxlint and `vite build` all pass.
- [ ] Every screen:
  - [ ] has art;
  - [ ] has motion;
  - [ ] works in light and dark mode;
  - [ ] works on a phone with no horizontal scroll;
  - [ ] has loading, empty and error states;
  - [ ] is accessible;
  - [ ] uses British English;
  - [ ] uses the product name from settings, never "LearnHub".
- [ ] `docs/build-status.md` has an M37 entry, with the E2E rewrite list and the migrations
      to run.
