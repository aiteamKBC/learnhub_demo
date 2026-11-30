# M24: Organisation setup wizard (seats per program or module) (DRAFT for review)

Status: built 2026-11-29 (see `docs/build-status.md`, M24, for what was built and the differences from this brief).
Builds on M22 (`docs/milestones/M22-b2b-program-seats.md`). Most of the parts already exist; this joins them
into one guided flow in the spirit of ChatGPT's organisation sign-up.
Product rule: sold to many providers. Every number (minimum seats, prices) is a setting, never hard-coded.

## Decisions (user, 2026-11-29)
| # | Topic | Decision |
|---|-------|----------|
| W1 | What a seat is | A seat gives one person a **whole program** or **selected modules** (live or recorded), as M22 lines do. |
| W2 | Minimum | At least 2 seats per selected program or module, on the **first** purchase of that item (the program setting `min_seats_per_line`, default 2). |
| W3 | Payment | **One permanent (one-off) payment** per seat, by card through Stripe Checkout. No yearly renewal for program or module seats. |
| W4 | Top-ups | When an item's seats are all used: **ask, then add and bill**. "You're out of seats for X. Add 1 seat for £Y?" One click goes to payment, and the person is placed when it clears. Top-ups may be a single seat. |
| W5 | Membership | **Free.** Owner, admins, managers and compliance-only staff need no seat. A seat is used only when a person is given a program or module. |
| W6 | Assigning | **After payment, inside the wizard**: an "Invite your team" step (paste emails or upload a CSV, pick each person's program or module). It can be skipped and done later on the Seats page. |
| W7 | Domain join | People with the company's verified email domain may **ask to join**. An admin approves. Joining is free (W5); a seat is given separately. |
| W8 | Leavers | A seat goes **back to the pool if unused**: the person hadn't started, or it's before the program's swap cut-off. After that it is used up. This reuses M22's release and cut-off rules. |
| W9 | Team plan | **Keep both.** The existing yearly per-seat library plan (Billing page "Buy seats") stays as a separate option. The wizard sells program and module seats only. |
| W10 | Company step | Asks for the name and currency, plus the work email domain, billing details (legal name, address, VAT number), company size and sector (optional), and logo and brand colour (optional). |
| W11 | Receipts | Stripe **receipts are enough**: no VAT invoices. Billing details are printed on the receipt. |
| W12 | Domain proof | The domain is the **owner's own verified email domain**. No DNS record. Public webmail domains (gmail.com, outlook.com…, a settings list) are refused. |
| W13 | Who gives seats | **Admins only** (owner and admins). Members who joined by domain don't see the programs that were bought and can't request seats. |
| W14 | Top-up price | Today's server price for that item, not the original order's price. |

## What exists today (do not rebuild)
- Wizard `/business/start` (`frontend/src/pages/business/CompanyStartPage.tsx`): Your company → Your order →
  Payment → Ready. `onboarding_state`: `ordering` / `awaiting_payment` / `active`, and the guard redirects until it is active.
- `POST /corporate/program-seats/signup`, order drafts, lines per offer (program, module or whole; live or
  recorded), server prices, Stripe one-off checkout, webhook → paid. Allocate, release (before start) and swaps
  with a cut-off.
- Invites (`apps/org`): email, a hashed token, 7 days, one at a time. `Organization.email_domain` exists but is unused.
- `OrgBranding` exists. Team plan: `Plan.Audience.TEAM` and a Stripe subscription with quantity.

## Gaps this milestone closes
1. **Company step (W10):** new fields.
   - `Organization`: `legal_name`, `billing_address` (JSON), `vat_number`, `size_band`, `sector`. All additive and
     nullable.
   - `email_domain` is reused. Logo and colour go to `OrgBranding`.
   - Billing details go to the Stripe customer and are printed on receipts.
2. **Invite your team step (W6):**
   - One server call takes a list of `{email, offer_line}` rows (from pasted text or CSV) and checks them all first:
     seats left per line, duplicates, already a member, malformed emails.
   - It then creates the invites and **holds** a seat per row.
   - Accepting the invite creates the membership and the allocation (enrolment) in one transaction.
   - The step shows seats left per line as you go.
   - New: invites carry an optional program-seat line. A held seat counts as used until the invite is accepted,
     revoked or expired. Expiry releases it.
3. **Top-up (W4):**
   - `POST /corporate/program-seats/lines/{id}/top-up {seats}` creates a small order of one line for the same
     offer (and cohort), at the **current** server price (W14), with no minimum. It then goes to checkout.
   - Shown where the admin hits "no seats left": the invite step, the Seats page and the swap screen.
   - The pending person is placed when the webhook marks it paid.
4. **Membership is free (W5):**
   - Program-seat companies have no member cap. `seat_limit` stays only for companies a staff member set up with
     a cap, or for a Team plan.
   - Invites without a program line never need a seat.
5. **Domain join (W7):**
   - The domain is taken from the owner's verified email (W12); webmail domains are refused.
   - **Ask:** `/join` (or the sign-up page) offers "Ask to join <Company>" to a signed-in user whose verified email
     is on that domain.
   - **Approve:** admins approve or decline from People. Approving makes them a learner member (no seat).
   - Notifications go through `notify()` and new wording goes in an insert-only data migration.
6. **Leavers (W8):** removing a member auto-releases each allocation they **haven't started** (M22 release
   rules). Started allocations stay used up and show as such on the Seats page. Logged as a `ProgramSeatEvent`.
7. **Ready step:**
   - A setup checklist on the company dashboard: invite people, branding, departments, first compliance
     training.
   - Each item can be skipped, and it disappears once everything is done.
8. **Team plan (W9):** unchanged. Fix the known gap: Team subscription seats are never written anywhere a cap
   reads. Either show them as their own "library seats" count, or leave them for a later milestone. Ask the planner.

## Screens (no mockups exist: follow `docs/design/README.md` business specs, closest mockup = checkout)
1. Your company: the fields from W10; logo upload is optional.
2. Your order: M22's order builder (program or module, live or recorded, intake, seats ≥ minimum, running total).
3. Payment: Stripe Checkout, then polling (exists).
4. Invite your team: a paste or CSV box, a program/module picker per row, seats left per line, and "Skip for now".
5. Ready: a summary plus the checklist.
- Elsewhere: the Seats page gains "Add seats" (top-up), People gains "Join requests", and Settings gains
  "Company domain".

## Open questions
None left from the planning session (W11–W14 answered 2026-11-29). Team-plan seat display (gap 8) is for the planner.

## Tests (when built)
- Backend:
  - signup with the new fields;
  - bulk invite validation (seats, duplicates, members);
  - held seats and their expiry;
  - accept → member + allocation, atomically;
  - top-up order with no minimum and the current price;
  - webhook places the pending person;
  - domain from the owner's email (webmail refused), request, approve and decline;
  - a leaver's unstarted seat returns, a started one does not;
  - RLS on any new table.
- E2E `e2e_m24.js`: the full wizard as a new company. Sign up, order 2 seats on a module and 2 on a program,
  pay (fake Stripe), invite 3 people from a CSV, hit "no seats", top up 1, accept the invites, then a domain
  join request approved by an admin. Light/dark, phone, no console errors.
