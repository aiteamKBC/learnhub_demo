"""Assign training, recorded: courses a company bought use paid seats.

Giving a bought course to people from "Assign training" takes one paid seat per person who
does not have it yet. Without enough free seats nothing is assigned and the company is told
how many to buy. The company's own courses, and those in its business plan, stay free
(apps.corporate.library).
"""

from __future__ import annotations

from django.db import transaction

from core.errors import ServiceError

from .models import CorporateOffering


def recorded_offer(course_id) -> CorporateOffering | None:
    return (
        CorporateOffering.objects.filter(
            course_id=course_id, delivery_type="recorded", is_active=True, price_tier__gbp_minor__gt=0
        )
        .select_related("price_tier")
        .first()
    )


def seat_check(org_id, course_id, needed: int) -> dict | None:
    """None when the course is free for this company. Otherwise the free seats and the gap."""
    from apps.catalog.models import Course

    from .library import free_seats, is_free

    if is_free(org_id, Course(pk=course_id)):
        return None
    offer = recorded_offer(course_id)
    return {
        "offering_id": offer.id if offer else None,  # None: no longer on sale (only seats already bought)
        "course_id": course_id,
        "price_minor": offer.price_tier.gbp_minor if offer else 0,
        "currency": "GBP",
        "free": (free := free_seats(org_id, course_id)),
        "needed": needed,
        "short": max(0, needed - free),
    }


@transaction.atomic
def assign_with_seats(request, scope, check: dict, user_ids: list) -> list:
    """One seat per person, all or nothing. Returns the user ids that got the course."""
    if check["short"] > 0:
        n = check["short"]
        raise ServiceError(
            "not_enough_seats",
            f"You need {n} more {'seat' if n == 1 else 'seats'}. Buy them, then assign again.",
            status=409,
            details={"short": n, "free": check["free"]},
        )
    from .library import take_seat

    for uid in user_ids:
        if take_seat(scope.org_id, check["course_id"], uid, request=request) is None:
            raise ServiceError(
                "not_enough_seats", "The seats ran out. Buy more, then assign again.", status=409
            )
    return list(user_ids)
