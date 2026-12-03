"""M35 (docs/milestones/M35-finance-support.md): the Finance overview and Company billing, Monthly
plans, the Support home and knowledge base (with the public /help pages), and Admin › Integrations.

Money rules checked here: a company package paid in full counts at its GBP value when paid; one
paid by instalments counts each instalment when paid, never the whole purchase; programme seat
orders count when paid. Every page follows the staff permissions (R11)."""

import uuid
from datetime import timedelta

from django.utils import timezone

from apps.catalog.models import Category, Course, CourseVersion
from apps.commerce.models import PriceTier
from apps.corporate.models import (
    CancellationRequest,
    CorporateOffering,
    ProgramSeatOrder,
    SeatInstalment,
    SeatPurchase,
)
from apps.engagement.models import HelpArticle, Ticket
from apps.identity.models import StaffRole, StaffRoleAssignment, User
from apps.org.models import Organization
from core.staff_perms import DEFAULT_ROLES
from core.tenancy import tenant_context
from core.tests import factories as f
from core.tests.base import SchemaTransactionTestCase

ROLES = {name: perms for name, _, perms in DEFAULT_ROLES}
C = "/api/v1/console"


class M35Base(SchemaTransactionTestCase):
    def setUp(self):
        self.tag = uuid.uuid4().hex[:8]
        self.admin = f.admin_role(
            User.objects.create_user(f"m35-admin-{self.tag}@learnhub.example.com", "x", is_staff=True)
        )
        self.client.force_login(self.admin)

    def staff_with(self, role: str) -> User:
        user = User.objects.create_user(
            f"m35-{role.lower().replace(' ', '-')}-{self.tag}@learnhub.example.com", "x", is_staff=True
        )
        with tenant_context(staff=True):
            r, _ = StaffRole.objects.get_or_create(
                name=f"{role} (m35 {self.tag})", defaults={"permissions": ROLES[role]}
            )
            StaffRoleAssignment.objects.create(user=user, role=r)
        return user

    def get(self, path, status=200):
        r = self.client.get(C + path)
        self.assertEqual(r.status_code, status, r.content)
        return r.json()

    def send(self, method, path, data=None, status=200):
        r = getattr(self.client, method)(C + path, data=data, content_type="application/json")
        self.assertEqual(r.status_code, status, r.content)
        return r.json()


