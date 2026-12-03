"""Optimised reads for the instructor studio (mockups 01, 19, 24): course rows, trends,
recent sales and activity, and each learner's progress on a course.

Every function takes course ids or a course the caller has ALREADY been checked against
(`studio.editable` / `studio._my_course_ids`). Learners' rows (enrolments, attempts,
submissions, orders) are private: callers run the learner reads inside the studio's
narrow elevated context, so every query here filters on those courses or on the
instructor's own earnings explicitly. Personal data stays minimal: a buyer or learner in
a feed is a first name only.

Learning, commerce, payouts and engagement sit above catalog, so they are imported inside
the functions (STRUCTURE.md: dependencies point upward)."""

from datetime import datetime, timedelta
from uuid import UUID

from django.db.models import Count, F, IntegerField, OuterRef, Q, Subquery, Sum
from django.db.models.functions import Coalesce
from django.utils import timezone

from core.errors import ServiceError

from .models import Course, CourseVersion, Lecture, Section

PERIOD_DAYS = (7, 30, 90, 365)  # the ranges the sales page offers


def first_name(full_name: str, email: str = "") -> str:
    """What a feed shows of a person: their first name, or an initial."""
    parts = (full_name or "").split()
    if parts:
        return parts[0][:40]
    return f"{email[:1].upper()}." if email else "A learner"


# ---------------------------------------------------------------- periods
def month_to_date(now: datetime | None = None) -> tuple[datetime, datetime, datetime]:
    """This month so far, and the same stretch of last month: (start, prev_start, prev_end)."""
    now = now or timezone.now()
    start = timezone.localtime(now).replace(day=1, hour=0, minute=0, second=0, microsecond=0)
    prev_start = (start - timedelta(days=1)).replace(day=1)
    prev_end = min(prev_start + (now - start), start)
    return start, prev_start, prev_end


def last_days(days: int, now: datetime | None = None) -> tuple[datetime, datetime]:
    """The last `days` days and the same length before them: (start, prev_start)."""
    if days not in PERIOD_DAYS:
        raise ServiceError("bad_period", "Choose 7, 30, 90 or 365 days.")
    now = now or timezone.now()
    start = now - timedelta(days=days)
    return start, start - timedelta(days=days)


# ---------------------------------------------------------------- course rows
def course_rows(*, ids, user_id) -> list[dict]:
    """My courses (studio list and dashboard table) in four queries, however many courses:
    the courses with their current version's section and lesson counts, the open drafts'
    status, and earnings with the sales count."""
    from apps.payouts.models import Earning

    current = Coalesce(
        F("live_version_id"),
        Subquery(CourseVersion.objects.filter(course_id=OuterRef("pk")).order_by("-number").values("id")[:1]),
    )
    sections = (
        Section.objects.filter(version_id=OuterRef("current_version"))
        .order_by()
        .values("version_id")
        .annotate(n=Count("id"))
        .values("n")
    )
    lectures = (
        Lecture.objects.filter(version_id=OuterRef("current_version"))
        .order_by()
        .values("version_id")
        .annotate(n=Count("id"))
        .values("n")
    )
    open_states = ["draft", "in_review", "changes_requested"]
    courses = list(
        Course.objects.filter(pk__in=ids, deleted_at__isnull=True)
        .select_related("category")
        .annotate(current_version=current)
        .annotate(
            n_sections=Coalesce(Subquery(sections, output_field=IntegerField()), 0),
            n_lectures=Coalesce(Subquery(lectures, output_field=IntegerField()), 0),
        )
        .order_by("-updated_at")
    )
    # the newest open version's status: draft / in_review / changes_requested
    open_status = {}
    for course_id, status in (
        CourseVersion.objects.filter(course_id__in=ids, status__in=open_states)
        .order_by("course_id", "-number")
        .values_list("course_id", "status")
    ):
        open_status.setdefault(course_id, status)
    item = Q(order_item__isnull=False)
    money = {
        r["course_id"]: r
        for r in Earning.objects.filter(user_id=user_id, course_id__in=ids)
        .values("course_id")
        .annotate(
            total=Sum("amount_gbp_minor"),
            sold=Count("id", filter=item & Q(kind=Earning.Kind.SALE)),
            refunded=Count("id", filter=item & Q(kind=Earning.Kind.REFUND)),
        )
    }
    out = []
    for c in courses:
        m = money.get(c.id, {})
        out.append({
            "id": c.id, "slug": c.slug, "title": c.title, "ownership": c.ownership, "status": c.status,
            "students": c.student_count, "rating_avg": float(c.rating_avg), "rating_count": c.rating_count,
            "has_draft": c.id in open_status, "draft_status": open_status.get(c.id),
            "earned_gbp_minor": m.get("total") or 0, "updated_at": c.updated_at,
            "thumbnail_url": c.thumbnail_url, "category": c.category.name if c.category_id else None,
            "section_count": c.n_sections, "lecture_count": c.n_lectures,
            "sales": max(0, (m.get("sold") or 0) - (m.get("refunded") or 0)),
        })  # fmt: skip
    return out


