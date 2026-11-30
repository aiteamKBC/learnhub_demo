"""M27: instructors' courses sold to companies.

A: only a published course can be a company package, and an instructor's course only with
   their go-ahead; the company list hides the rest.
B: a company's seats on an instructor's recorded course earn the instructor the same share as a
   marketplace sale (in full, per instalment, by quote); refunds take it back.
C: the instructor says yes (with a suggested price) on Teach on LearnHub; saying no stops new
   company sales.
"""

import uuid
from datetime import timedelta
from decimal import Decimal

from django.test import RequestFactory
from django.utils import timezone

from apps.catalog.models import Category, Course, CourseInstructor, CourseVersion
from apps.commerce.models import Currency, FxRate, PriceTier
from apps.corporate.fulfillment import fulfil_recorded_purchase
from apps.corporate.instalments import create_instalment_purchase
from apps.corporate.models import CorporateOffering, CorporateQuote, QuoteItem, SeatInstalment, SeatPurchase
from apps.corporate.quotes import fulfil_quote
from apps.corporate.selling import check_sellable
from apps.identity.models import User
from apps.org.models import Organization, OrgMember
from apps.payouts.models import Earning, RevenueShare
from apps.payouts.services import record_company_refund, record_company_sale
from core.errors import ServiceError
from core.tenancy import tenant_context
from core.tests.base import SchemaTransactionTestCase


class CompanySalesBase(SchemaTransactionTestCase):
    def setUp(self):
        tag = uuid.uuid4().hex[:8]
        self.tag = tag
        now = timezone.now()
        with tenant_context(staff=True):
            self.instructor = User.objects.create_user(
                f"m27-i-{tag}@learnhub-demo.com", "x", full_name="Ina Teach"
            )
            self.staff = User.objects.create_user(f"m27-s-{tag}@learnhub-demo.com", "x", is_staff=True)
            self.buyer = User.objects.create_user(f"m27-b-{tag}@acme-demo.com", "x")
            self.org = Organization.objects.create(
                name=f"M27 Co {tag}", slug=f"m27-co-{tag}", status="active"
            )
            OrgMember.objects.create(org=self.org, user=self.buyer, role="owner", joined_at=now)
            self.category = Category.objects.create(slug=f"m27-cat-{tag}", name=f"M27 {tag}", sort_order=0)
            self.course = self._course("instructor", company_sales=True)
            self.tier = PriceTier.objects.create(name=f"M27Tier-{tag}", gbp_minor=5000, sort_order=0)
            self.offering = CorporateOffering.objects.create(
                course=self.course, delivery_type="recorded", price_tier=self.tier, is_active=True
            )
            RevenueShare.objects.update_or_create(channel="marketplace", defaults={"instructor_bps": 7000})

    def _course(self, ownership, status="published", company_sales=False):
        n = uuid.uuid4().hex[:6]
        c = Course.objects.create(
            ownership=ownership, status=status, created_by=self.instructor, category=self.category,
            slug=f"m27-{n}", title=f"M27 Course {n}", company_sales=company_sales,
        )  # fmt: skip
        v = CourseVersion.objects.create(course=c, number=1, status="published")
        Course.objects.filter(pk=c.pk).update(live_version=v)
        CourseInstructor.objects.create(course=c, user=self.instructor, position=0, revenue_share_bps=10000)
        return c

    def _purchase(self, offering=None, plan="full", seats=3):
        with tenant_context(staff=True):
            return SeatPurchase.objects.create(
                org=self.org, offering=offering or self.offering, buyer=self.buyer, quantity=seats,
                unit_price_minor=5000, currency="GBP", total_minor=5000 * seats, gbp_total_minor=5000 * seats,
                payment_plan=plan,
            )  # fmt: skip

    def _earnings(self, sp):
        with tenant_context(staff=True):
            return list(
                Earning.objects.filter(seat_purchase=sp)
                .order_by("kind", "created_at")
                .values_list("kind", "user_id", "gross_gbp_minor", "share_bps", "amount_gbp_minor")
            )


