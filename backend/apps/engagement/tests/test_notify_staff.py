"""M36: staff alerts reach only the staff whose roles hold the code the alert is about, so the
link always opens a page they can see (superusers always hear; nobody holding it means everyone)."""

import uuid

from apps.engagement.models import Notification
from apps.engagement.notify import notify_staff
from apps.identity.models import StaffRole, StaffRoleAssignment, User
from core.staff_perms import DEFAULT_ROLES
from core.tenancy import tenant_context
from core.tests.base import SchemaTransactionTestCase

ROLES = {name: perms for name, _, perms in DEFAULT_ROLES}


class NotifyStaffTest(SchemaTransactionTestCase):
    def setUp(self):
        self.tag = uuid.uuid4().hex[:8]

    def staff(self, role: str | None, **extra) -> User:
        user = User.objects.create_user(
            f"m36-{(role or 'none').lower().replace(' ', '-')}-{self.tag}@learnhub.example.com",
            "x",
            is_staff=True,
            **extra,
        )
        if role:
            with tenant_context(staff=True):
                r, _ = StaffRole.objects.get_or_create(
                    name=f"{role} (m36 {self.tag})", defaults={"permissions": ROLES[role]}
                )
                StaffRoleAssignment.objects.create(user=user, role=r)
        return user

    def told(self, *users) -> dict:
        with tenant_context(staff=True):
            got = set(Notification.objects.filter(user__in=users).values_list("user_id", flat=True))
        return {u.email.split("-")[1]: u.id in got for u in users}

    def test_only_the_right_role_hears(self):
        support, finance, boss = (
            self.staff("Support"),
            self.staff("Finance"),
            self.staff(None, is_superuser=True),
        )
        ctx = {"reference": "T-1", "subject": "Help", "name": "Sam"}
        notify_staff("staff_ticket_new", ctx, url="/support-desk/tickets", dedupe=f"t:{self.tag}",
                     perms=("support.manage",))  # fmt: skip
        self.assertEqual(self.told(support, finance, boss), {"support": True, "finance": False, "none": True})

    def test_nobody_holding_the_code_tells_everyone(self):
        finance = self.staff("Finance")
        with tenant_context(staff=True):
            holders = User.objects.filter(
                is_staff=True, is_active=True, staff_roles__role__permissions__overlap=["inclusion.view"]
            ).exclude(pk=finance.pk)
        if holders.exists() or User.objects.filter(is_superuser=True, is_staff=True, is_active=True).exists():
            self.skipTest("another staff member already holds the code")
        notify_staff("staff_ticket_new", {"reference": "T-2", "subject": "x", "name": "y"},
                     dedupe=f"t2:{self.tag}", perms=("inclusion.view",))  # fmt: skip
        self.assertEqual(self.told(finance), {"finance": True})