# ---------------------------------------------------------------- trends
def _earnings_split(*, user_id, start, prev_start, prev_end) -> dict:
    """One query: earnings, gross sales and sale / refund counts in a range and the one before."""
    from apps.payouts.models import Earning

    now_ = Q(earned_at__gte=start)
    prev = Q(earned_at__gte=prev_start, earned_at__lt=prev_end)
    sale = Q(kind=Earning.Kind.SALE, order_item__isnull=False)
    refund = Q(kind=Earning.Kind.REFUND, order_item__isnull=False)
    return Earning.objects.filter(user_id=user_id, earned_at__gte=prev_start).aggregate(
        earned=Sum("amount_gbp_minor", filter=now_, default=0),
        earned_prev=Sum("amount_gbp_minor", filter=prev, default=0),
        gross=Sum("gross_gbp_minor", filter=now_ & Q(kind=Earning.Kind.SALE), default=0),
        gross_prev=Sum("gross_gbp_minor", filter=prev & Q(kind=Earning.Kind.SALE), default=0),
        sales=Count("id", filter=now_ & sale),
        sales_prev=Count("id", filter=prev & sale),
        refunds=Count("id", filter=now_ & refund),
        refunds_prev=Count("id", filter=prev & refund),
    )


def dashboard_trends(*, ids, user_id, now=None) -> dict:
    """The studio home's comparisons: this month so far against the same days last month.
    Enrolments are learners' rows: call inside the studio's elevated context."""
    from apps.learning.models import Enrollment

    start, prev_start, prev_end = month_to_date(now)
    money = _earnings_split(user_id=user_id, start=start, prev_start=prev_start, prev_end=prev_end)
    joined = (
        Enrollment.objects.filter(course_id__in=ids, enrolled_at__gte=prev_start)
        .exclude(status=Enrollment.Status.SUPERSEDED)
        .aggregate(
            now=Count("id", filter=Q(enrolled_at__gte=start)),
            prev=Count("id", filter=Q(enrolled_at__lt=prev_end)),
        )
    )
    return {
        "earned_this_month_gbp_minor": money["earned"],
        "earned_prev_period_gbp_minor": money["earned_prev"],
        "sales_this_month": money["sales"],
        "sales_prev_period": money["sales_prev"],
        "new_students_this_month": joined["now"],
        "new_students_prev_period": joined["prev"],
    }


def revenue_period(*, user_id, days: int, now=None) -> dict:
    now = now or timezone.now()
    start, prev_start = last_days(days, now)
    return {"days": days, "start": start, "prev_start": prev_start,
            **_earnings_split(user_id=user_id, start=start, prev_start=prev_start, prev_end=start)}  # fmt: skip


