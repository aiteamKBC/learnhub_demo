"""M36: more list filters behind console links, and the price on a learner's subscription.

- Sales: the order list (and its CSV) follows the overview's date range (`range=`).
- Subscriptions: a plan's "All plan changes" and "All subscription payments" open lists
  filtered to that plan (`plan=`).
- The learner's subscription says what they pay each period (plan price x seats).
- People home: "subscription payment failed" companies and suspended learners match the lists
  their links open (`/companies?billing=…`, `/people/students?status=suspended`)."""

import uuid
from datetime import timedelta
from decimal import Decimal

from django.utils import timezone

from apps.commerce import selectors
from apps.commerce.models import Invoice, Order, Plan, PlanPrice, Subscription, SubscriptionEvent
from apps.identity.models import User
from apps.org.models import Organization
from core.tenancy import tenant_context
from core.tests import factories as f
from core.tests.base import SchemaTransactionTestCase

C = "/api/v1/console"


class MoreFiltersBase(SchemaTransactionTestCase):
    def setUp(self):
        self.tag = uuid.uuid4().hex[:8]
        self.admin = f.admin_role(
            User.objects.create_user(f"m36m-admin-{self.tag}@learnhub.example.com", "x", is_staff=True)
        )
        self.learner = User.objects.create_user(
            f"m36m-learner-{self.tag}@learnhub.example.com", "x", full_name="Lena Learner"
        )
        self.client.force_login(self.admin)

    def get(self, path, status=200):
        r = self.client.get(C + path)
        self.assertEqual(r.status_code, status, r.content)
        return r.json()

    def plan(self, code: str, amount: int, *, audience="personal", kind="standard") -> Plan:
        with tenant_context(staff=True):
            p = Plan.objects.create(code=f"{code}-{self.tag}", name=f"{code} {self.tag}", audience=audience,
                                    kind=kind, interval="month")  # fmt: skip
            PlanPrice.objects.create(
                plan=p, currency_id="GBP", amount_minor=amount, stripe_price_id=f"price_{code}"
            )
        return p

    def sub(
        self, plan: Plan, *, user=None, org=None, status="active", seats=1, currency="GBP"
    ) -> Subscription:
        with tenant_context(staff=True):
            return Subscription.objects.create(
                user=user or self.learner, org=org, plan=plan, status=status, seats=seats, currency_id=currency,
                current_period_end=timezone.now() + timedelta(days=30),
            )  # fmt: skip


class OrderRangeTests(MoreFiltersBase):
    def order(self, days_ago: int) -> Order:
        with tenant_context(staff=True):
            o = Order.objects.create(
                user=self.learner, currency_id="GBP", status="paid", subtotal_minor=1000, total_minor=1000,
                fx_rate=Decimal("1"), gbp_total_minor=1000, paid_at=timezone.now(),
            )  # fmt: skip
            Order.objects.filter(pk=o.pk).update(created_at=timezone.now() - timedelta(days=days_ago))
        return o

    def test_orders_follow_the_overview_range(self):
        recent, old = self.order(2), self.order(40)
        base = f"/orders?user={self.learner.id}"
        self.assertEqual(self.get(base)["total"], 2)  # no range: every order
        listed = self.get(f"{base}&range=30d")
        self.assertEqual([o["id"] for o in listed["items"]], [str(recent.id)])
        self.assertEqual(listed["total"], 1)
        self.assertEqual(self.get(f"{base}&range=90d")["total"], 2)
        day = (timezone.localdate() - timedelta(days=40)).isoformat()
        custom = self.get(f"{base}&range=custom&start={day}&end={day}")
        self.assertEqual([o["id"] for o in custom["items"]], [str(old.id)])
        # the export takes the same range
        r = self.client.get(f"{C}/orders/export.csv?q={self.learner.email}&range=30d")
        self.assertEqual(r.status_code, 200)
        body = r.content.decode()
        self.assertEqual(body.count("ORD-"), 1)
        self.assertIn(str(recent.id).replace("-", "")[-8:].upper(), body)

    def test_a_bad_range_is_refused(self):
        r = self.client.get(f"{C}/orders?range=custom&start=2026-02-01&end=2026-01-01")
        self.assertEqual(r.status_code, 400, r.content)
        self.assertEqual(r.json()["code"], "bad_range")


