"""M36: the "Needs attention" lines on the People and Support homes open exactly the list they
count. Tickets nobody is assigned to (`unassigned`) and staff with no role (`no_role`)."""

import uuid

from django.utils import timezone

from apps.engagement.models import Ticket
from apps.identity.models import User
from core.tenancy import tenant_context
from core.tests import factories as f
from core.tests.base import SchemaTransactionTestCase

C = "/api/v1/console"


class ListFilterTests(SchemaTransactionTestCase):
    def setUp(self):
        self.tag = uuid.uuid4().hex[:8]
        self.admin = f.admin_role(
            User.objects.create_user(f"m36f-admin-{self.tag}@learnhub.example.com", "x", is_staff=True)
        )
        self.client.force_login(self.admin)

    def get(self, path):
        r = self.client.get(C + path)
        self.assertEqual(r.status_code, 200, r.content)
        return r.json()

    def ticket(self, ref: str, status: str, assigned_to=None):
        with tenant_context(staff=True):
            return Ticket.objects.create(
                user=self.admin, reference=f"LH-{ref}{self.tag[:4]}", subject=ref, category="account",
                status=status, assigned_to=assigned_to, last_message_at=timezone.now(),
            )  # fmt: skip

    def test_unassigned_tickets_match_the_home_count(self):
        self.ticket("A", "open")
        self.ticket("B", "waiting")  # waiting on the customer still needs an owner
        self.ticket("C", "progress", assigned_to=self.admin)
        self.ticket("D", "resolved")  # resolved tickets never need picking up
        listed = self.get("/tickets?status=active&unassigned=true")
        self.assertEqual(sorted(t["subject"] for t in listed["items"]), ["A", "B"])
        self.assertEqual(listed["total"], 2)
        self.assertEqual(self.get("/support/overview")["tickets"]["unassigned"], 2)
        # `mine` wins over `unassigned`: the two can't both hold
        self.assertEqual(
            [t["subject"] for t in self.get("/tickets?status=active&mine=true&unassigned=true")["items"]],
            ["C"],
        )

    def test_staff_with_no_role_match_the_home_count(self):
        bare = User.objects.create_user(f"m36f-bare-{self.tag}@learnhub.example.com", "x", is_staff=True)
        User.objects.create_user(
            f"m36f-gone-{self.tag}@learnhub.example.com", "x", is_staff=True, is_active=False
        )
        User.objects.create_user(
            f"m36f-root-{self.tag}@learnhub.example.com", "x", is_staff=True, is_superuser=True
        )
        listed = self.get("/people/staff?no_role=true&limit=100")
        ids = {m["id"] for m in listed["items"]}
        self.assertIn(str(bare.id), ids)
        self.assertNotIn(str(self.admin.id), ids)  # holds a role
        self.assertTrue(all(not m["roles"] and not m["is_superuser"] for m in listed["items"]))
        count = self.get("/people/overview")["roles"]["unassigned_staff"]
        self.assertEqual(count, len(ids))
