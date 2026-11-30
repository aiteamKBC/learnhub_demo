"""/me tells the console which staff permissions the person holds (menus hide what they
can't open), and identity 0007 gives the built-in Admin role the seat-swap code."""

import importlib
from types import SimpleNamespace
from typing import get_args

from django.apps import apps as django_apps
from django.db import connection, transaction

from apps.identity.models import StaffRole, StaffRoleAssignment, User
from apps.identity.schemas import StaffPerm
from core.staff_perms import PERMISSIONS
from core.tenancy import tenant_context
from core.tests.base import SchemaTransactionTestCase


class MePermissionsTest(SchemaTransactionTestCase):
    def setUp(self):
        self.learner = User.objects.create_user("lia@learnhub.example.com", "x", full_name="Lia")
        self.tutor = User.objects.create_user("tom@learnhub.example.com", "x", full_name="Tom", is_staff=True)
        self.root = User.objects.create_superuser("root@learnhub.example.com", "x", full_name="Root")
        with tenant_context(staff=True):
            role = StaffRole.objects.create(name="Tutor", permissions=["groups.teach", "not.a.code"])
            StaffRoleAssignment.objects.create(user=self.tutor, role=role)

    def perms(self, user):
        self.client.force_login(user)
        r = self.client.get("/api/v1/identity/me")
        self.assertEqual(r.status_code, 200)
        return r.json()["staff_permissions"]

    def test_each_person_gets_their_own_codes(self):
        self.assertEqual(self.perms(self.learner), [])
        self.assertEqual(self.perms(self.tutor), ["groups.teach"])  # unknown codes are dropped
        self.assertEqual(self.perms(self.root), sorted(PERMISSIONS))

    def test_schema_union_matches_the_code_list(self):
        self.assertEqual(set(get_args(StaffPerm)), set(PERMISSIONS))


class AdminRoleSeatSwapMigrationTest(SchemaTransactionTestCase):
    def test_adds_the_code_to_the_built_in_admin_role_only(self):
        with tenant_context(staff=True):
            admin = StaffRole.objects.create(name="Admin", permissions=["roles.manage"], is_system=True)
            custom = StaffRole.objects.create(name="Tutor", permissions=["groups.teach"], is_system=True)
        migration = importlib.import_module("apps.identity.migrations.0007_admin_role_seat_swaps")
        for _ in range(2):  # running twice adds it once
            with transaction.atomic():
                migration.add_code(django_apps, SimpleNamespace(connection=connection))
        with tenant_context(staff=True):
            admin.refresh_from_db()
            custom.refresh_from_db()
        self.assertEqual(admin.permissions, ["roles.manage", "seats.approve_swap"])
        self.assertEqual(custom.permissions, ["groups.teach"])
