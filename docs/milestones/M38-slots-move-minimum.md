# M38 Weekly slots, moving intake and the minimum (brief)

The plan is `docs/features/live-intakes-v1/plan.md` (L1, L2, L6, L7; Q-L1 and Q-L4 answered on
2026-12-03). M37 made intakes public; this milestone lets people book a weekly group slot, move
intake, and lets staff decide what happens when an intake stays below its minimum. M39 (upgrade)
and M40 (private intakes) come later.

Standing rules (user):
- Tests are written but not run until the user says.
- No side panels: use centred modals and pop-up menus.
- The E2E scripts are not a constraint; list changed labels for the rewrite.
- Never commit or push. Ask before running migrations on dev.

## Work packages

### WP1 Data (additive migrations only)
- `delivery.Cohort` gains:
  - `slots_asked_at`;
  - `minimum_decision` (`run`, `moved` or `cancelled`), `minimum_decided_at`,
    `minimum_decided_by`;
  - `moved_to` (the intake its learners went to).
- `commerce.OrderItem.group`: the slot chosen at checkout.
- `corporate.ProgramSeatLine` gains `refunded_at` and `refund_ref`.
- New wording rows (a data migration that only inserts):
  - `intake_choose_slot` and `intake_choose_slot_company`;
  - `intake_slot_given`;
  - `intake_moved`;
  - `intake_cancelled`;
  - `intake_below_minimum`.

### WP2 Choosing the slot (L1, L2, Q-L4)
- **Checkout:** a personal live place needs a slot once the intake's groups are set. A full or
  foreign slot is refused. An announced intake with no groups yet books without a slot.
  Payment places the learner in the chosen group, or in the group with the most room if it
  filled meanwhile.
- **Learner (personal place):** see the intake and slot, and change the slot until the intake
  starts.
- **Company admin:** picks the slot for each named seat holder. Managers see their own people,
  read only.
- **Staff, on the intake page:**
  - see who is waiting for a slot;
  - "Ask them to choose" (needs groups and a slot deadline before the start date) tells
    personal learners, and the admins of companies with people waiting.
- **Daily job:** after the slot deadline, anyone still without a slot gets the group with the
  most room and is told. If every group is full, managers are told, as at checkout.

### WP3 Moving intake (L7)
- A personal learner moves to a later announced intake of the same programme, with room and
  booking open, free of charge, until their own intake's booking closes.
- Their order line moves with them, so later refunds find it.
- Company seats move only through staff (the minimum decision) or seat swaps.

### WP4 The minimum (L6, Q-L1)
- **Daily job:** an intake whose booking has closed below `min_learners`, with no decision yet,
  is flagged once to staff holding `cohorts.manage`.
- **Staff decide on the intake page:**
  - **Run:** nothing changes.
  - **Move everyone** to a later intake with room for all of them. Seat lines and order lines
    follow. Learners are placed at once if the target's slot deadline has passed; otherwise
    they wait to choose. Each learner is told.
  - **Cancel and refund in full:**
    - one-off payments refund the line;
    - monthly plans refund every payment made and cancel the plan;
    - company seat lines refund the line and release the seats;
    - payments with no Stripe reference, or that fail, are listed to do by hand or retry;
    - retrying only repeats what didn't go through;
    - each learner is told.
- **Refund preview** before cancelling, with amounts and a "by hand" mark.

### WP5 Screens
- **Course page buy box:** a weekly class time picker. When the groups aren't set yet, it says
  "We'll ask you to choose".
- **Course page, enrolled:** a "your live place" box with "Choose a time" or "Change time", and
  "Move intake", each in a centred dialog.
- **`/business/program-seats`:** a "Weekly class times" card.
- **`/curriculum/cohorts/:id`:**
  - "Waiting for a weekly slot (n)", with "Ask them to choose";
  - the "below its minimum" banner and decision dialog;
  - a line recording the decision once made.

## Acceptance
- Backend: tests in `apps/corporate/tests/test_live_intakes_m38.py` (written, not run); ruff and
  `makemigrations --check` clean.
- Frontend: `tsc -b`, oxlint and `vite build` pass; light, dark and phone checked when the
  migrations are on dev.
- Reviewer agent run and findings fixed or explained in build-status.
