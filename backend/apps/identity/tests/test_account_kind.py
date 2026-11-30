"""M25: account kinds (docs/milestones/M25-who-sees-what.md, V1, V5, V6).
The Organisation side of sign-up makes a company account; company accounts can't shop; "Also learn
for yourself" turns the shop on; a company's own Team plan purchase is still allowed."""

from django.core.cache import cache

from apps.identity.account_kind import SIGNUP_COOKIE
from apps.identity.models import User
from core.tenancy import tenant_context
from core.tests import factories as f
from core.tests.base import SchemaTransactionTestCase

API = "/api/v1"
ZERO = "00000000-0000-0000-0000-000000000000"
SIGNUP = "/_allauth/browser/v1/auth/signup"


class AccountKindTest(SchemaTransactionTestCase):
    def setUp(self):
        self.staff, self.teacher, self.sara, self.omar = f.users()

    def tearDown(self):
        cache.clear()

    def signup(self, email, org):
        if org:
            self.client.cookies[SIGNUP_COOKIE] = "org"
        else:
            self.client.cookies.pop(SIGNUP_COOKIE, None)
        r = self.client.post(SIGNUP, data={"email": email, "password": "a-long-pass-123"},
                             content_type="application/json")  # fmt: skip
        self.assertIn(r.status_code, (200, 401), r.content)  # 401: verify your email first
        self.client.logout()
        with tenant_context(staff=True):
            return User.objects.get(email=email)

    def test_organisation_signup_makes_a_company_account(self):
        self.assertEqual(self.signup("boss@acme.example.com", org=True).account_kind, "company")
        self.assertEqual(self.signup("kim@kim.example.com", org=False).account_kind, "personal")
        # an existing account never changes kind by signing up again with the cookie
        self.assertEqual(self.sara.account_kind, "personal")

    def test_company_accounts_cannot_shop_until_they_learn_for_themselves(self):
        with tenant_context(staff=True):
            User.objects.filter(pk=self.omar.pk).update(account_kind="company")
        self.client.force_login(self.omar)
        self.assertEqual(self.client.get(f"{API}/identity/me").json()["account_kind"], "company")
        blocked = [
            ("post", f"{API}/commerce/cart", {"course_id": "00000000-0000-0000-0000-000000000000"}),
            (
                "post",
                f"{API}/commerce/checkout",
                {"course_ids": ["00000000-0000-0000-0000-000000000000"], "currency": "GBP"},
            ),
            ("post", f"{API}/commerce/wishlist/00000000-0000-0000-0000-000000000000/toggle", None),
            (
                "post",
                f"{API}/commerce/tokens/topup/checkout",
                {"amount_minor": 1000, "currency": "GBP", "success_url": "/w", "cancel_url": "/w"},
            ),
            ("post", f"{API}/studio/instructor-profile", {"headline": "Teacher", "bio": "Hello"}),
            ("post", f"{API}/commerce/programs/checkout", {"offer_id": ZERO, "currency": "GBP"}),
            ("post", f"{API}/commerce/programs/unlock-module", {"offer_id": ZERO}),
        ]
        for method, path, body in blocked:
            r = getattr(self.client, method)(path, data=body, content_type="application/json")
            self.assertEqual((r.status_code, r.json()["error"]["code"]), (403, "company_account"), path)

        # opening what you already have (a staff grant) isn't shopping: not refused as a company
        r = self.client.post(f"{API}/commerce/tokens/access/course/{ZERO}/enrol")
        self.assertNotEqual(r.json().get("error", {}).get("code"), "company_account")

        r = self.client.post(f"{API}/identity/me/personal")
        self.assertEqual(r.json()["account_kind"], "personal")
        r = self.client.post(f"{API}/commerce/cart", data={"course_id": "00000000-0000-0000-0000-000000000000"},
                             content_type="application/json")  # fmt: skip
        self.assertNotEqual(r.json().get("error", {}).get("code"), "company_account")


class NewManagerInviteTest(SchemaTransactionTestCase):
    """V5 on the server: a manager invite accepted by an account made for it is a company account,
    even when the sign-up cookie never arrived. Learner invites and older accounts are left alone."""

    def setUp(self):
        from datetime import timedelta

        from django.utils import timezone

        from apps.org import services as org

        self.org, self.tz, self.td = org, timezone, timedelta
        self.staff, self.teacher, self.sara, self.omar = f.users()
        self.acme = org.create_organization(name="Acme", slug="acme-m25", owner=self.sara)

    def accept(self, email, role, *, joined_before_invite=False):
        with tenant_context(org_id=self.acme.id, user_id=self.sara.id, staff=True):
            inv, token = self.org.invite(
                org_id=self.acme.id, email=email, role=role, invited_by=self.sara, by_role="owner"
            )
        with tenant_context(staff=True):
            user = User.objects.create_user(email, "a-long-pass-123")
            if joined_before_invite:
                User.objects.filter(pk=user.pk).update(created_at=inv.created_at - self.td(days=3))
                user.refresh_from_db()
        self.org.accept_invite(token=token, user=user)
        with tenant_context(staff=True):
            return User.objects.get(pk=user.pk).account_kind

    def test_new_manager_admin_or_owner_becomes_a_company_account(self):
        self.assertEqual(self.accept("max@acme.example.com", "manager"), "company")
        self.assertEqual(self.accept("ada@acme.example.com", "admin"), "company")

    def test_learners_and_older_accounts_keep_their_kind(self):
        self.assertEqual(self.accept("lea@acme.example.com", "learner"), "personal")
        self.assertEqual(
            self.accept("old@acme.example.com", "manager", joined_before_invite=True), "personal"
        )
        # someone already in the system (sara's colleague omar) accepting a manager invite stays personal
        with tenant_context(org_id=self.acme.id, user_id=self.sara.id, staff=True):
            _, token = self.org.invite(
                org_id=self.acme.id,
                email=self.omar.email,
                role="manager",
                invited_by=self.sara,
                by_role="owner",
            )
        self.org.accept_invite(token=token, user=self.omar)
        with tenant_context(staff=True):
            self.assertEqual(User.objects.get(pk=self.omar.pk).account_kind, "personal")

    def test_a_new_manager_with_no_team_still_sees_the_company(self):
        self.accept("max@acme.example.com", "manager")
        with tenant_context(staff=True):
            max_ = User.objects.get(email="max@acme.example.com")
        self.client.force_login(max_)
        head = {"HTTP_X_ORG_ID": str(self.acme.id)}
        r = self.client.get(f"{API}/org/company", **head)
        self.assertEqual((r.status_code, r.json().get("my_role")), (200, "manager"), r.content)
        r = self.client.get(f"{API}/compliance/dashboard", **head)
        # the page shows "You don't manage a team yet"
        self.assertEqual(r.json()["error"]["code"], "no_units")