class PlanFilterTests(MoreFiltersBase):
    def event(self, sub, kind, frm="", to="") -> None:
        with tenant_context(staff=True):
            SubscriptionEvent.objects.create(subscription=sub, user=sub.user, org=sub.org, kind=kind,
                                             from_value=frm, to_value=to, at=timezone.now())  # fmt: skip

    def invoice(self, sub, ref: str) -> Invoice:
        with tenant_context(staff=True):
            return Invoice.objects.create(
                user=sub.user, subscription=sub, stripe_invoice_id=f"in_{ref}_{self.tag}", number=f"{ref}-{self.tag}",
                currency_id="GBP", amount_minor=999, status="paid", issued_at=timezone.now(),
            )  # fmt: skip

    def test_plan_changes_and_payments_filter_by_plan(self):
        a, b = self.plan("basic", 999), self.plan("pro", 1999)
        other = User.objects.create_user(f"m36m-other-{self.tag}@learnhub.example.com", "x")
        on_a, on_b = self.sub(a), self.sub(b, user=other)  # on_b moved from basic to pro
        self.event(on_a, "created", to=a.code)
        self.event(on_a, "renewed")
        self.event(on_b, "created", to=a.code)
        self.event(on_b, "upgraded", frm=a.code, to=b.code)
        self.event(on_b, "seats_changed", frm="1", to="2")

        def kinds(plan):
            items = self.get(f"/subscription-events?plan={plan.id}&limit=100")["items"]
            return sorted((e["email"], e["kind"]) for e in items)

        la, lo = self.learner.email, other.email
        self.assertEqual(
            kinds(a), sorted([(la, "created"), (la, "renewed"), (lo, "created"), (lo, "upgraded")])
        )
        self.assertEqual(kinds(b), sorted([(lo, "upgraded"), (lo, "seats_changed")]))
        self.assertEqual(len(self.get("/subscription-events?limit=100")["items"]), 5)
        self.get(f"/subscription-events?plan={uuid.uuid4()}", status=404)

        pay_a, pay_b = self.invoice(on_a, "A"), self.invoice(on_b, "B")
        only_a = self.get(f"/invoices?kind=subscription&plan={a.id}")["items"]
        self.assertEqual([i["id"] for i in only_a], [str(pay_a.id)])
        only_b = self.get(f"/invoices?kind=subscription&plan={b.id}")["items"]
        self.assertEqual([i["id"] for i in only_b], [str(pay_b.id)])


class SubscriptionPriceTests(MoreFiltersBase):
    def test_learner_sees_the_price_they_pay(self):
        plan = self.plan("personal", 1999)
        s = self.sub(plan)
        self.client.force_login(self.learner)
        r = self.client.get("/api/v1/commerce/subscriptions", HTTP_X_ORG_ID="")
        self.assertEqual(r.status_code, 200, r.content)
        row = next(x for x in r.json() if x["id"] == str(s.id))
        self.assertEqual((row["amount_minor"], row["unit_amount_minor"]), (1999, 1999))
        self.assertEqual((row["currency"], row["exponent"], row["interval"]), ("GBP", 2, "month"))

    def test_unlimited_plan_shows_its_price(self):
        plan = self.plan("unlimited", 1299, kind="unlimited_b2c")
        self.sub(plan)
        self.client.force_login(self.learner)
        r = self.client.get("/api/v1/commerce/tokens/subscriptions/me", HTTP_X_ORG_ID="")
        self.assertEqual(r.status_code, 200, r.content)
        body = r.json()
        self.assertEqual((body["amount_minor"], body["currency"], body["exponent"]), (1299, "GBP", 2))

    def test_team_price_is_per_seat_and_missing_prices_stay_empty(self):
        team = self.plan("team", 500, audience="team")
        with tenant_context(staff=True):
            org = Organization.objects.create(
                name=f"Seats {self.tag}", slug=f"m36m-{self.tag}", status="active"
            )
        seats = self.sub(team, org=org, seats=5)
        no_price = self.sub(self.plan("solo", 999), currency="USD")  # the plan is priced in GBP only
        with tenant_context(staff=True):
            out = selectors.subscription_prices(Subscription.objects.filter(pk__in=[seats.pk, no_price.pk]))
        self.assertEqual((out[seats.id]["unit_amount_minor"], out[seats.id]["amount_minor"]), (500, 2500))
        self.assertIsNone(out[no_price.id]["amount_minor"])

    def test_price_changed_after_the_start_is_not_shown(self):
        # Stripe keeps billing the old price, so the new plan price would be wrong for this person
        plan = self.plan("changed", 1000)
        s = self.sub(plan)
        with tenant_context(staff=True):
            Subscription.objects.filter(pk=s.pk).update(created_at=timezone.now() - timedelta(days=10))
            PlanPrice.objects.filter(plan=plan).update(amount_minor=1500, updated_at=timezone.now())
            out = selectors.subscription_prices(Subscription.objects.filter(pk=s.pk))
        self.assertIsNone(out[s.id]["amount_minor"])


class PeopleHomeCountTests(MoreFiltersBase):
    def test_company_payment_lines_match_the_lists(self):
        with tenant_context(staff=True):
            waiting = Organization.objects.create(name=f"Wait {self.tag}", slug=f"m36w-{self.tag}",
                                                  status="trial", onboarding_state="awaiting_payment")  # fmt: skip
            failing = Organization.objects.create(
                name=f"Fail {self.tag}", slug=f"m36p-{self.tag}", status="active"
            )
            fine = Organization.objects.create(
                name=f"Fine {self.tag}", slug=f"m36k-{self.tag}", status="active"
            )
        team = self.plan("team", 500, audience="team")
        self.sub(team, org=failing, status="past_due", seats=3)
        self.sub(team, org=fine, status="active", seats=3)
        companies = self.get("/people/overview")["companies"]
        failed = self.get("/companies?billing=payment_failed")
        self.assertEqual([c["id"] for c in failed], [str(failing.id)])
        self.assertEqual(companies["payment_failed"], len(failed))
        unpaid = self.get("/companies?billing=awaiting_payment")
        self.assertEqual([c["id"] for c in unpaid], [str(waiting.id)])
        self.assertEqual(companies["awaiting_payment"], len(unpaid))
        self.get("/companies?billing=nonsense", status=422)

    def test_suspended_learners_match_the_list(self):
        User.objects.create_user(f"m36m-off-{self.tag}@learnhub.example.com", "x", is_active=False)
        listed = self.get("/people/students?status=suspended&limit=100")["items"]
        self.assertTrue(listed)
        self.assertEqual(self.get("/people/overview")["learners"]["suspended"], len(listed))
