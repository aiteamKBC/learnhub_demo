"""Console header: global search and the sidebar badge counts.

Search results link to console routes with a query parameter that opens the matching
detail panel (the pages read it):

    /console/students?user=<id>       /console/instructors?user=<id>
    /console/courses?course=<id>      /console/sales?order=<id>
    /console/communications?ticket=<id>   /console/certificates?q=<code>
    /console/programs/<id>   /console/cohorts/<id>   /console/companies?company=<id>

Programs and cohorts only show to staff whose roles can open them (programs.build or
cohorts.manage), and every count is only filled in for the people who can act on it.
"""

import re
from uuid import UUID

from django.db.models import Q
from ninja import Schema

from apps.catalog.models import CertificateTemplate, Course, CourseVersion
from apps.commerce.models import Order
from apps.engagement.models import ContentReport, Ticket
from apps.identity.models import InstructorProfile, User
from apps.learning.models import Certificate
from apps.org.models import Organization
from apps.payouts.models import PayoutRequest
from core.staff_perms import has_perm

from .common import router, staff

UUID_PREFIX = re.compile(r"^[0-9a-f-]{8,36}$")


class ConsoleSearchHitOut(Schema):
    id: UUID
    title: str
    subtitle: str
    url: str


class ConsoleSearchGroupOut(Schema):
    key: str  # users | instructors | courses | orders | tickets | certificates
    label: str
    hits: list[ConsoleSearchHitOut]


class ConsoleSearchOut(Schema):
    q: str
    groups: list[ConsoleSearchGroupOut]


class ConsoleNavCountsOut(Schema):
    approvals: int
    tickets_open: int
    reports_open: int
    payout_requests: int
    # 0 for anyone whose roles can't open the page behind the count
    otj_pending: int = 0
    seat_swaps_open: int = 0
    company_requests_open: int = 0
    intake_requests_open: int = 0  # M40
    company_cancellations_open: int = 0
    instructor_applications: int = 0


def _people(q: str, n: int):
    match = Q(email__icontains=q) | Q(full_name__icontains=q)
    rows = list(User.objects.filter(match, anonymized_at__isnull=True).order_by("full_name", "id")[: n * 2])
    teaching = set(InstructorProfile.objects.filter(user__in=rows).values_list("user_id", flat=True))
    learners = [u for u in rows if u.id not in teaching][:n]
    instructors = [u for u in rows if u.id in teaching][:n]
    return (
        [{"id": u.id, "title": u.full_name or u.email, "subtitle": u.email, "url": f"/console/students?user={u.id}"}
         for u in learners],
        [{"id": u.id, "title": u.full_name or u.email, "subtitle": u.email, "url": f"/console/instructors?user={u.id}"}
         for u in instructors],
    )  # fmt: skip


def _programs(request, q: str, n: int):
    """Programs and cohorts, for staff who may open them (otherwise none)."""
    from apps.delivery.models import Cohort

    if not (has_perm(request, "programs.build") or has_perm(request, "cohorts.manage")):
        return [], []
    programs = [{"id": c.id, "title": c.title, "subtitle": "Program", "url": f"/console/programs/{c.id}"}
                for c in Course.objects.filter(kind=Course.Kind.PROGRAM, deleted_at__isnull=True, title__icontains=q)
                .order_by("title")[:n]]  # fmt: skip
    cohorts = [{"id": c.id, "title": f"{c.program.title} · {c.name}", "subtitle": c.get_status_display(),
                "url": f"/console/cohorts/{c.id}"}
               for c in Cohort.objects.filter(Q(name__icontains=q) | Q(program__title__icontains=q))
               .select_related("program").order_by("-start_date", "id")[:n]]  # fmt: skip
    return programs, cohorts


