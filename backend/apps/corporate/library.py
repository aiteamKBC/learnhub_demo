"""A company's course library (user decision, 2026-11-30: option A).

A company can assign, and make requirements for:
- its own courses (made in its workspace), free;
- courses included in its business plan, when it has one, free;
- courses it bought seats on in the Marketplace: each person takes one paid seat.

LearnHub's own courses are no longer free to every company: they are bought like any other.
Courses given out before this rule keep their enrolments (nothing is taken away).
"""

from __future__ import annotations

from django.db.models import Count, Q

from .models import SeatAllocation, SeatPurchase

ACTIVE = [SeatAllocation.Status.ALLOCATED, SeatAllocation.Status.ACTIVE]


def free_rule(org_id) -> Q:
    """Courses that cost the company nothing per person."""
    from apps.platform.services import has_feature

    rule = Q(owner_org_id=org_id)
    if has_feature("business", org_id=org_id):
        rule |= Q(owner_org_id__isnull=True, in_business=True)
    return rule


def bought_course_ids(org_id):
    """Courses this company has paid recorded seats on (used or not)."""
    return SeatPurchase.objects.filter(
        org_id=org_id, status=SeatPurchase.Status.PAID, offering__delivery_type="recorded"
    ).values("offering__course_id")


def company_library(org_id):
    from apps.catalog.models import Course

    return Course.objects.filter(
        free_rule(org_id) | Q(id__in=bought_course_ids(org_id)),
        status="published", live_version__isnull=False, deleted_at__isnull=True, kind__in=Course.SELLABLE_KINDS,
    )  # fmt: skip


def is_free(org_id, course) -> bool:
    from apps.catalog.models import Course

    return Course.objects.filter(free_rule(org_id), pk=course.pk).exists()


def _open_purchases(org_id, course_id):
    """Paid recorded purchases of this course with a free seat, oldest first."""
    return (
        SeatPurchase.objects.filter(
            org_id=org_id, status=SeatPurchase.Status.PAID,
            offering__delivery_type="recorded", offering__course_id=course_id,
        )
        .annotate(used=Count("allocations", filter=Q(allocations__status__in=ACTIVE)))
        .order_by("paid_at", "id")
    )  # fmt: skip


def free_seats(org_id, course_id) -> int:
    return sum(max(0, p.quantity - p.used) for p in _open_purchases(org_id, course_id))


def free_seats_by_course(org_id, course_ids) -> dict:
    """{course_id: free seats} for many courses in one query (the library list)."""
    out: dict = {}
    rows = (
        SeatPurchase.objects.filter(
            org_id=org_id, status=SeatPurchase.Status.PAID,
            offering__delivery_type="recorded", offering__course_id__in=course_ids,
        )
        .annotate(used=Count("allocations", filter=Q(allocations__status__in=ACTIVE)))
        .values_list("offering__course_id", "quantity", "used")
    )  # fmt: skip
    for course_id, quantity, used in rows:
        out[course_id] = out.get(course_id, 0) + max(0, quantity - used)
    return out


def take_seat(org_id, course_id, user_id, *, request=None, actor_id=None):
    """Give this person a seat from the oldest purchase that has one. None when none are left."""
    from .services import allocate_seat

    for p in _open_purchases(org_id, course_id):
        if p.used < p.quantity:
            return allocate_seat(request, p.id, user_id, actor_id=actor_id)
    return None


def fill_seats(org_id) -> int:
    """Requirements on bought courses: people who must take the course but have no place on it
    get a seat while seats last (oldest requirement first). Called by every compliance refresh,
    so people left waiting get one as soon as more seats are bought. Returns seats given."""
    from django.db import connection

    with connection.cursor() as cur:
        cur.execute(
            """
            SELECT DISTINCT ON (m.user_id, q.course_id) m.user_id, q.course_id, q.created_by_id
              FROM compliance.member_status s
              JOIN compliance.requirements q ON q.id = s.requirement_id AND q.archived_at IS NULL
              JOIN org.org_members m ON m.id = s.member_id AND m.removed_at IS NULL
             WHERE s.org_id = %(org)s AND s.status <> 'exempt'
               AND NOT EXISTS (SELECT 1 FROM learning.enrollments e
                                WHERE e.org_id = s.org_id AND e.user_id = m.user_id
                                  AND e.course_id = q.course_id AND e.status <> 'superseded')
             ORDER BY m.user_id, q.course_id, q.created_at
            """,
            {"org": org_id},
        )
        waiting = cur.fetchall()
    given, empty = 0, set()
    for user_id, course_id, made_by in waiting:
        if course_id in empty:
            continue
        if take_seat(org_id, course_id, user_id, actor_id=made_by) is None:
            empty.add(course_id)  # no seats left on this course: the rest wait
        else:
            given += 1
    return given


def waiting_for_seat(org_id) -> dict:
    """{requirement_id: people who must take it but have no place yet (no seat)}."""
    from django.db import connection

    with connection.cursor() as cur:
        cur.execute(
            """
            SELECT s.requirement_id, count(*)
              FROM compliance.member_status s
              JOIN compliance.requirements q ON q.id = s.requirement_id
              JOIN org.org_members m ON m.id = s.member_id AND m.removed_at IS NULL
             WHERE s.org_id = %(org)s AND s.status <> 'exempt'
               AND NOT EXISTS (SELECT 1 FROM learning.enrollments e
                                WHERE e.org_id = s.org_id AND e.user_id = m.user_id
                                  AND e.course_id = q.course_id AND e.status <> 'superseded')
             GROUP BY s.requirement_id
            """,
            {"org": org_id},
        )
        return dict(cur.fetchall())


def seats_bought(org_id) -> None:
    """New paid seats: once saved, a compliance refresh gives them to anyone a requirement left
    waiting for a seat (fill_seats)."""
    from django.db import transaction

    from apps.compliance.tasks import refresh_org_task  # late: a task module

    transaction.on_commit(lambda: refresh_org_task.delay(str(org_id)))
