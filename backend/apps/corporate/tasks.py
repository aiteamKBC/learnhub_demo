"""Daily live-intake jobs (M38): place learners without a weekly slot after the slot deadline,
and tell staff about intakes whose booking closed below the minimum."""

from __future__ import annotations

from celery import shared_task


@shared_task(name="corporate.place_due_slots")
def place_due_slots() -> int:
    from . import live_intakes

    return live_intakes.place_due_slots()


@shared_task(name="corporate.intake_minimum_due")
def intake_minimum_due() -> int:
    from . import live_intakes

    return live_intakes.minimum_due()


@shared_task(name="corporate.refund_cancelled_intake")
def refund_cancelled_intake(cohort_id: str, by_id: str, note: str = "") -> dict:
    """M38: the refunds of an intake staff cancelled below its minimum (one booking at a time)."""
    from . import live_intakes

    return live_intakes.run_cancel_refunds(cohort_id, by_id, note)