# ---------------------------------------------------------------- recent sales
def transactions(*, user_id, cursor: str | None = None, limit: int = 10) -> dict:
    """The instructor's latest sales and refunds, newest first (keyset on the earning id,
    uuidv7 so time-ordered). Only THIS instructor's earnings: the buyer's first name is read
    from the order behind each of them. Call inside the studio's elevated context."""
    from apps.commerce.models import OrderItem
    from apps.payouts.models import Earning

    limit = max(1, min(limit, 50))
    qs = Earning.objects.filter(user_id=user_id, kind__in=[Earning.Kind.SALE, Earning.Kind.REFUND]).filter(
        Q(order_item__isnull=False) | Q(seat_purchase__isnull=False)
    )
    if cursor:
        try:
            qs = qs.filter(id__lt=UUID(cursor))
        except ValueError as exc:  # a malformed cursor from an old link
            raise ServiceError("bad_cursor", "That page link is not valid.") from exc
    rows = list(
        qs.select_related("course")
        .only("id", "earned_at", "kind", "course_id", "course__title", "order_item_id", "seat_purchase_id",
              "gross_gbp_minor", "amount_gbp_minor", "available_at", "payout_id")
        .order_by("-id")[: limit + 1]
    )  # fmt: skip
    more = len(rows) > limit
    rows = rows[:limit]
    items = {
        i.id: i
        for i in OrderItem.objects.filter(pk__in=[e.order_item_id for e in rows if e.order_item_id])
        .select_related("order__user")
        .only("id", "order_id", "order__user__full_name", "order__user__email")
    }
    now = timezone.now()
    out = []
    for e in rows:
        item = items.get(e.order_item_id)
        if item is not None:
            buyer, ref = (
                first_name(item.order.user.full_name, item.order.user.email),
                str(item.order_id)[:8].upper(),
            )
        else:
            buyer, ref = "A company", str(e.seat_purchase_id or e.id)[:8].upper()
        out.append({
            "id": e.id, "at": e.earned_at, "kind": e.kind, "course_id": e.course_id, "course_title": e.course.title,
            "buyer": buyer, "order_ref": ref, "sale_gbp_minor": e.gross_gbp_minor, "earned_gbp_minor": e.amount_gbp_minor,
            "available": e.available_at <= now, "paid_out": e.payout_id is not None,
        })  # fmt: skip
    return {"items": out, "next_cursor": str(rows[-1].id) if more and rows else None}


# ---------------------------------------------------------------- recent activity
def activity(*, ids, limit: int = 8) -> list[dict]:
    """The latest enrolments, reviews, questions and hand-ins on these courses, newest first
    (four small queries, each capped). Enrolments are personal learners only, as on the
    students list. Call inside the studio's elevated context."""
    from apps.engagement.models import Question, Review
    from apps.learning.models import Enrollment, Submission

    limit = max(1, min(limit, 20))
    events = []
    for e in (
        Enrollment.objects.filter(course_id__in=ids, org__isnull=True)
        .exclude(status=Enrollment.Status.SUPERSEDED)
        .select_related("course", "user")
        .only("enrolled_at", "course_id", "course__title", "user__full_name", "user__email")
        .order_by("-enrolled_at")[:limit]
    ):
        events.append(("enrolment", e.enrolled_at, e.course, e.user, "", None))
    for r in (
        Review.objects.filter(course_id__in=ids, status="published")
        .select_related("course", "user")
        .only("created_at", "rating", "course_id", "course__title", "user__full_name", "user__email")
        .order_by("-created_at")[:limit]
    ):
        events.append(("review", r.created_at, r.course, r.user, "", r.rating))
    for q in (
        Question.objects.filter(course_id__in=ids, hidden_at__isnull=True)
        .select_related("course", "user")
        .only("created_at", "title", "course_id", "course__title", "user__full_name", "user__email")
        .order_by("-created_at")[:limit]
    ):
        events.append(("question", q.created_at, q.course, q.user, q.title, None))
    for s in (
        Submission.objects.filter(enrollment__course_id__in=ids)
        .select_related("enrollment__course", "enrollment__user", "assignment__lecture")
        .only("submitted_at", "enrollment__course_id", "enrollment__course__title", "enrollment__user__full_name",
              "enrollment__user__email", "assignment__lecture__title")
        .order_by("-submitted_at")[:limit]
    ):  # fmt: skip
        events.append(("submission", s.submitted_at, s.enrollment.course, s.enrollment.user,
                       s.assignment.lecture.title, None))  # fmt: skip
    events.sort(key=lambda ev: ev[1], reverse=True)
    return [{"kind": kind, "at": at, "course_id": course.id, "course_title": course.title,
             "who": first_name(user.full_name, user.email), "title": title, "rating": rating}
            for kind, at, course, user, title, rating in events[:limit]]  # fmt: skip