class FinanceTest(M35Base):
    def setUp(self):
        super().setUp()
        now = timezone.now()
        with tenant_context(staff=True):
            self.org = Organization.objects.create(
                name=f"Acme {self.tag}", slug=f"acme-{self.tag}", status="active"
            )
            cat = Category.objects.create(slug=f"m35-{self.tag}", name=f"M35 {self.tag}", sort_order=0)
            course = Course.objects.create(ownership="platform", status="published", created_by=self.admin, category=cat,
                                           slug=f"m35-c-{self.tag}", title="Fire safety")  # fmt: skip
            v = CourseVersion.objects.create(course=course, number=1, status="published")
            course.live_version = v
            course.save(update_fields=["live_version"])
            tier = PriceTier.objects.create(name=f"M35-{self.tag}", gbp_minor=5000, sort_order=0)
            offering = CorporateOffering.objects.create(
                course=course, delivery_type="recorded", price_tier=tier, is_active=True
            )
            base = {
                "org": self.org,
                "offering": offering,
                "buyer": self.admin,
                "currency": "GBP",
                "unit_price_minor": 5000,
            }
            # paid in full: counts 15000 once
            self.full = SeatPurchase.objects.create(**base, quantity=3, total_minor=15000, gbp_total_minor=15000,
                                                    status="paid", paid_at=now - timedelta(days=2))  # fmt: skip
            # by instalments: the purchase (20000) never counts, only the paid instalment (5000)
            self.plan = SeatPurchase.objects.create(**base, quantity=4, total_minor=20000, gbp_total_minor=20000,
                                                    status="paid", paid_at=now - timedelta(days=2),
                                                    payment_plan="instalments")  # fmt: skip
            inst = {
                "org": self.org,
                "seat_purchase": self.plan,
                "amount_minor": 5000,
                "currency": "GBP",
                "covers_months": 3,
            }
            SeatInstalment.objects.create(
                **inst,
                sequence=1,
                due_at=now - timedelta(days=3),
                status="paid",
                paid_at=now - timedelta(days=2),
            )
            SeatInstalment.objects.create(
                **inst, sequence=2, due_at=now - timedelta(days=1), status="sent"
            )  # overdue
            SeatInstalment.objects.create(
                **inst, sequence=3, due_at=now + timedelta(days=30), status="failed"
            )
            SeatInstalment.objects.create(
                **inst, sequence=4, due_at=now + timedelta(days=60), status="pending"
            )  # upcoming
            # a programme seat order (paid) and one still waiting
            ProgramSeatOrder.objects.create(
                org=self.org,
                buyer=self.admin,
                status="paid",
                currency="GBP",
                total_minor=30000,
                paid_at=now - timedelta(days=1),
            )
            # refund requests: one approved (to make), one to decide, one postponement (never a refund)
            req = {
                "org": self.org,
                "requester": self.admin,
                "seat_purchase": self.full,
                "reason": "Course moved",
            }
            CancellationRequest.objects.create(**req, type="recorded_refund", status="approved")
            CancellationRequest.objects.create(**req, type="cohort_cancel", status="submitted")
            CancellationRequest.objects.create(**req, type="postponement", status="submitted")

    def test_overview_counts_each_stream_once(self):
        d = self.get("/finance/overview?range=7d")
        streams = {s["key"]: s["value"]["value"] for s in d["streams"]}
        self.assertEqual(streams["packages"], 15000 + 5000)
        self.assertEqual(streams["programmes"], 30000)
        self.assertGreaterEqual(d["revenue"]["value"], 50000)
        w = d["waiting"]
        self.assertEqual((w["company_instalments_failed"], w["company_instalments_overdue"]), (1, 1))
        self.assertEqual(w["company_outstanding_gbp_minor"], 15000)  # sent + failed + pending
        self.assertEqual((w["company_refunds_to_process"], w["company_refunds_to_review"]), (1, 1))
        keys = {a["key"] for a in d["attention"]}
        self.assertTrue({"company_failed", "company_overdue", "refunds", "cases"} <= keys)
        self.assertEqual(sum(p["value"] for p in d["series"]), d["revenue"]["value"])

    def test_ended_package_owes_nothing(self):
        """Unpaid instalments of a refunded package stay pending (nothing voids them); they must
        not count as owed, overdue or failed."""
        with tenant_context(staff=True):
            SeatPurchase.objects.filter(pk=self.plan.pk).update(status="refunded")
        w = self.get("/finance/overview?range=7d")["waiting"]
        self.assertEqual(
            (
                w["company_instalments_failed"],
                w["company_instalments_overdue"],
                w["company_outstanding_gbp_minor"],
            ),
            (0, 0, 0),
        )
        self.assertEqual(self.get("/finance/company-instalments?state=overdue")["items"], [])
        self.assertEqual(
            [i["sequence"] for i in self.get("/finance/company-instalments")["items"]], [1]
        )  # only the paid one

    def test_company_billing_lists(self):
        s = self.get("/finance/company-billing")
        self.assertEqual((s["instalments_unpaid"], s["refunds_to_process"]), (3, 1))
        orders = self.get("/finance/company-orders?limit=2")
        self.assertEqual(len(orders["items"]), 2)
        self.assertEqual(orders["items"][0]["kind"], "programme")  # newest first, both tables merged
        rest = self.get(f"/finance/company-orders?limit=2&cursor={orders['next_cursor']}")
        ids = [o["id"] for o in orders["items"] + rest["items"]]
        self.assertEqual(len(ids), len(set(ids)))  # no repeats across pages
        self.assertEqual(len(self.get("/finance/company-orders?kind=package")["items"]), 2)
        states = {i["sequence"]: i["state"] for i in self.get("/finance/company-instalments")["items"]}
        self.assertEqual(states, {1: "paid", 2: "overdue", 3: "failed", 4: "pending"})
        self.assertEqual(
            [i["sequence"] for i in self.get("/finance/company-instalments?state=overdue")["items"]], [2]
        )
        self.assertEqual(
            [i["sequence"] for i in self.get("/finance/company-instalments?state=upcoming")["items"]], [4]
        )
        refunds = self.get("/finance/company-refunds")["items"]
        self.assertEqual(len(refunds), 2)  # the postponement is not a refund
        self.assertEqual(len(self.get("/finance/company-refunds?state=to_refund")["items"]), 1)
        self.get("/finance/company-orders?cursor=bad", status=400)

    def test_permissions(self):
        users = {}
        for role, ok in (("Finance", True), ("Company accounts", True), ("Support", False)):
            users[role] = self.staff_with(role)
            self.client.force_login(users[role])
            self.get("/finance/company-billing", status=200 if ok else 403)
            self.get("/finance/company-orders", status=200 if ok else 403)
        self.client.force_login(users["Finance"])
        d = self.get("/finance/overview")
        self.get("/finance/monthly-plans")
        # Finance alone can't open Refunds and departures (companies.manage): the row points to
        # Company billing's refunds instead
        cases = next(a for a in d["attention"] if a["key"] == "cases")
        self.assertEqual(cases["url"], "/finance/company-billing?tab=refunds&state=to_review")
        self.client.force_login(User.objects.get(email__startswith="m35-company-accounts"))
        self.get("/finance/overview", status=403)  # revenue is finance.view only
        self.get("/finance/monthly-plans", status=403)


