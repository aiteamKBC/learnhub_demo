"""HARNESS ONLY: throw-away accounts for one M5 console E2E run (e2e database only).

Prints one JSON line: a staff member, a learner and an approved instructor, all verified,
all with the password given as the first argument (the harness test password, never the
demo staff password).

Console areas need a staff role (2026-11-28): the staff member holds the Super admin role. With
role names after the password (e.g. "Curriculum designer" Support), the line also has one
staff member per role, keyed by the role name, holding only that role."""

import json
import os
import sys
import time

os.environ.setdefault("DJANGO_SETTINGS_MODULE", "config.settings.dev")
import django

django.setup()
from allauth.account.models import EmailAddress
from apps.identity.models import InstructorProfile, StaffRole, StaffRoleAssignment, User
from core.tenancy import tenant_context

stamp = int(time.time())
password = sys.argv[1]
roles = sys.argv[2:]


def make(kind: str, name: str, *, staff: bool = False, instructor: str = "", role: str = "") -> str:
    email = f"e2e.m5.{kind}.{stamp}@learnhub.example.com"
    u = User.objects.create_user(email, password, full_name=name, is_staff=staff)
    EmailAddress.objects.create(user=u, email=email, verified=True, primary=True)
    if role:
        with tenant_context(staff=True):  # staff roles are platform data (FORCE RLS)
            StaffRoleAssignment.objects.create(user=u, role=StaffRole.objects.get(name=role))
    if instructor:
        InstructorProfile.objects.create(
            user=u, status=instructor, headline="E2E instructor"
        )
    return email


slug = lambda r: r.lower().replace(" ", "-")  # noqa: E731
print(
    json.dumps(
        {
            "staff": make("staff", "Erin Staff", staff=True, role="Super admin"),
            **{r: make(slug(r), f"{r} Staff", staff=True, role=r) for r in roles},
            "learner": make("learner", "Leo Learner"),
            "teacher": make("teacher", "Tia Teacher", instructor="approved"),
            "applicant": make("applicant", "Ari Applicant", instructor="pending"),
        }
    )
)