@router.get("/search", response=ConsoleSearchOut)
def search(request, q: str = "", limit: int = 5):
    """Grouped results for the header search (at most `limit` per group, about 9 small queries)."""
    staff(request)
    q = q.strip()[:100]
    n = max(1, min(limit, 10))
    if len(q) < 2:
        return {"q": q, "groups": []}
    learners, instructors = _people(q, n)
    courses = [{"id": c.id, "title": c.title, "subtitle": c.get_status_display(), "url": f"/console/courses?course={c.id}"}
               for c in Course.objects.filter(Q(title__icontains=q) | Q(slug__icontains=q.lower()))
               .exclude(kind=Course.Kind.PROGRAM).order_by("title")[:n]]  # fmt: skip
    programs, cohorts = _programs(request, q, n)
    companies = [{"id": o.id, "title": o.name, "subtitle": f"/{o.slug}", "url": f"/console/companies?company={o.id}"}
                 for o in Organization.objects.filter(Q(name__icontains=q) | Q(slug__icontains=q.lower()))
                 .order_by("name")[:n]]  # fmt: skip
    order_q = Q(user__email__icontains=q) | Q(stripe_payment_intent_id__iexact=q)
    if UUID_PREFIX.match(q.lower()):
        order_q |= Q(id__startswith=q.lower()) if len(q) < 36 else Q(id=q.lower())
    orders = [{"id": o.id, "title": f"Order {str(o.id)[:8].upper()}", "subtitle": f"{o.user.email} · {o.get_status_display()}",
               "url": f"/console/sales?order={o.id}"}
              for o in Order.objects.filter(order_q).select_related("user").order_by("-id")[:n]]  # fmt: skip
    tickets = [{"id": t.id, "title": f"{t.reference} · {t.subject}", "subtitle": t.get_status_display(),
                "url": f"/console/communications?ticket={t.id}"}
               for t in Ticket.objects.filter(Q(reference__iexact=q) | Q(subject__icontains=q)).order_by("-last_message_at")[:n]]  # fmt: skip
    certs = [{"id": c.id, "title": c.verification_code, "subtitle": f"{c.recipient_name} · {c.course_title}",
              "url": f"/console/certificates?q={c.verification_code}"}
             for c in Certificate.objects.filter(Q(verification_code__iexact=q) | Q(recipient_name__icontains=q))
             .order_by("-issued_at")[:n]]  # fmt: skip
    groups = [("students", "Students", learners, "people.view"),
              ("instructors", "Instructors", instructors, ("people.view", "finance.view")),
              ("courses", "Courses", courses, ("courses.manage", "finance.view")),
              ("programs", "Programs", programs, ("programs.build", "cohorts.manage")),
              ("cohorts", "Cohorts", cohorts, ("programs.build", "cohorts.manage")),
              ("companies", "Companies", companies, "companies.manage"), ("orders", "Orders", orders, "finance.view"),
              ("tickets", "Support tickets", tickets, "support.manage"),
              ("certificates", "Certificates", certs, "courses.manage")]  # fmt: skip
    return {"q": q, "groups": [{"key": k, "label": label, "hits": hits} for k, label, hits, code in groups
                               if hits and any(has_perm(request, c) for c in ((code,) if isinstance(code, str) else code))]}  # fmt: skip


@router.get("/nav-counts", response=ConsoleNavCountsOut)
def nav_counts(request):
    """Badges in the console sidebar (polled once a minute)."""
    from apps.corporate import private_intakes
    from apps.corporate.models import CancellationRequest, SeatSwapRequest, TrainingRequest

    staff(request)
    can = lambda code: has_perm(request, code)  # noqa: E731 - each badge only for those who can open it
    return {
        "approvals": CourseVersion.objects.filter(status="in_review").count()
        + CertificateTemplate.objects.filter(status="pending").count()
        if can("courses.manage")
        else 0,
        "tickets_open": Ticket.objects.filter(status__in=["open", "progress"]).count()
        if can("support.manage")
        else 0,
        "reports_open": ContentReport.objects.filter(status="open").count() if can("support.manage") else 0,
        "payout_requests": PayoutRequest.objects.filter(status="pending").count()
        if can("payouts.manage")
        else 0,
        "otj_pending": _otj_pending(request),
        "seat_swaps_open": SeatSwapRequest.objects.filter(status=SeatSwapRequest.Status.PENDING_PROVIDER).count()
        if can("seats.approve_swap") else 0,
        "company_requests_open": TrainingRequest.objects.filter(
            status__in=[TrainingRequest.Status.SUBMITTED, TrainingRequest.Status.UNDER_REVIEW]
        ).count() if can("companies.manage") else 0,
        "intake_requests_open": private_intakes.open_count() if can("companies.manage") else 0,
        "company_cancellations_open": CancellationRequest.objects.filter(
            status__in=[CancellationRequest.Status.SUBMITTED, CancellationRequest.Status.UNDER_REVIEW]
        ).count() if can("companies.manage") else 0,
        "instructor_applications": InstructorProfile.objects.filter(status="pending").count()
        if can("people.view") else 0,
    }  # fmt: skip


def _otj_pending(request) -> int:
    """The same rows as Hours to approve: every learner's (cohorts.manage) or those in the
    groups this person tutors (groups.teach), never their own hours."""
    from apps.learning.models import Enrollment, OtjEntry

    if has_perm(request, "cohorts.manage"):
        scope = Q()
    elif has_perm(request, "groups.teach"):
        scope = Q(group__tutor_id=request.user.id)
    else:
        return 0
    return (
        OtjEntry.objects.filter(
            status=OtjEntry.Status.PENDING, enrollment_id__in=Enrollment.objects.filter(scope).values("id")
        )
        .exclude(user_id=request.user.id)
        .count()
    )