class SupportTest(M35Base):
    def article(self, **over) -> dict:
        body = {"title": "Reset your password", "category": "account", "summary": "When you forget it.",
                "body": "<p>Choose <b>Forgot password</b>.</p><script>alert(1)</script>", **over}  # fmt: skip
        return self.send("post", "/help/articles", body)

    def test_articles_are_public_once_published(self):
        a = self.article()
        with tenant_context(staff=True):
            row = HelpArticle.objects.get(pk=a["id"])
        self.assertNotIn("<script", row.body)  # cleaned
        self.assertEqual((row.status, a["slug"]), ("draft", "reset-your-password"))
        self.client.logout()
        self.assertEqual(
            self.client.get(f"/api/v1/engagement/help/articles/{a['slug']}").status_code, 404
        )  # a draft
        self.client.force_login(self.admin)
        self.send("post", f"/help/articles/{a['id']}/status", {"status": "published"})
        # renaming after publishing keeps the address
        self.send(
            "put",
            f"/help/articles/{a['id']}",
            {"title": "Change your password", "category": "account", "body": "<p>Steps</p>"},
        )
        self.client.logout()
        r = self.client.get(f"/api/v1/engagement/help/articles/{a['slug']}")
        self.assertEqual((r.status_code, r.json()["title"]), (200, "Change your password"))
        found = self.client.get("/api/v1/engagement/help/articles", {"q": "change password"}).json()["items"]
        self.assertEqual([x["slug"] for x in found], [a["slug"]])
        self.assertEqual(
            self.client.get("/api/v1/engagement/help/articles", {"q": "nothing like it"}).json()["items"], []
        )
        cats = self.client.get("/api/v1/engagement/help/categories").json()
        self.assertEqual([(c["key"], c["count"]) for c in cats], [("account", 1)])
        self.assertEqual(self.client.get("/api/v1/engagement/help/articles?cursor=x").status_code, 400)

    def test_suggestions_and_pages(self):
        a = self.article()
        b = self.article(title="Pay by card", category="payment", body="<p>Card payments.</p>")
        for x in (a, b):
            self.send("post", f"/help/articles/{x['id']}/status", {"status": "published"})
        self.client.logout()
        sug = "/api/v1/engagement/help/suggestions"
        # a normal subject: filler words ("I", "can't", "my") don't block the match
        got = self.client.get(sug, {"q": "I can't reset my password"}).json()["items"]
        self.assertEqual([x["slug"] for x in got], [a["slug"]])
        self.assertEqual(self.client.get(sug, {"q": "a my the"}).json()["items"], [])
        # either word may match; the title hit comes first
        got = self.client.get(sug, {"q": "password card"}).json()["items"]
        self.assertEqual({x["slug"] for x in got}, {a["slug"], b["slug"]})
        # pages by title with an id-only cursor
        url = "/api/v1/engagement/help/articles"
        first = self.client.get(url, {"limit": 1}).json()
        rest = self.client.get(url, {"limit": 1, "cursor": first["next_cursor"]}).json()
        self.assertEqual(
            [x["title"] for x in first["items"] + rest["items"]], ["Pay by card", "Reset your password"]
        )
        self.assertIsNone(rest["next_cursor"])

    def test_rules_and_archive(self):
        self.send(
            "post", "/help/articles", {"title": "", "category": "account", "body": "<p>x</p>"}, status=400
        )
        self.send(
            "post", "/help/articles", {"title": "T", "category": "nope", "body": "<p>x</p>"}, status=400
        )
        self.send(
            "post", "/help/articles", {"title": "T", "category": "account", "body": "<p> </p>"}, status=400
        )
        a, b = self.article(), self.article()
        self.assertNotEqual(a["slug"], b["slug"])  # a second article with the same title gets its own address
        self.send("post", f"/help/articles/{a['id']}/status", {"status": "archived"})
        listed = [x["id"] for x in self.get("/help/articles")["items"]]
        self.assertNotIn(a["id"], listed)
        self.assertIn(a["id"], [x["id"] for x in self.get("/help/articles?status=archived")["items"]])

    def test_overview_and_permissions(self):
        with tenant_context(staff=True):
            Ticket.objects.create(user=self.admin, reference=f"LH-{self.tag[:6]}", subject="Help", category="account",
                                  priority="urgent", last_message_at=timezone.now())  # fmt: skip
        self.article()
        o = self.get("/support/overview")
        self.assertEqual((o["tickets"]["new"], o["tickets"]["urgent"], o["tickets"]["unassigned"]), (1, 1, 1))
        self.assertEqual(o["articles"]["drafts"], 1)
        self.assertIsNotNone(o["announcements_live"])  # Super admin holds settings.manage
        self.client.force_login(self.staff_with("Support"))
        self.assertIsNone(self.get("/support/overview")["announcements_live"])
        self.get("/help/articles")
        self.client.force_login(self.staff_with("Finance"))
        self.get("/support/overview", status=403)
        self.send(
            "post", "/help/articles", {"title": "T", "category": "account", "body": "<p>x</p>"}, status=403
        )


