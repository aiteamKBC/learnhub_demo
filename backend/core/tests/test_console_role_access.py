"""Console areas by staff role (user decision 2026-11-28): each area needs its permission,
reading needs the view code and changes the manage code, and the menu data (/me, search,
badges) shows only what the person may open."""

from apps.identity.models import StaffRole, StaffRoleAssignment, User
from core.staff_perms import DEFAULT_ROLES
from core.tenancy import tenant_context
from core.tests import factories as f
from core.tests.base import SchemaTransactionTestCase

API = "/api/v1/console"
ROLES = {name: perms for name, _, perms in DEFAULT_ROLES}


class ConsoleRoleAccessTest(SchemaTransactionTestCase):
    def setUp(self):
        self.admin, *_ = f.users()
        f.money(self.admin)

    def person(self, role: str | None):
        user = User.objects.create_user(f"{(role or 'none').lower().replace(' ', '-')}@learnhub.example.com", "x",
                                        is_staff=True)  # fmt: skip
        if role:
            with tenant_context(staff=True):
                r, _ = StaffRole.objects.get_or_create(
                    name=f"{role} (test)", defaults={"permissions": ROLES[role]}
                )
                StaffRoleAssignment.objects.create(user=user, role=r)
        self.client.force_login(user)
        return user

    def get(self, path):
        return self.client.get(API + path).status_code

    def test_curriculum_designer_sees_courses_not_money(self):
        self.person("Curriculum designer")
        self.assertEqual(self.get("/courses"), 200)
        for path in ("/payouts/overview", "/sales/overview", "/overview", "/people/students", "/settings"):
            self.assertEqual(self.get(path), 403, path)
        me = self.client.get("/api/v1/identity/me").json()
        self.assertIn("courses.manage", me["staff_permissions"])
        self.assertNotIn("finance.view", me["staff_permissions"])
        self.assertEqual(self.client.get(f"{API}/nav-counts").json()["payout_requests"], 0)
        # a course price is money: courses.manage alone can't change it
        course = f.course(
            staff=self.admin, owner=self.admin, slug="ours", title="Our course", ownership="platform"
        )
        r = self.client.put(
            f"{API}/courses/{course.id}/price", data={"tier_id": None}, content_type="application/json"
        )
        self.assertEqual(r.status_code, 403)

    def test_support_reads_people_but_cannot_change_them(self):
        self.person("Support")
        self.assertEqual(self.get("/people/students"), 200)
        r = self.client.post(
            f"{API}/people/accounts/{self.admin.id}/suspend",
            data={"reason": "Test"},
            content_type="application/json",
        )
        self.assertEqual(r.status_code, 403)  # people.manage only
        self.assertEqual(self.get("/payouts/overview"), 403)

    def test_finance_sees_money(self):
        self.person("Finance")
        for path in ("/payouts/overview", "/sales/overview", "/overview", "/price-tiers"):
            self.assertEqual(self.get(path), 200, path)
        self.assertEqual(self.get("/courses"), 403)
        self.assertEqual(self.get("/people/students"), 200)  # the token wallets lookup

    def test_company_accounts_read_price_tiers_for_packages(self):
        self.person("Company accounts")
        for path in ("/price-tiers", "/pricing/courses", "/people/students"):  # the company pages' pickers
            self.assertEqual(self.get(path), 200, path)
        self.assertEqual(self.get("/sales/overview"), 403)

    def test_people_manage_cannot_edit_a_staff_account(self):
        user = self.person(None)
        with tenant_context(staff=True):
            r = StaffRole.objects.create(
                name="People editor (test)", permissions=["people.view", "people.manage"]
            )
            StaffRoleAssignment.objects.create(user=user, role=r)
        resp = self.client.patch(f"{API}/people/accounts/{self.admin.id}", data={"email": "mine@example.org"},
                                 content_type="application/json")  # fmt: skip
        self.assertEqual((resp.status_code, resp.json()["error"]["code"]), (403, "staff_account"))

    def test_staff_with_no_role_sees_no_area(self):
        self.person(None)
        self.assertEqual(self.get("/courses"), 403)
        self.assertEqual(self.client.get("/api/v1/identity/me").json()["staff_permissions"], [])

    def test_admin_sees_everything(self):
        self.client.force_login(self.admin)
        for path in ("/courses", "/payouts/overview", "/sales/overview", "/people/students", "/overview"):
            self.assertEqual(self.get(path), 200, path)

    def test_support_answers_tickets_but_not_announcements_or_templates(self):
        self.person("Support")
        self.assertEqual(self.get("/tickets"), 200)
        self.assertEqual(self.get("/broadcasts"), 403)  # Admin's (settings.manage)
        self.assertEqual(self.get("/templates"), 403)

    def test_instructor_money_only_for_finance(self):
        from apps.identity.models import InstructorProfile

        with tenant_context(staff=True):
            teacher = User.objects.create_user("teach@learnhub.example.com", "x", full_name="Teach")
            InstructorProfile.objects.create(user=teacher, status="approved", platform_fee_bps=2000)
        self.person("Support")
        d = self.client.get(f"{API}/people/instructors/{teacher.id}").json()
        self.assertEqual((d["keeps_pct"], d["payouts"], d["by_month"]), (0, [], []))
        self.assertEqual(self.client.get(f"{API}/people/instructors").json()["items"][0]["keeps_pct"], 0)
        self.client.force_login(self.admin)
        self.assertEqual(self.client.get(f"{API}/people/instructors/{teacher.id}").json()["keeps_pct"], 80)