# ---------------------------------------------------------------- students
def _assessed_keys(version_id) -> tuple[set, set]:
    """The quiz and assignment lessons of a version: (quiz keys, assignment keys)."""
    quizzes, assignments = set(), set()
    if version_id is None:
        return quizzes, assignments
    for kind, key in Lecture.objects.filter(
        version_id=version_id, kind__in=[Lecture.Kind.QUIZ, Lecture.Kind.ASSIGNMENT]
    ).values_list("kind", "lecture_key"):
        (quizzes if kind == Lecture.Kind.QUIZ else assignments).add(key)
    return quizzes, assignments


def _certificate_state(*, issued: bool, completed: bool) -> str:
    return "issued" if issued else "eligible" if completed else "not_yet"


def _learners(course: Course):
    """The learners the studio shows: personal enrolments that are running or finished.
    Company learners' progress belongs to their company."""
    from apps.learning.models import Enrollment

    return Enrollment.objects.filter(course=course, org__isnull=True, status__in=["active", "completed"])


def student_rows(*, course: Course, limit: int = 200) -> list[dict]:
    """The course's learners with quizzes passed, assignments handed in and their
    certificate, in five queries however many learners. Call inside the elevated context."""
    from apps.learning.models import Certificate, QuizAttempt, Submission

    rows = list(_learners(course).select_related("user").order_by("-enrolled_at")[: max(1, min(limit, 500))])
    ids = [e.id for e in rows]
    quiz_keys, task_keys = _assessed_keys(course.live_version_id)
    passed = dict(
        QuizAttempt.objects.filter(enrollment_id__in=ids, passed=True, lecture_key__in=quiz_keys)
        .values("enrollment_id")
        .annotate(n=Count("lecture_key", distinct=True))
        .values_list("enrollment_id", "n")
    )
    handed_in = dict(
        Submission.objects.filter(enrollment_id__in=ids, lecture_key__in=task_keys)
        .exclude(status="returned")
        .values("enrollment_id")
        .annotate(n=Count("lecture_key", distinct=True))
        .values_list("enrollment_id", "n")
    )
    issued = set(
        Certificate.objects.filter(enrollment_id__in=ids, revoked_at__isnull=True).values_list(
            "enrollment_id", flat=True
        )
    )
    return [{"enrollment_id": e.id, "name": e.user.full_name, "email": e.user.email,
             "progress_pct": float(e.progress_pct), "status": e.status, "enrolled_at": e.enrolled_at,
             "last_accessed_at": e.last_accessed_at,
             "quizzes_passed": passed.get(e.id, 0), "quizzes_total": len(quiz_keys),
             "assignments_done": handed_in.get(e.id, 0), "assignments_total": len(task_keys),
             "certificate": _certificate_state(issued=e.id in issued, completed=e.status == "completed")}
            for e in rows]  # fmt: skip