class CompanySalesTest(CompanySalesBase):
    # ------------------------------------------------------------------ B
    def test_a_paid_company_purchase_earns_the_marketplace_share_once(self):
        sp = self._purchase()
        session = {"id": "cs_m27", "payment_intent": "pi_m27"}
        fulfil_recorded_purchase(session, {"id": str(sp.id)})
        fulfil_recorded_purchase(session, {"id": str(sp.id)})  # a retried webhook
        record_company_sale(sp.id)  # and a direct repeat
        self.assertEqual(self._earnings(sp), [("sale", self.instructor.id, 15000, 7000, 10500)])
        with tenant_context(staff=True):
            line = Earning.objects.get(seat_purchase=sp)
        self.assertIn("Company seats: 3", line.note)
        self.assertGreater(line.available_at, line.earned_at)  # held for the refund window

    def test_live_training_and_the_providers_own_courses_earn_nothing(self):
        with tenant_context(staff=True):
            live = CorporateOffering.objects.create(
                course=self.course, delivery_type="live", price_tier=self.tier, is_active=True
            )
            platform = CorporateOffering.objects.create(
                course=self._course("platform"),
                delivery_type="recorded",
                price_tier=self.tier,
                is_active=True,
            )
        for offering in (live, platform):
            sp = self._purchase(offering)
            self.assertEqual(record_company_sale(sp.id), 0)
            self.assertEqual(self._earnings(sp), [])

    def test_each_instalment_earns_its_part(self):
        sp = self._purchase(plan="instalments")
        now = timezone.now()
        with tenant_context(staff=True):
            insts = [
                SeatInstalment.objects.create(
                    org=self.org,
                    seat_purchase=sp,
                    sequence=i,
                    amount_minor=7500,
                    currency="GBP",
                    due_at=now + timedelta(days=30 * i),
                    covers_months=3,
                    status="paid",
                    paid_at=now,
                )  # fmt: skip
                for i in (1, 2)
            ]
        for inst in insts:
            record_company_sale(sp.id, inst.id)
            record_company_sale(sp.id, inst.id)  # once per instalment
        self.assertEqual([row[2:] for row in self._earnings(sp)], [(7500, 7000, 5250), (7500, 7000, 5250)])

    def test_refunds_take_the_share_back(self):
        sp = self._purchase()
        record_company_sale(sp.id)
        self.assertEqual(record_company_refund(sp.id, 5000), 1)  # a third of the money back
        self.assertEqual([r[2:] for r in self._earnings(sp) if r[0] == "refund"], [(-5000, 7000, -3500)])
        record_company_refund(sp.id, 99999)  # never more than was earned
        refunds = [r for r in self._earnings(sp) if r[0] == "refund"]
        self.assertEqual(sum(r[2] for r in refunds), -15000)

    # ------------------------------------------------------------------ A
    def test_only_published_courses_the_instructor_offered_can_be_packaged(self):
        with tenant_context(staff=True):
            hidden = self._course("platform", status="unlisted")
            not_offered = self._course("instructor", company_sales=False)
            ok_platform = self._course("platform")
        for course, code in ((hidden, "course_not_published"), (not_offered, "not_offered_by_instructor")):
            with self.assertRaises(ServiceError) as ctx:
                check_sellable(course)
            self.assertEqual(ctx.exception.code, code)
        check_sellable(ok_platform)
        check_sellable(self.course)

    def test_the_company_list_hides_packages_that_are_not_on_sale(self):
        with tenant_context(staff=True):
            hidden = self._course("platform", status="unlisted")
            CorporateOffering.objects.create(course=hidden, delivery_type="recorded", price_tier=self.tier)
        self.client.force_login(self.buyer)
        r = self.client.get("/api/v1/corporate/packages", HTTP_X_ORG_ID=str(self.org.id))
        self.assertEqual(r.status_code, 200, r.content)
        titles = {p["course_title"] for p in r.json()}
        self.assertIn(self.course.title, titles)
        self.assertNotIn(hidden.title, titles)
        with tenant_context(staff=True):
            Course.objects.filter(pk=self.course.pk).update(company_sales=False)
        r = self.client.get("/api/v1/corporate/packages", HTTP_X_ORG_ID=str(self.org.id))
        self.assertNotIn(self.course.title, {p["course_title"] for p in r.json()})

    # ------------------------------------------------------------------ C
    def test_the_instructor_opts_in_and_out_on_teach(self):
        with tenant_context(staff=True):
            Course.objects.filter(pk=self.course.pk).update(company_sales=False)
        self.client.force_login(self.instructor)
        url = f"/api/v1/studio/courses/{self.course.id}/company-sales"
        r = self.client.put(
            url, {"allowed": True, "suggested_gbp_minor": 3500}, content_type="application/json"
        )
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json(), {"allowed": True, "suggested_gbp_minor": 3500, "packaged": True})
        detail = self.client.get(f"/api/v1/studio/courses/{self.course.id}").json()
        self.assertEqual(detail["company_sales"]["suggested_gbp_minor"], 3500)
        # saying no stops new company sales; the package is switched off
        r = self.client.put(
            url, {"allowed": False, "suggested_gbp_minor": 3500}, content_type="application/json"
        )
        self.assertEqual(r.json(), {"allowed": False, "suggested_gbp_minor": None, "packaged": False})
        with tenant_context(staff=True):
            self.assertFalse(CorporateOffering.objects.get(pk=self.offering.pk).is_active)
        # someone else can't change it
        other = User.objects.create_user(f"m27-o-{self.tag}@learnhub-demo.com", "x")
        self.client.force_login(other)
        r = self.client.put(url, {"allowed": True}, content_type="application/json")
        self.assertIn(r.status_code, (403, 404))

    # ------------------------------------------------------------------ A: every way of buying
    def _staff_request(self):
        req = RequestFactory().post("/")
        req.user = req.auth = self.staff
        return req

    def _make_staff_admin(self):
        from core.tests.factories import admin_role

        admin_role(self.staff)
        self.client.force_login(self.staff)

    def test_no_quote_plan_or_live_request_for_a_course_not_on_sale(self):
        from apps.corporate.live import submit_request
        from apps.corporate.quotes import send_quote

        with tenant_context(staff=True):
            CorporateOffering.objects.create(course=self.course, delivery_type="live", price_tier=self.tier,
                                             is_active=True)  # fmt: skip
            quote = CorporateQuote.objects.create(org=self.org, buyer=self.buyer, currency="GBP", total_minor=5000,
                                                  valid_until=timezone.now() + timedelta(days=7))  # fmt: skip
            QuoteItem.objects.create(org=self.org, quote=quote, offering=self.offering, quantity=1,
                                     unit_price_minor=5000, line_total_minor=5000)  # fmt: skip
            Course.objects.filter(pk=self.course.pk).update(company_sales=False)  # the instructor said no
        # the console refuses a new quote
        self._make_staff_admin()
        body = {"org_id": str(self.org.id), "buyer_id": str(self.buyer.id), "currency": "GBP",
                "valid_until": (timezone.now() + timedelta(days=7)).isoformat(),
                "items": [{"offering_id": str(self.offering.id), "quantity": 1, "unit_price_minor": 5000}]}  # fmt: skip
        r = self.client.post("/api/v1/console/corporate/quotes", body, content_type="application/json")
        self.assertEqual(
            (r.status_code, r.json()["error"]["code"]), (400, "not_offered_by_instructor"), r.content
        )
        # a draft made earlier can't be sent; an instalment plan can't be set up
        with tenant_context(staff=True):
            with self.assertRaises(ServiceError) as ctx:
                send_quote(self._staff_request(), quote.id)
            self.assertEqual(ctx.exception.code, "not_offered_by_instructor")
            schedule = [{"amount_minor": 2500, "due_at": timezone.now() + timedelta(days=30 * i), "covers_months": 3}
                        for i in (0, 1)]  # fmt: skip
            with self.assertRaises(ServiceError) as ctx:
                create_instalment_purchase(self._staff_request(), org_id=self.org.id, offering_id=self.offering.id,
                                           buyer_id=self.buyer.id, quantity=1, unit_price_minor=5000, currency="GBP",
                                           schedule=schedule)  # fmt: skip
            self.assertEqual(ctx.exception.code, "not_offered_by_instructor")
        # a company can't ask for live training on it either
        req = self._staff_request()
        req.user, req.org_id = self.buyer, self.org.id
        with (
            tenant_context(org_id=self.org.id, user_id=self.buyer.id),
            self.assertRaises(ServiceError) as ctx,
        ):
            submit_request(req, self.course.id, seats=3)
        self.assertEqual(ctx.exception.code, "live_not_offered")

    def test_a_refund_made_in_stripe_by_hand_takes_the_share_back(self):
        from apps.corporate.cancellations import process_refund
        from apps.corporate.models import CancellationRequest

        sp = self._purchase()  # paid by invoice (a quote): no card payment to refund from here
        with tenant_context(staff=True):
            SeatPurchase.objects.filter(pk=sp.pk).update(status="paid", paid_at=timezone.now())
        record_company_sale(sp.id)
        with tenant_context(staff=True):
            cr = CancellationRequest.objects.create(org=self.org, type="recorded_refund", status="approved",
                                                    requester=self.buyer, seat_purchase=sp, reason="Wrong course")  # fmt: skip
            with self.assertRaises(ServiceError) as ctx:
                process_refund(self._staff_request(), cr.id, amount_minor=5000)
            self.assertEqual(ctx.exception.code, "refund_in_stripe")
            with self.assertRaises(ServiceError) as ctx:
                process_refund(self._staff_request(), cr.id, amount_minor=99999, manual=True)
            self.assertEqual(ctx.exception.code, "too_much")
            done = process_refund(
                self._staff_request(), cr.id, amount_minor=5000, manual=True, reference="re_123"
            )
        self.assertEqual(
            (done.status, done.stripe_refund_id, done.refund_currency), ("processed", "re_123", "GBP")
        )
        self.assertEqual([r[2:] for r in self._earnings(sp) if r[0] == "refund"], [(-5000, 7000, -3500)])

    def test_suggestions_use_the_same_queries_for_any_number_of_courses(self):
        from django.db import connection
        from django.test.utils import CaptureQueriesContext

        self._make_staff_admin()
        with tenant_context(staff=True):
            self._course("instructor", company_sales=True)

        def count():
            with CaptureQueriesContext(connection) as q:
                r = self.client.get("/api/v1/console/corporate/suggestions")
            self.assertEqual(r.status_code, 200, r.content)
            return len(r.json()), len(q)

        count()  # the first request also loads the staff member's permissions once
        rows, few = count()
        with tenant_context(staff=True):
            for _ in range(3):
                self._course("instructor", company_sales=True)
        more_rows, many = count()
        self.assertEqual(more_rows, rows + 3)
        self.assertEqual(many, few)


