"""HARNESS ONLY (e2e database): accounts and a course for the M27 E2E.

Prints one JSON line: a staff member (Super admin role), an approved instructor, and the id and title
of a published marketplace course of that instructor's (with a learner price), not yet offered
to companies. All accounts use the password given as the first argument."""

import json
import os
import sys
import time

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
import django  # noqa: E402

django.setup()
from allauth.account.models import EmailAddress  # noqa: E402

from apps.catalog import services as cat  # noqa: E402
from apps.catalog.models import Course  # noqa: E402
from apps.commerce.models import CoursePrice, PriceTier  # noqa: E402
from apps.identity.models import InstructorProfile, StaffRole, StaffRoleAssignment, User  # noqa: E402
from core.tenancy import tenant_context  # noqa: E402

stamp = int(time.time())
password = sys.argv[1]


def user(kind: str, name: str, **extra) -> User:
    email = f"e2e.m27.{kind}.{stamp}@learnhub.example.com"
    u = User.objects.create_user(email, password, full_name=name, **extra)
    EmailAddress.objects.create(user=u, email=email, verified=True, primary=True)
    return u


staff = user("staff", "Sam Staff", is_staff=True)
with tenant_context(staff=True):
    StaffRoleAssignment.objects.create(user=staff, role=StaffRole.objects.get(name="Super admin"))
teacher = user("teacher", "Ina Teach")
InstructorProfile.objects.create(user=teacher, status="approved", headline="E2E instructor")

title = f"Safe Lifting for Teams {stamp}"
with tenant_context(user_id=teacher.id):
    course = cat.create_course(title=title, slug=f"e2e-m27-{stamp}", ownership="instructor", created_by=teacher,
                               subtitle="Harness course", description="<p>Harness course.</p>")  # fmt: skip
with tenant_context(staff=True):
    version = course.versions.get()
    version.status = "published"
    version.save(update_fields=["status"])
    Course.objects.filter(pk=course.pk).update(status="published", live_version=version)
    tier = PriceTier.objects.filter(is_active=True, gbp_minor__gt=0).order_by("gbp_minor").first()
    CoursePrice.objects.update_or_create(course=course, defaults={"is_free": False, "tier": tier})

print(json.dumps({"staff": staff.email, "teacher": teacher.email, "course_id": str(course.id), "title": title}))