class IntegrationsTest(M35Base):
    def setUp(self):
        super().setUp()
        import httpx
        from django.core.cache import cache

        from apps.platform.console import healthchecks

        cache.clear()  # the checks are cached for a minute
        healthchecks.transport = httpx.MockTransport(
            lambda request: httpx.Response(200, json={"access_token": "t"})
        )
        self.addCleanup(setattr, healthchecks, "transport", None)

    def test_status_without_secrets(self):
        from django.conf import settings

        r = self.client.get(f"{C}/admin/integrations")
        self.assertEqual(r.status_code, 200)
        d = r.json()
        self.assertEqual(
            {t["key"] for t in d["tiles"]}, {"teams", "email", "payments", "video", "storage", "hr"}
        )
        for secret in (settings.STRIPE_SECRET_KEY, settings.GRAPH_CLIENT_SECRET):
            if secret:
                self.assertNotIn(secret, r.content.decode())
        self.get("/health")  # the Admin home's health grid

    def test_permissions(self):
        self.client.force_login(self.staff_with("Support"))
        self.get("/admin/integrations", status=403)
        self.get("/health", status=403)
        self.client.force_login(self.staff_with("Finance"))
        self.get("/admin/integrations", status=403)
        self.get("/health")  # finance staff kept it from the old dashboard
