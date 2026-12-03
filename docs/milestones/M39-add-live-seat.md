# M39 Add a live seat (upgrade) (brief)

The plan is `docs/features/live-intakes-v1/plan.md` (L3, L8, Q-L5). M37 announced intakes and M38
added slots, moving and the minimum. This milestone lets a learner who already has a programme (or a
module) recorded add a live seat for a staff-set upgrade price, keeping their progress. M40 (private
intakes) comes next.

Standing rules (user):
- Tests are written but not run until the user says.
- No side panels: use centred modals and pop-up menus.
- The E2E scripts are not a constraint; list changed labels for the rewrite.
- Never commit or push. Ask before running migrations on dev.

## Defaults built (listed in `docs/client-questions.md`, Q-L6 to Q-L9)
- **Q-L6:** who counts as a recorded owner. Anyone whose own (personal) access covers the same
  scope and who isn't live yet, however they got it: bought, tokens or a staff grant. Company seats
  are not upgraded here; companies buy live seats.
- **Q-L7:** a live offer with no upgrade price. Recorded owners can still book it at the full live
  price, as today.
- **Q-L8:** an upgrade is paid in full, never monthly.
- **Q-L9:** refunding an upgrade (by the learner within the refund window, or by staff when an
  intake is cancelled) refunds the upgrade price and ends only the live place. Recorded access stays.

## Work packages

### WP1 Data (additive migration only)
- `commerce.ProgramOffer.upgrade_tier`: a price tier, empty by default. Live offers only.
- `commerce.OrderItem.is_upgrade`: true when the line was sold at the upgrade price.

### WP2 Selling the upgrade
- `programs.upgradable(enrolment, offer)`: the offer is live and has an upgrade price; the learner
  has personal access to the same scope (whole programme, or that module, or the whole programme for
  a module offer) and isn't in an intake.
- Checkout uses the upgrade price and one payment, marks the line `is_upgrade`, and keeps the usual
  rules: an announced intake inside its booking window (Q-L5), a weekly slot once the groups are set.
- Payment places the learner in the intake on their existing enrolment. Progress, source and the
  modules they own stay as they were.
- The course page API gives each live offer an `upgrade_price` when the viewer qualifies.

### WP3 Refunds
- `check_refund` allows an upgrade line. The learner refund and the M38 cancel refund end the live
  place only (the enrolment leaves its intake and group; it is never revoked).

### WP4 Screens
- **Console, programme › Offers:** an "Upgrade price for recorded learners" select on live offers,
  and the upgrade price in the table.
- **Course page buy box:** for a recorded owner, the live option reads "Add a live seat", shows the
  upgrade price (with the full price struck through), says progress is kept, and the button reads
  "Add my live seat". Same intake and slot pickers as booking.

## Acceptance
- Backend: tests in `apps/commerce/tests/test_program_upgrade.py` (written, not run); ruff and
  `makemigrations --check` clean.
- Frontend: `tsc -b`, oxlint and `vite build` pass.
- Reviewer agent run and findings fixed or explained in build-status.