class NonGbpCompanySalesTest(CompanySalesBase):
    """M27: a quote or instalment plan agreed in euros is valued in pounds at today's rate, so
    the instructor's share is a share of what the company really paid (not euros read as pence)."""

    def setUp(self):
        super().setUp()
        with tenant_context(staff=True):
            Currency.objects.get_or_create(code="EUR", defaults={"name": "Euro", "exponent": 2})
            FxRate.objects.update_or_create(
                currency_id="EUR",
                rate_date=timezone.now().date(),
                defaults={"rate": Decimal("1.25"), "source": "manual"},
            )

    def test_a_euro_quote_is_valued_in_pounds(self):
        with tenant_context(staff=True):
            quote = CorporateQuote.objects.create(
                org=self.org, buyer=self.buyer, currency="EUR", total_minor=25000, status="sent",
                valid_until=timezone.now() + timedelta(days=7),
            )  # fmt: skip
            QuoteItem.objects.create(
                org=self.org, quote=quote, offering=self.offering, quantity=5, unit_price_minor=5000,
                line_total_minor=25000,
            )  # fmt: skip
            fulfil_quote({"id": "inv_eur", "metadata": {"id": str(quote.id)}})
            sp = SeatPurchase.objects.get(quote=quote)
        self.assertEqual(
            (sp.currency, sp.total_minor, sp.gbp_total_minor, sp.fx_rate),
            ("EUR", 25000, 20000, Decimal("1.25")),
        )
        self.assertEqual(self._earnings(sp), [("sale", self.instructor.id, 20000, 7000, 14000)])

    def test_a_euro_instalment_plan_is_valued_in_pounds(self):
        now = timezone.now()
        schedule = [
            {"amount_minor": 12500, "due_at": now + timedelta(days=30 * i), "covers_months": 3}
            for i in (0, 1)
        ]
        req = RequestFactory().post("/")
        req.user = req.auth = self.staff
        with tenant_context(staff=True):
            sp = create_instalment_purchase(
                req, org_id=self.org.id, offering_id=self.offering.id, buyer_id=self.buyer.id, quantity=5,
                unit_price_minor=5000, currency="eur", schedule=schedule,
            )  # fmt: skip
        self.assertEqual((sp.currency, sp.gbp_total_minor), ("EUR", 20000))
        with tenant_context(staff=True):
            first = SeatInstalment.objects.get(seat_purchase=sp, sequence=1)
            SeatInstalment.objects.filter(pk=first.pk).update(status="paid", paid_at=now)
        record_company_sale(sp.id, first.id)
        self.assertEqual(
            [r[2:] for r in self._earnings(sp)], [(10000, 7000, 7000)]
        )  # half the plan, in pounds

    def test_instalments_add_up_to_the_purchase_in_pounds(self):
        now = timezone.now()
        with tenant_context(staff=True):
            sp = SeatPurchase.objects.create(
                org=self.org, offering=self.offering, buyer=self.buyer, quantity=2, unit_price_minor=5000,
                currency="EUR", total_minor=10000, gbp_total_minor=8000, fx_rate=Decimal("1.25"),
                payment_plan="instalments",
            )  # fmt: skip
            insts = [
                SeatInstalment.objects.create(org=self.org, seat_purchase=sp, sequence=i, amount_minor=amount,
                                              currency="EUR", due_at=now, covers_months=3, status="paid", paid_at=now)
                for i, amount in ((1, 3333), (2, 3333), (3, 3334))
            ]  # fmt: skip
        for inst in insts:
            record_company_sale(sp.id, inst.id)
        # each alone would round down to 2666 + 2666 + 2667 = 7999; together they are exactly 8000
        self.assertEqual(sum(r[2] for r in self._earnings(sp)), 8000)

    def test_a_paid_quote_uses_the_rate_kept_when_it_was_made(self):
        with tenant_context(staff=True):
            quote = CorporateQuote.objects.create(
                org=self.org, buyer=self.buyer, currency="EUR", total_minor=25000, status="sent",
                valid_until=timezone.now() + timedelta(days=7), fx_rate=Decimal("1.25"),
            )  # fmt: skip
            QuoteItem.objects.create(org=self.org, quote=quote, offering=self.offering, quantity=5,
                                     unit_price_minor=5000, line_total_minor=25000)  # fmt: skip
            FxRate.objects.filter(currency_id="EUR").delete()  # no rate on the day it is paid
            fulfil_quote({"id": "inv_eur2", "metadata": {"id": str(quote.id)}})
            sp = SeatPurchase.objects.get(quote=quote)
        self.assertEqual((sp.gbp_total_minor, sp.fx_rate), (20000, Decimal("1.25")))
        self.assertEqual(self._earnings(sp), [("sale", self.instructor.id, 20000, 7000, 14000)])

    def test_a_quote_in_a_currency_without_a_rate_is_refused_when_made(self):
        from apps.corporate.fx import gbp_total

        with tenant_context(staff=True):
            Currency.objects.get_or_create(code="XAF", defaults={"name": "CFA franc", "exponent": 0})
            FxRate.objects.filter(currency_id="XAF").delete()
        with self.assertRaises(ServiceError) as ctx:
            gbp_total(1000, "XAF")
        self.assertEqual(ctx.exception.code, "no_rate")
