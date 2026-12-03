"""M40: private intakes for businesses (live intakes plan L5, L9). A company asks; staff build
a private intake only that company sees, and quote; the company accepts and pays by card
(the seat order webhook) or by invoice (the private_intake invoice webhook); the seats then
allocate like any other. Stripe is replaced at the gateway boundary."""

from datetime import timedelta
from unittest import mock

from django.utils import timezone

from apps.commerce import programs as selling
from apps.corporate.models import IntakeRequest, ProgramSeatOrder
from apps.delivery.models import Cohort
from core.errors import ServiceError
from core.tenancy import tenant_context

from .test_program_seats import SeatBase, fake_session

BASE = "/corporate/program-seats/intake-requests"


def fake_invoice(**kw):
    return {"id": "in_private_1", "status": "draft", "hosted_invoice_url": ""}


class PrivateIntakeTest(SeatBase):
    def setUp(self):
        super().setUp()
        self.active_company()
        self.start = timezone.localdate() + timedelta(days=40)

    # ------------------------------------------------------------ helpers
    def ask(self, seats=3, **extra):
        self.as_(self.owner)
        body = {"offer_id": self.live, "seats": seats, "earliest_start": self.start.isoformat(),
                "times": "Tuesday mornings", **extra}  # fmt: skip
        return self.org_call("post", BASE, body)

    def asked(self, seats=3):
        r = self.ask(seats)
        self.assertEqual(r.status_code, 200, r.content)
        return r.json()["items"][0]["id"]

    def build(self, rid, name="Acme private"):
        self.builds = getattr(self, "builds", 0) + 1
        name = name if self.builds == 1 else f"{name} {self.builds}"  # intake names are unique per programme
        self.as_(self.staff)
        return self.ok("post", f"/console/intake-requests/{rid}/build",
                       {"name": name, "start_date": self.start.isoformat()})["id"]  # fmt: skip

    def quote(self, rid, amount=90000, per_seat=False, valid=10):
        self.as_(self.staff)
        valid_until = (timezone.localdate() + timedelta(days=valid)).isoformat()
        return self.call("post", f"/console/intake-requests/{rid}/quote",
                         {"amount_minor": amount, "per_seat": per_seat, "valid_until": valid_until})  # fmt: skip

    def quoted(self, seats=3, **kw):
        rid = self.asked(seats)
        cohort = self.build(rid)
        r = self.quote(rid, **kw)
        self.assertEqual(r.status_code, 200, r.content)
        return rid, cohort

    def accept(self, rid, pay_by="card", quoted_at=None):
        self.as_(self.owner)
        quoted_at = quoted_at or self.req(rid).quoted_at.isoformat()
        with mock.patch("apps.commerce.gateway.create_invoice", side_effect=fake_invoice), \
             mock.patch("apps.commerce.gateway.add_invoice_item", return_value="ii_1"), \
             mock.patch("apps.commerce.gateway.finalize_invoice", return_value={}), \
             mock.patch("apps.commerce.gateway.send_invoice", return_value={"hosted_invoice_url": "https://stripe.test/i"}), \
             mock.patch("apps.corporate.program_seats.billing_customer", return_value="cus_1"):  # fmt: skip
            return self.org_call("post", f"{BASE}/{rid}/accept", {"pay_by": pay_by, "quoted_at": quoted_at})

    def req(self, rid) -> IntakeRequest:
        with tenant_context(staff=True):
            return IntakeRequest.objects.get(pk=rid)

    # ------------------------------------------------------------ the request
    def test_request_and_rules(self):
        self.assertEqual(self.code(self.ask(seats=0)), "validation_error")
        r = self.ask(earliest_start=timezone.localdate().isoformat())
        self.assertEqual(self.code(r), "too_soon")
        r = self.ask(offer_id=self.rec_m1)  # recorded offers have no intake
        self.assertEqual(self.code(r), "not_for_sale")
        rid = self.asked()
        self.assertEqual(self.req(rid).status, "submitted")
        # a manager can't ask; only owners and admins
        self.as_(self.mia)
        self.assertEqual(self.org_call("get", BASE).status_code, 403)

    def test_private_intake_is_seen_by_its_company_only(self):
        rid, cohort = self.quoted()
        with tenant_context(staff=True):
            c = Cohort.objects.get(pk=cohort)
            self.assertEqual(c.private_org_id, self.org_id)
            self.assertIsNone(c.announced_at)
            program = c.program
            self.assertEqual(c.capacity, 3)
            public = [i["id"] for i in selling.intakes(program, public=True)]
            mine = [i["id"] for i in selling.intakes(program, org_id=self.org_id, announced=True)]
            other = [i["id"] for i in selling.intakes(program, org_id=None, announced=True)]
        self.assertNotIn(c.id, public)
        self.assertIn(c.id, mine)  # the lower layer sees it; selling it is the quote's job
        self.assertNotIn(c.id, other)
        # review finding 1: never offered or bookable at list price through the normal seat order
        self.as_(self.owner)
        listed = [
            i["id"]
            for p in self.org_ok("get", "/corporate/program-seats/catalogue")["programs"]
            for i in p["intakes"]
        ]
        self.assertNotIn(str(c.id), listed)
        r = self.org_call("put", "/corporate/program-seats/draft",
                          {"lines": [{"offer_id": self.live, "cohort_id": str(c.id), "seats": 3}]})  # fmt: skip
        self.assertEqual(self.code(r), "private_intake")
        # the company sees the quote and the intake's name
        self.as_(self.owner)
        row = self.org_ok("get", BASE)["items"][0]
        self.assertEqual(
            (row["status"], row["quote_minor"], row["cohort_name"]), ("quoted", 90000, "Acme private")
        )

    def test_quote_needs_the_intake_and_a_valid_date(self):
        rid = self.asked()
        self.assertEqual(self.code(self.quote(rid)), "no_intake")
        self.build(rid)
        self.assertEqual(self.code(self.quote(rid, valid=60)), "bad_valid_until")  # after the start
        r = self.quote(rid, amount=50000, per_seat=True)
        self.assertEqual(r.json()["item"]["quote_minor"], 150000)

    def test_accept_and_pay_by_card(self):
        rid, cohort = self.quoted()
        r = self.accept(rid, "card")
        self.assertEqual(r.status_code, 200, r.content)
        req = self.req(rid)
        self.assertEqual((req.status, req.pay_by), ("accepted", "card"))
        with tenant_context(staff=True):
            order = ProgramSeatOrder.objects.get(pk=req.order_id)
            line = order.lines.get()
        self.assertEqual(
            (order.status, order.total_minor, line.seats, str(line.cohort_id)), ("quote", 90000, 3, cohort)
        )
        # the company's normal draft is untouched by the quote order
        self.assertIsNone(self.org_ok("get", "/corporate/program-seats/setup")["draft"])
        with mock.patch("apps.commerce.gateway.create_checkout_session", side_effect=fake_session), \
             mock.patch("apps.corporate.program_seats.billing_customer", return_value="cus_1"):  # fmt: skip
            pay = self.org_ok("post", f"{BASE}/{rid}/pay")
        self.assertTrue(pay["checkout_url"])
        self.session_event(order.id, eid="evt_private")
        self.assertEqual(self.req(rid).status, "paid")
        with tenant_context(staff=True):
            self.assertEqual(ProgramSeatOrder.objects.get(pk=order.id).status, "paid")
        # the seats allocate into the private intake like any others
        self.as_(self.owner)
        self.org_ok(
            "post",
            "/corporate/program-seats/allocate",
            {"line_id": str(line.id), "user_id": str(self.emps[0].id)},
        )

    def test_accept_and_pay_by_invoice(self):
        rid, _ = self.quoted()
        r = self.accept(rid, "invoice")
        self.assertEqual(r.status_code, 200, r.content)
        req = self.req(rid)
        self.assertEqual((req.stripe_invoice_id, req.invoice_url), ("in_private_1", "https://stripe.test/i"))
        inv = {"id": "in_private_1", "amount_paid": 90000, "currency": "gbp", "payment_intent": "pi_inv",
               "metadata": {"kind": "private_intake", "id": str(rid), "order_id": str(req.order_id),
                            "org_id": str(self.org_id)}}  # fmt: skip
        with self.assertRaises(ServiceError):  # wrong amount: stored for staff, Stripe retries
            self.deliver(
                {
                    "id": "evt_inv_short",
                    "type": "invoice.paid",
                    "data": {"object": {**inv, "amount_paid": 100}},
                }
            )
        self.assertEqual(self.req(rid).status, "accepted")  # not credited
        self.deliver({"id": "evt_inv", "type": "invoice.paid", "data": {"object": inv}})
        self.assertEqual(self.req(rid).status, "paid")
        with tenant_context(staff=True):
            order = ProgramSeatOrder.objects.get(pk=req.order_id)
        self.assertEqual((order.status, order.payment_intent), ("paid", "pi_inv"))

    def test_a_new_quote_must_be_seen_before_accepting(self):
        rid, _ = self.quoted()
        seen = self.req(rid).quoted_at.isoformat()
        self.assertEqual(self.quote(rid, amount=120000).status_code, 200)
        self.assertEqual(self.code(self.accept(rid, quoted_at=seen)), "quote_changed")
        self.assertEqual(self.accept(rid).status_code, 200)
        with tenant_context(staff=True):
            self.assertEqual(ProgramSeatOrder.objects.get(pk=self.req(rid).order_id).total_minor, 120000)

    def test_unknown_paid_invoice_is_not_dropped(self):
        inv = {"id": "in_x", "amount_paid": 1, "currency": "gbp",
               "metadata": {"kind": "private_intake", "id": "00000000-0000-0000-0000-000000000000", "order_id": ""}}  # fmt: skip
        with self.assertRaises(ServiceError):
            self.deliver({"id": "evt_unknown", "type": "invoice.paid", "data": {"object": inv}})

    def test_declined_request_cancels_its_empty_intake(self):
        rid, cohort = self.quoted()
        self.as_(self.owner)
        self.org_ok("post", f"{BASE}/{rid}/decline")
        with tenant_context(staff=True):
            self.assertEqual(Cohort.objects.get(pk=cohort).status, "cancelled")

    def test_expired_quote_cannot_be_accepted(self):
        rid, _ = self.quoted()
        with tenant_context(staff=True):
            IntakeRequest.objects.filter(pk=rid).update(
                quote_valid_until=timezone.localdate() - timedelta(days=1)
            )
        self.assertEqual(self.code(self.accept(rid)), "quote_expired")

    def test_decline_withdraw_and_refuse(self):
        rid, _ = self.quoted()
        self.as_(self.owner)
        self.org_ok("post", f"{BASE}/{rid}/decline")
        self.assertEqual(self.req(rid).status, "declined")
        rid2 = self.asked()
        self.org_ok("post", f"{BASE}/{rid2}/withdraw")
        self.assertEqual(self.req(rid2).status, "withdrawn")
        # staff refuse an accepted, unpaid quote: the order can never be paid and the empty intake is cancelled
        rid3, cohort = self.quoted()
        self.accept(rid3, "card")
        self.as_(self.staff)
        self.assertEqual(self.code(self.call("post", f"/console/intake-requests/{rid3}/refuse", {"note": "no"})),
                         "validation_error")  # fmt: skip
        with mock.patch("apps.commerce.gateway.expire_checkout_session", return_value="expired"):
            self.ok(
                "post", f"/console/intake-requests/{rid3}/refuse", {"note": "We can't staff it before May."}
            )
        req = self.req(rid3)
        with tenant_context(staff=True):
            self.assertEqual(ProgramSeatOrder.objects.get(pk=req.order_id).status, "expired")
            self.assertEqual(Cohort.objects.get(pk=cohort).status, "cancelled")
        self.assertEqual(req.status, "refused")

    def test_other_company_cannot_touch_the_request(self):
        rid, _ = self.quoted()
        from apps.identity.models import User
        from apps.org import services as org_services

        other = User.objects.create_user("bo@other.example.com", "x", full_name="Bo")
        with tenant_context(staff=True):
            org2 = org_services.create_organization(name="Other", slug="other", owner=other)
        self.as_(other)
        r = self.org_call("post", f"{BASE}/{rid}/accept", {"pay_by": "card"}, org=org2.id)
        self.assertEqual(r.status_code, 404)
        self.assertEqual(self.org_ok("get", BASE, org=org2.id)["items"], [])

    def test_staff_list_and_count(self):
        self.asked()
        self.as_(self.staff)
        rows = self.ok("get", "/console/intake-requests?status=open")["items"]
        self.assertEqual(len(rows), 1)
        self.assertEqual(rows[0]["org_name"], "Acme")
        self.assertEqual(self.ok("get", "/console/nav-counts")["intake_requests_open"], 1)
