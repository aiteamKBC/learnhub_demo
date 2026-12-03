# M40 Private intakes for businesses

Plan: `docs/features/live-intakes-v1/plan.md` §4 M40, decisions L5 and L9. Defaults needing the
client's sign-off: questions 63 to 65 in `docs/client-questions.md`.

## What it does
1. **The company asks.** Business › Seats › Your own intakes (owners and admins). They pick a
   live offer (whole programme or one module), seats (at least the programme's minimum), the
   earliest start and the days and times that suit them. Staff with `companies.manage` are told.
   The dashboard's "Upcoming live intakes" card links here.
2. **Staff build the private intake.** Curriculum › Private intakes. "Build intake" makes a
   cohort with `private_org` set and capacity = the seats (needs `cohorts.manage` too). It is
   never announced; `commerce.programs.intakes` shows it only to that company. Staff add its
   weekly groups on the intake page as usual.
3. **Staff quote.** A total or a per-seat price, valid until a date before the start, with an
   optional note. A new quote may replace it until the company answers. The company's admins are
   told (in-app and email).
4. **The company answers.** Accept (card or invoice), decline, or withdraw before a quote.
   Accepting makes a `ProgramSeatOrder` with status `quote` (outside the one-open-draft rule) and
   one live line at the quoted price.
   - Card: a Stripe Checkout page; the existing `program_seats` webhook credits it.
   - Invoice: a Stripe invoice (metadata kind `private_intake`), credited by `invoice.paid`
     after checking the invoice id and the amount.
   Both end in `program_seats.settle`, which also marks the request paid.
5. **Staff can say it isn't possible** (before payment), with a reason the company sees. An
   unpaid checkout or invoice is closed first; an empty private intake is cancelled.
6. Once paid, the seats are ordinary programme seats: allocate, weekly slots, swaps, M38 refunds.

## Data (additive)
- `corporate 0024`: `IntakeRequest` (company-only RLS in `0025`, composite key to the order);
  `ProgramSeatOrder.Status.QUOTE` (a choices change: no SQL).
- `engagement 0021` (insert only): `intake_requested`, `intake_quote_answered`, `intake_quoted`,
  `intake_request_refused`.

## Endpoints
- Company: `GET/POST /corporate/program-seats/intake-requests`, `POST …/{id}/withdraw|decline|accept|pay`.
- Staff: `GET /console/intake-requests`, `POST …/{id}/build|quote|refuse`; nav count `intake_requests_open`.

## Acceptance
- A private intake is never in public lists, announcements or another company's catalogue.
- Prices come only from the stored quote; the browser sends ids.
- An expired quote, a started or cancelled intake, or a changed billing currency can't be accepted.
- A refused request can't be paid afterwards (checkout closed, invoice voided, late payments
  raise for staff to refund).
- Tests: `apps/corporate/tests/test_private_intakes.py`.
