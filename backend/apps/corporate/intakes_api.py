"""Live intakes for a personal learner (M38). Mounted at /api/v1/corporate/intakes/.

A learner with a live place on a programme sees their intake and weekly slot, picks or changes
the slot until the intake starts, and moves to a later intake until booking closes (plan L1,
L2, L7). Company seat holders don't use these: their company admin picks the slot
(program-seats/slots). Schema names start with `LiveIntake` (unique across the API)."""

from __future__ import annotations

from datetime import date, time
from uuid import UUID

from django.shortcuts import get_object_or_404
from ninja import Router, Schema

from apps.catalog.models import Course
from core.auth import session_auth
from core.errors import ServiceError

from . import live_intakes as svc

router = Router(tags=["corporate"], auth=session_auth)


class LiveIntakeSlotOut(Schema):
    id: UUID
    label: str
    weekday: int | None = None
    starts_at: time | None = None
    ends_at: time | None = None
    tutor_name: str | None = None
    full: bool


class LiveIntakeLaterSlotOut(Schema):
    id: UUID
    label: str
    full: bool


class LiveIntakeLaterOut(Schema):
    id: UUID
    name: str
    start_date: date
    places_left: int | None
    has_groups: bool
    slots: list[LiveIntakeLaterSlotOut]


class LiveIntakePlaceOut(Schema):
    """`place` is null when the learner has no live place on the programme."""

    enrollment_id: UUID
    cohort_id: UUID
    intake: str
    start_date: date
    slot_deadline: date | None
    group_id: UUID | None
    slot: str | None
    can_choose: bool
    slots: list[LiveIntakeSlotOut]
    can_move: bool
    move_until: date
    later_intakes: list[LiveIntakeLaterOut]


class LiveIntakeMineOut(Schema):
    place: LiveIntakePlaceOut | None


class LiveIntakeSlotIn(Schema):
    group_id: UUID


class LiveIntakeMoveIn(Schema):
    cohort_id: UUID
    group_id: UUID | None = None


def _program(program_id) -> Course:
    return get_object_or_404(
        Course.objects.only("id", "slug", "title"), pk=program_id, kind=Course.Kind.PROGRAM
    )


@router.get("/programs/{program_id}", response=LiveIntakeMineOut)
def mine(request, program_id: UUID):
    return {"place": svc.my_place(request.user, _program(program_id))}


@router.post("/programs/{program_id}/slot", response=LiveIntakeMineOut)
def choose(request, program_id: UUID, body: LiveIntakeSlotIn):
    program = _program(program_id)
    place = svc.my_place(request.user, program)
    if place is None:
        raise ServiceError("no_live_place", "You don't have a live place on this programme.")
    from apps.learning.models import Enrollment

    svc.choose_slot(enrollment=Enrollment.objects.get(pk=place["enrollment_id"]), group_id=body.group_id,
                    by=request.user)  # fmt: skip
    return {"place": svc.my_place(request.user, program)}


@router.post("/programs/{program_id}/move", response=LiveIntakeMineOut)
def move(request, program_id: UUID, body: LiveIntakeMoveIn):
    program = _program(program_id)
    svc.move_self(user=request.user, program=program, cohort_id=body.cohort_id, group_id=body.group_id)
    return {"place": svc.my_place(request.user, program)}