def student_detail(*, course: Course, enrollment_id) -> dict:
    """One learner on one course (mockup 24's side card, shown in a modal): progress by
    section, every quiz and assignment, and what they did last. Answers 404 for anyone who
    is not a personal learner on THIS course. Call inside the elevated context."""
    from apps.learning.models import Certificate, LectureProgress, QuizAttempt, Submission

    e = _learners(course).select_related("user").filter(pk=enrollment_id).first()
    if e is None:
        raise ServiceError("not_found", "Learner not found.", status=404)
    lectures = list(
        Lecture.objects.filter(version_id=course.live_version_id)
        .select_related("section", "quiz", "assignment")
        .order_by("section__position", "position")
    )
    done_at = dict(
        LectureProgress.objects.filter(enrollment=e, completed_at__isnull=False).values_list(
            "lecture_key", "completed_at"
        )
    )
    attempts = list(
        QuizAttempt.objects.filter(enrollment=e).exclude(status="in_progress").order_by("submitted_at")
    )
    subs = list(Submission.objects.filter(enrollment=e).order_by("attempt_no", "submitted_at"))
    cert = Certificate.objects.filter(enrollment=e, revoked_at__isnull=True).only("issued_at").first()

    sections, by_section, titles = [], {}, {}
    for lec in lectures:
        titles[lec.lecture_key] = lec.title
        s = by_section.get(lec.section_id)
        if s is None:
            s = by_section[lec.section_id] = {
                "id": lec.section_id,
                "title": lec.section.title,
                "done": 0,
                "total": 0,
            }
            sections.append(s)
        s["total"] += 1
        s["done"] += lec.lecture_key in done_at

    quizzes, assignments = [], []
    for lec in lectures:
        if lec.kind == Lecture.Kind.QUIZ and hasattr(lec, "quiz"):
            mine = [a for a in attempts if a.lecture_key == lec.lecture_key]
            scores = [float(a.score_pct) for a in mine if a.score_pct is not None]
            quizzes.append({
                "lecture_key": lec.lecture_key, "title": lec.title, "attempts": len(mine),
                "best_pct": max(scores) if scores else None, "passed": any(a.passed for a in mine),
                "waiting": any(a.status == "needs_grading" for a in mine), "pass_mark_pct": lec.quiz.pass_mark_pct,
                "last_at": mine[-1].submitted_at if mine else None,
            })  # fmt: skip
        elif lec.kind == Lecture.Kind.ASSIGNMENT and hasattr(lec, "assignment"):
            mine = [s for s in subs if s.lecture_key == lec.lecture_key]
            last = mine[-1] if mine else None
            assignments.append({
                "lecture_key": lec.lecture_key, "title": lec.title, "status": last.status if last else "not_submitted",
                "attempts": len(mine), "score": last.score if last else None, "max_score": lec.assignment.max_score,
                "passed": last.passed if last else None, "submitted_at": last.submitted_at if last else None,
            })  # fmt: skip

    recent = [{"kind": "lesson", "title": titles[k], "at": at, "passed": None}
              for k, at in done_at.items() if k in titles and titles[k]]  # fmt: skip
    recent += [{"kind": "quiz", "title": titles[a.lecture_key], "at": a.submitted_at, "passed": a.passed}
               for a in attempts if a.lecture_key in titles and a.submitted_at]  # fmt: skip
    recent += [{"kind": "assignment", "title": titles[s.lecture_key], "at": s.submitted_at, "passed": s.passed}
               for s in subs if s.lecture_key in titles]  # fmt: skip
    recent.sort(key=lambda r: r["at"], reverse=True)

    quiz_keys = {q["lecture_key"] for q in quizzes}
    return {
        "enrollment_id": e.id, "name": e.user.full_name, "email": e.user.email, "status": e.status,
        "progress_pct": float(e.progress_pct), "enrolled_at": e.enrolled_at, "last_accessed_at": e.last_accessed_at,
        "completed_at": e.completed_at,
        "lessons_done": sum(1 for lec in lectures if lec.lecture_key in done_at), "lessons_total": len(lectures),
        "quizzes_passed": sum(1 for q in quizzes if q["passed"]), "quizzes_total": len(quiz_keys),
        "assignments_done": sum(1 for a in assignments if a["status"] in ("submitted", "graded")),
        "assignments_total": len(assignments),
        "certificate": _certificate_state(issued=cert is not None, completed=e.status == "completed"),
        "certificate_issued_at": cert.issued_at if cert else None,
        "sections": sections, "quizzes": quizzes, "assignments": assignments, "recent": recent[:8],
    }  # fmt: skip
