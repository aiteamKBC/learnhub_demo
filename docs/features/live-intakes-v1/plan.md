# Live intakes v1: announce, book a slot, upgrade, private intakes (plan)

Status: planned 2026-12-03 with the user. Nothing built yet. Milestones M37 to M40.

**Goal.** Programmes are sold recorded by default. Each programme can also run live
intakes. Staff announce the next intake (its dates and, when known, its groups). People and
businesses hear about it, book a seat and choose their weekly group slot. Recorded learners can
add a live seat. A business can ask for an intake of its own.

**What already exists** (so this plan only adds what's missing):
- `ProgramOffer`: live and recorded offers, for the whole programme or for one module.
- `delivery.Cohort` (the intake) and `delivery.Group`: tutor, weekly day and time, capacity.
- The intake picker at checkout (`ProgramBuy`). Automatic placement into the group with the most
  room (`commerce.programs._place`). "No group yet" is a real state: an enrolment with
  `cohort` set and `group` empty.
- Company programme seats (`ProgramSeatOrder`) and seat swaps. Company quotes
  (`CorporateQuote`) for company packages.

## 1. Decisions (user, 2026-12-03)

| # | Question | Answer |
|---|---|---|
| L1 | What does a booker choose? | The intake, then the group slot (the group's weekday and time). Full groups show but can't be picked. |
| L2 | An intake is announced before its groups exist | Booking still works. When staff add the groups, everyone booked (or their business admin) is asked to pick a slot by a deadline staff set. Anyone who hasn't picked by then goes to the group with the most room. |
| L3 | Recorded learner wants a live seat | They pay a staff-set **upgrade price**, one per live offer (whole programme and each module). Their progress carries over. |
| L4 | How people hear about intakes | All four: a "Tell me" interest list, a banner on the programme page, an email to the programme's recorded learners, and a notice on the business dashboard. The notice includes "Request your own intake". |
| L5 | A business asks for its own intake | It sends a request. Staff build a private intake that only that company can see and book. Staff send a quote; the company accepts and pays. |
| L6 | Booking rules per intake | Booking opens and closes on set dates. Each intake has a minimum number of learners. Places left are shown publicly. If the minimum isn't reached when booking closes, staff decide: run anyway, move everyone to another intake, or cancel and refund. |
| L7 | Changing intake | A learner can move to a later intake with room, free of charge, until booking closes. After that only staff can move them. |
| L8 | Live scope | Whole programme **and** single modules can be booked live and upgraded to live. |
| L9 | Private intake price | A staff quote (a total or per-seat price). The company pays by card or invoice, as company packages already do. |
| L10 | Who can join the interest list | Anyone: an email plus a consent tick when logged out, one click when logged in. One email when an intake opens, with an unsubscribe link. |
| L11 | Catalogue display | Cards show the recorded offer only. The live option (next intake, "Book a live seat") is on the programme page. |
| L12 | Live-only programme with no open intake | Show the next announced intake (or "Dates coming soon") and the interest list. No buy button until booking opens. |

## 2. How it works

**Staff (Curriculum › Delivery › Cohorts):**
1. Create an intake: name, start date and calendar (as today). New fields: booking opens on,
   booking closes on, minimum learners, capacity (exists), and visibility (public, or private to
   one company).
2. Add groups now or later. A group is a tutor, a day and time, and a capacity (as today).
3. Press **Announce**. The intake appears on the programme page. These people are told:
   - the interest list for that programme;
   - recorded learners of that programme;
   - admins of companies that have bought that programme (a dashboard notice and a
     notification).
   Announcing is done once and is recorded; editing dates afterwards tells the people already
   booked.
4. When groups are added to an intake that already has bookings, set a **slot deadline**. Each
   booked learner, or the business admin for company seats, is asked to pick a slot.
5. When booking closes below the minimum, staff get an alert. The decision dialog offers:
   - run anyway;
   - move everyone to intake X (everyone is told);
   - cancel and refund. This uses the existing refund flows: Stripe for personal orders, and
     company refunds for seat orders.

**Learner (programme page):**
- Recorded price and "Start now" first. Under it, a **live intake banner**: "Next live intake
  starts 12 January. Booking closes 15 December. 8 places left."
- **Book a live seat:** choose the intake, then the group slot (day and time; full slots are shown
  but can't be chosen). If groups aren't set yet: "We'll ask you to choose your weekly slot before
  it starts."
- If they already own the recorded version, the button reads **Add a live seat** and charges the
  upgrade price.
- **Tell me about the next intake:** a short form (email and consent) when there is no intake
  open.

**Learner (My learning):**
- A "Choose your weekly slot by 5 January" task when groups are ready.
- **Move to a later intake** (until booking closes).

**Business:**
- Dashboard: "Upcoming live intakes" for programmes they buy, with **Book seats** (the existing
  programme seats flow, with the intake and slot chosen per line or per named learner).
- **Request your own intake:** programme (or module), number of seats, preferred start month,
  preferred days and times, and notes. Staff answer with a private intake and a quote. Accepting
  creates the seat order at the quoted price, then the company pays as usual.

## 3. New and changed data (all additive; Neon may only gain)

- `delivery.Cohort`, new columns:
  - `booking_opens_on` and `booking_closes_on` (dates, nullable);
  - `min_learners` (nullable);
  - `announced_at` (nullable; empty = not public yet);
  - `slot_deadline` (date, nullable);
  - `private_org` (the company, nullable). Private intakes are filtered out of every public
    list in the selectors, and a test checks it.
- `commerce.ProgramOffer.upgrade_tier` (`PriceTier`, nullable, live offers only): the "add a live
  seat" price for people who own the matching recorded offer.
- New `delivery.IntakeInterest`: programme, email, user (nullable), consent date, unsubscribe
  token, last told date. Only staff can read it. Signing up is public and throttled.
- New `corporate.IntakeRequest` (company-owned, with `org_id` and FORCE RLS):
  - programme, module (nullable), seats, preferred start month, preferred days and times, notes;
  - status: submitted, reviewing, quoted, accepted, declined or cancelled;
  - the private intake once built;
  - the quote amount, currency and expiry.
- New wording rows (data migration, inserts only): intake announced, choose your slot, slot
  given, intake dates changed, moved to another intake, intake cancelled, request quoted.
- Two daily jobs (Celery beat):
  - **Slot deadline passed:** auto-place anyone still without a group.
  - **Booking closed below the minimum:** alert staff through `notify_staff`, with
    `courses.manage`.

## 4. Milestones

### M37 Announce intakes
- The intake fields above and the Announce action.
- `intakes()` no longer hides intakes with no groups.
- The programme page banner and the "Dates coming soon" state.
- The interest list: a public form with throttle and consent, unsubscribe, and staff can see
  and export it.
- The announcement messages to the interest list, recorded learners and business admins.
- The business dashboard notice.
- Catalogue cards show recorded only (L11).

### M38 Book a slot, change intake, the minimum
- At checkout, choose the intake and then the slot, for personal learners and company seats.
- Booking with no groups yet, the slot deadline, the reminder, and the auto-place job.
- Moving to a later intake until booking closes.
- The minimum-not-met alert and the staff decision dialog (run, move or cancel and refund).

### M39 Add a live seat (upgrade)
- The upgrade price on each live offer (whole programme and each module), set in the console.
- Upgrade checkout. Progress stays.
- The "Add a live seat" button for recorded owners.

### M40 Private intakes for businesses
- The business request form.
- Staff review: build the private intake, then send the quote.
- The business accepts, the seat order is made at the quoted price, and the company pays by
  card or invoice.
- The private intake is visible only to that company.

## 5. Questions, all answered (user, 2026-12-03)

- **Q-L1 (M38):** when an intake is cancelled, the refund is always in full, including any
  monthly payments already made.
- **Q-L2 (M37):** a slot shows the tutor's name when the group has a tutor set. Otherwise it
  shows the day and time only.
- **Q-L3 (M37):** interest-list emails are kept until the person unsubscribes, or for 24 months
  after the last email we sent them. A daily job removes the expired ones.
- **Q-L4 (M38):** for company seats, the business admin picks the slot for each named person.
  Seats with nobody named are placed automatically at the deadline.
- **Q-L5 (M39):** a recorded learner can add a live seat only until booking closes.
