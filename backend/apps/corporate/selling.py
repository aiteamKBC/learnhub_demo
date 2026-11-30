"""M27 (A, C): what may be sold to companies. One rule for every way a company buys: the
package list, card checkout, staff quotes, instalment plans and live training.

A course is sold to companies only while it is published (and not deleted), and an
instructor's course only while the instructor says yes on Teach on LearnHub."""

from __future__ import annotations

from core.errors import ServiceError


def sellable_offerings():
    """Active company options on courses that may be sold now."""
    from .models import CorporateOffering

    return (
        CorporateOffering.objects.filter(is_active=True, course__status="published", course__deleted_at__isnull=True)
        .exclude(course__ownership="instructor", course__company_sales=False)
    )  # fmt: skip


def why_not_sellable(course) -> tuple[str, str] | None:
    """(code, plain reason) when a course can't be sold to companies now, else None."""
    from apps.catalog.models import Course

    if course.deleted_at is not None:
        return "course_removed", f"“{course.title}” has been removed, so it can't be sold."
    if course.status != Course.Status.PUBLISHED:
        return "course_not_published", "Only a published course can be sold to companies."
    if course.ownership == Course.Ownership.INSTRUCTOR and not course.company_sales:
        return (
            "not_offered_by_instructor",
            f"The instructor of “{course.title}” hasn't agreed to sell it to companies.",
        )
    return None


def is_sellable(course) -> bool:
    return why_not_sellable(course) is None


def check_sellable(course) -> None:
    """Raises the reason a course can't be sold to companies now."""
    reason = why_not_sellable(course)
    if reason:
        raise ServiceError(*reason)


def check_offering(offering) -> None:
    """An option being quoted, put on a plan or paid for must be switched on and sellable."""
    if not offering.is_active:
        raise ServiceError("offering_inactive", f"The package for “{offering.course.title}” is switched off.")
    check_sellable(offering.course)
