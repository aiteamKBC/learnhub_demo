"""M38 (live intakes plan L1, L2, L6, L7, Q-L1, Q-L4): the weekly slot chosen at checkout (or
later, when the intake's groups aren't set yet), staff asking for slots, the slot deadline job,
a learner moving to a later intake, the company admin choosing slots for named people, and the
minimum: staff told once, then run, move everyone, or cancel with full refunds.
Stripe is replaced at the gateway boundary; everything else is real."""

from datetime import timedelta
from unittest import mock

from django.utils import timezone

from apps.commerce.models import Order, OrderItem, Refund
from apps.corporate import live_intakes
from apps.corporate.models import ProgramSeatAllocation, ProgramSeatLine
from apps.delivery.models import Cohort
from apps.delivery.tests.test_live_intakes import IntakeBase
from apps.identity.models import User
from apps.learning.models import Enrollment
from core.tenancy import tenant_context


def fake_session(**kw):
    return {"id": f"cs_test_{kw['metadata']['id']}", "url": "https://checkout.stripe.test/pay"}


class M38Base(IntakeBase):
    announce_spring = True

    def buy_live(self, user, cohort_id, group_id=None):
        """A personal live place, paid in one go. Returns the response of the checkout."""
        self.as_(user)
        body = {"offer_id": self.live, "currency": "GBP", "cohort_id": cohort_id}
        if group_id:
            body["group_id"] = group_id
        with mock.patch("apps.commerce.gateway.create_checkout_session", side_effect=fake_session):
            return self.call("post", "/commerce/programs/checkout", body)

    def pay(self, order_id):
        with tenant_context(staff=True):
            o = Order.objects.get(pk=order_id)
        return self.deliver({"id": f"evt_{order_id}", "type": "checkout.session.completed", "data": {"object": {
            "id": o.stripe_session_id, "payment_status": "paid", "payment_intent": f"pi_{str(order_id)[-12:]}",
            "amount_total": o.total_minor, "currency": "gbp", "metadata": {"kind": "order", "id": str(o.id)}}}})  # fmt: skip

    def booked(self, user, cohort_id, group_id=None):
        r = self.buy_live(user, cohort_id, group_id)
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(self.pay(r.json()["order_id"]), "processed")
        return self.personal(user)

    def personal(self, user):
        with tenant_context(staff=True):
            return Enrollment.objects.get(user=user, course_id=self.pid, org__isnull=True)

    def groupless(self, name="Autumn", **extra):
        """A later announced intake with no groups yet."""
        cid = self.new_cohort(name, **extra).json()["id"]
        self.announce(cid)
        return cid

    def mine(self, user):
        self.as_(user)
        return self.ok("get", f"/corporate/intakes/programs/{self.pid}")["place"]


class CheckoutSlotTest(M38Base):
    def test_slot_rules_at_checkout_and_payment_places_there(self):
        sara = self.sara
        self.assertEqual(self.code(self.buy_live(sara, self.cohort)), "choose_slot")
        other = self.groupless()
        with tenant_context(staff=True):
            from apps.delivery.models import Group

            Group.objects.filter(pk=self.g1).update(capacity=0)
        self.assertEqual(self.code(self.buy_live(sara, self.cohort, self.g1)), "slot_full")
        self.assertEqual(self.code(self.buy_live(sara, other, self.g2)), "no_slots_yet")
        with tenant_context(staff=True):
            Group.objects.filter(pk=self.g1).update(capacity=2)
        # G2 has more room, but the learner chose G1: payment places them there
        e = self.booked(sara, self.cohort, self.g1)
        self.assertEqual(str(e.group_id), self.g1)

    def test_an_intake_without_groups_books_and_waits_for_a_slot(self):
        autumn = self.groupless()
        e = self.booked(self.omar, autumn)
        self.assertEqual((str(e.cohort_id), e.group_id), (autumn, None))
        place = self.mine(self.omar)
        self.assertEqual((place["intake"], place["slot"], place["slots"]), ("Autumn", None, []))


class ChooseAndDeadlineTest(M38Base):
    def test_learner_changes_slot_until_the_intake_starts(self):
        self.booked(self.sara, self.cohort, self.g2)
        self.as_(self.sara)
        place = self.ok("post", f"/corporate/intakes/programs/{self.pid}/slot", {"group_id": self.g1})[
            "place"
        ]
        self.assertEqual(str(place["group_id"]), self.g1)
        r = self.call("post", f"/corporate/intakes/programs/{self.pid}/slot", {"group_id": str(self.cohort)})
        self.assertEqual(self.code(r), "bad_slot")
        with tenant_context(staff=True):
            Cohort.objects.filter(pk=self.cohort).update(start_date=timezone.localdate())
        r = self.call("post", f"/corporate/intakes/programs/{self.pid}/slot", {"group_id": self.g2})
        self.assertEqual(self.code(r), "intake_started")

    def test_staff_ask_for_slots_then_the_deadline_places_the_rest(self):
        autumn = self.groupless()
        self.booked(self.sara, autumn)
        self.booked(self.omar, autumn)
        self.as_(self.staff)
        self.assertEqual(
            self.code(self.call("post", f"/console/program-cohorts/{autumn}/ask-slots")), "no_slot_deadline"
        )
        start = self.start + timedelta(days=28)
        self.ok(
            "patch",
            f"/console/program-cohorts/{autumn}",
            {"slot_deadline": (start - timedelta(days=7)).isoformat()},
        )
        self.assertEqual(
            self.code(self.call("post", f"/console/program-cohorts/{autumn}/ask-slots")), "no_groups"
        )
        a1 = self.ok(
            "post", f"/console/program-cohorts/{autumn}/groups", {"name": "A1", "weekday": 1, "capacity": 5}
        )["id"]
        asked = self.ok("post", f"/console/program-cohorts/{autumn}/ask-slots")
        self.assertEqual((asked["learners"], asked["waiting"]), (2, 2))
        self.assertEqual(self.told(self.sara, "intake_choose_slot"), 1)
        live = self.ok("get", f"/console/program-cohorts/{autumn}/live")
        self.assertEqual(live["waiting_for_slot"], 2)

        # Sara chooses; Omar doesn't, and the deadline job places him
        self.as_(self.sara)
        self.ok("post", f"/corporate/intakes/programs/{self.pid}/slot", {"group_id": a1})
        placed = live_intakes.place_due_slots(today=start - timedelta(days=3))
        self.assertEqual(placed, 1)
        self.assertEqual(str(self.personal(self.omar).group_id), a1)
        self.assertEqual(self.told(self.omar, "intake_slot_given"), 1)
        self.assertEqual(self.told(self.sara, "intake_slot_given"), 0)
        self.assertEqual(live_intakes.place_due_slots(today=start - timedelta(days=3)), 0)  # nothing twice


class MoveTest(M38Base):
    def test_move_to_a_later_intake_until_booking_closes(self):
        autumn = self.groupless()
        self.booked(self.sara, self.cohort, self.g2)
        place = self.mine(self.sara)
        self.assertTrue(place["can_move"])
        self.assertEqual([i["id"] for i in place["later_intakes"]], [autumn])
        self.as_(self.sara)
        moved = self.ok("post", f"/corporate/intakes/programs/{self.pid}/move", {"cohort_id": autumn})[
            "place"
        ]
        self.assertEqual((moved["intake"], moved["slot"]), ("Autumn", None))
        with tenant_context(staff=True):  # the order line follows, so refunds find it on the new intake
            self.assertEqual(str(OrderItem.objects.get(user=self.sara, course_id=self.pid).cohort_id), autumn)
        r = self.call("post", f"/corporate/intakes/programs/{self.pid}/move", {"cohort_id": self.cohort})
        self.assertEqual(self.code(r), "not_later")

    def test_no_move_after_booking_closes(self):
        autumn = self.groupless()
        self.booked(self.omar, self.cohort, self.g2)
        with tenant_context(staff=True):
            Cohort.objects.filter(pk=self.cohort).update(
                booking_closes_on=timezone.localdate() - timedelta(days=1)
            )
        self.assertFalse(self.mine(self.omar)["can_move"])
        r = self.call("post", f"/corporate/intakes/programs/{self.pid}/move", {"cohort_id": autumn})
        self.assertEqual(self.code(r), "move_closed")


class CompanySlotsTest(M38Base):
    def test_the_company_admin_chooses_a_slot_for_each_person(self):
        self.active_company()
        lines = self.buy([{"offer_id": self.live, "cohort_id": self.cohort, "seats": 2}])
        line = lines[(self.live, self.cohort)]
        self.org_ok(
            "post", "/corporate/program-seats/allocate", {"line_id": line, "user_id": self.emps[3].id}
        )
        rows = self.org_ok("get", "/corporate/program-seats/slots")["items"]
        self.assertEqual(len(rows), 1)
        eid = rows[0]["enrollment_id"]
        out = self.org_ok(
            "post", "/corporate/program-seats/slots", {"enrollment_id": eid, "group_id": self.g1}
        )
        self.assertEqual(str(out["items"][0]["group_id"]), self.g1)
        # a manager sees their own people but can't choose
        self.as_(self.mia)
        view = self.org_ok("get", "/corporate/program-seats/slots")
        self.assertEqual((view["can_choose"], len(view["items"])), (False, 1))
        self.assertEqual(
            self.org_call(
                "post", "/corporate/program-seats/slots", {"enrollment_id": eid, "group_id": self.g2}
            ).status_code,
            403,
        )
        # someone else's enrolment is never found
        self.as_(self.owner)
        mine = self.booked(self.sara, self.cohort, self.g2)
        self.as_(self.owner)
        r = self.org_call(
            "post", "/corporate/program-seats/slots", {"enrollment_id": str(mine.id), "group_id": self.g1}
        )
        self.assertEqual(r.status_code, 404)


class MinimumTest(M38Base):
    def setUp(self):
        super().setUp()
        self.booked(self.sara, self.cohort, self.g2)
        self.booked(self.omar, self.cohort, self.g2)
        self.yesterday = timezone.localdate() - timedelta(days=1)
        with tenant_context(staff=True):
            Cohort.objects.filter(pk=self.cohort).update(min_learners=5, booking_closes_on=self.yesterday)

    def cancel(self, body=None, refund=None):
        """POST the cancel decision; the refunds task runs at commit (inline here), with Stripe's
        refund replaced by `refund` (a mock's side_effect when a list, else its return value)."""
        kw = {"side_effect": refund} if isinstance(refund, list) else {"return_value": refund or "re_x"}
        with (
            mock.patch("apps.commerce.gateway.refund_once", **kw) as stripe_refund,
            mock.patch(
                "apps.corporate.tasks.refund_cancelled_intake.delay",
                side_effect=lambda *a: live_intakes.run_cancel_refunds(*a),
            ),
        ):  # fmt: skip  (these tests commit for real, so on_commit runs the task)
            r = self.call("post", f"/console/program-cohorts/{self.cohort}/minimum-decision",
                          {"decision": "cancel", **(body or {})})  # fmt: skip
        return r, stripe_refund

    def booking_open(self, is_open: bool):
        with tenant_context(staff=True):
            Cohort.objects.filter(pk=self.cohort).update(
                booking_closes_on=None if is_open else self.yesterday
            )

    def test_staff_are_told_once_and_can_run_anyway(self):
        self.assertEqual(live_intakes.minimum_due(), 1)
        live_intakes.minimum_due()
        self.assertEqual(self.told(self.staff, "intake_below_minimum"), 1)
        self.as_(self.staff)
        live = self.ok("get", f"/console/program-cohorts/{self.cohort}/live")
        self.assertEqual((live["count"], live["below"], live["decision"]), (2, True, ""))
        self.assertEqual(len(live["refunds"]), 2)
        self.ok("post", f"/console/program-cohorts/{self.cohort}/minimum-decision", {"decision": "run"})
        r = self.call(
            "post", f"/console/program-cohorts/{self.cohort}/minimum-decision", {"decision": "cancel"}
        )
        self.assertEqual(self.code(r), "already_decided")
        self.assertEqual(live_intakes.minimum_due(), 0)
        # a tutor can't decide
        self.as_(self.tutor)
        self.assertEqual(self.call("get", f"/console/program-cohorts/{self.cohort}/live").status_code, 403)

    def test_move_everyone_to_a_later_intake(self):
        autumn = self.groupless()
        self.as_(self.staff)
        self.ok("patch", f"/console/program-cohorts/{autumn}", {"capacity": 1})
        r = self.call("post", f"/console/program-cohorts/{self.cohort}/minimum-decision",
                      {"decision": "move", "target_id": autumn})  # fmt: skip
        self.assertEqual(self.code(r), "target_too_small")
        self.ok("patch", f"/console/program-cohorts/{autumn}", {"capacity": 10})
        out = self.ok("post", f"/console/program-cohorts/{self.cohort}/minimum-decision",
                      {"decision": "move", "target_id": autumn})  # fmt: skip
        self.assertEqual(out["moved"], 2)
        for u in (self.sara, self.omar):
            e = self.personal(u)
            self.assertEqual((str(e.cohort_id), e.group_id, e.status), (autumn, None, "active"))
            self.assertEqual(self.told(u, "intake_moved"), 1)
        with tenant_context(staff=True):
            c = Cohort.objects.get(pk=self.cohort)
            self.assertEqual(
                (c.status, c.minimum_decision, str(c.moved_to_id)), ("cancelled", "moved", autumn)
            )

    def test_cancel_refunds_in_full_and_a_failure_can_be_retried(self):
        self.as_(self.staff)
        r, _ = self.cancel({"reason": "Too few learners"}, refund=["re_1", RuntimeError("stripe down")])
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(r.json()["refunds_started"])
        live = self.ok("get", f"/console/program-cohorts/{self.cohort}/live")
        self.assertEqual((live["decision"], len(live["refunds"])), ("cancelled", 1))
        self.assertEqual(live["refunds"][0]["why"], live_intakes.STRIPE_FAILED)
        # the retry repeats only the booking still to do; the refund is keyed to it
        r, stripe_refund = self.cancel(refund="re_2")
        self.assertEqual(stripe_refund.call_count, 1)
        self.assertTrue(stripe_refund.call_args.kwargs["key"].startswith("intake-refund-item-"))
        self.assertEqual(self.ok("get", f"/console/program-cohorts/{self.cohort}/live")["refunds"], [])
        with tenant_context(staff=True):
            self.assertEqual(Refund.objects.filter(status="succeeded").count(), 2)
            self.assertEqual(set(Order.objects.values_list("status", flat=True)), {"refunded"})
        for u in (self.sara, self.omar):
            e = self.personal(u)
            self.assertEqual((e.status, e.cohort_id, e.group_id), ("revoked", None, None))
            self.assertEqual(self.told(u, "intake_cancelled"), 1)

    def test_cancel_refunds_a_company_line_and_frees_its_seats(self):
        self.booking_open(True)  # bought while booking was open
        self.active_company()
        lines = self.buy([{"offer_id": self.live, "cohort_id": self.cohort, "seats": 2}])
        line = lines[(self.live, self.cohort)]
        self.org_ok(
            "post", "/corporate/program-seats/allocate", {"line_id": line, "user_id": self.emps[0].id}
        )
        self.booking_open(False)
        self.as_(self.staff)
        r, refund = self.cancel()
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(refund.call_count, 3)  # two personal places and the company line
        self.assertIn("pi_seats", [c.kwargs["payment_intent"] for c in refund.call_args_list])
        with tenant_context(staff=True):
            ln = ProgramSeatLine.objects.get(pk=line)
            self.assertIsNotNone(ln.refunded_at)
            self.assertFalse(ProgramSeatAllocation.objects.filter(line=ln, status="active").exists())
            self.assertEqual(self.enrolment(self.emps[0]).status, "revoked")
        self.assertEqual(self.told(self.emps[0], "intake_cancelled"), 1)
        self.assertTrue(User.objects.filter(pk=self.emps[0].pk).exists())

    def test_cancelling_needs_finance_rights(self):
        from apps.identity.models import StaffRole, StaffRoleAssignment

        with tenant_context(staff=True):
            role = StaffRole.objects.create(name="Cohorts only", permissions=["cohorts.manage"])
            lead = User.objects.create_user("lead@learnhub.example.com", "x", is_staff=True)
            StaffRoleAssignment.objects.create(user=lead, role=role)
        self.as_(lead)
        live = self.ok("get", f"/console/program-cohorts/{self.cohort}/live")
        self.assertFalse(live["can_refund"])
        r, refund = self.cancel()
        self.assertEqual(r.status_code, 403)
        refund.assert_not_called()
        self.ok("post", f"/console/program-cohorts/{self.cohort}/minimum-decision", {"decision": "run"})

    def test_a_booking_without_a_stripe_payment_is_marked_refunded_by_hand(self):
        with tenant_context(staff=True):
            item = OrderItem.objects.get(user=self.omar, course_id=self.pid)
            Order.objects.filter(pk=item.order_id).update(stripe_payment_intent_id="")
        self.as_(self.staff)
        r, refund = self.cancel()
        self.assertEqual(refund.call_count, 1)  # only the other learner's
        live = self.ok("get", f"/console/program-cohorts/{self.cohort}/live")
        self.assertEqual([str(row["id"]) for row in live["refunds"]], [str(item.id)])
        self.assertFalse(live["refunds"][0]["automatic"])
        out = self.ok("post", f"/console/program-cohorts/{self.cohort}/refunded-by-hand",
                      {"kind": "personal", "booking_id": str(item.id), "note": "Bank transfer"})  # fmt: skip
        self.assertEqual(out["to_do"], 0)
        with tenant_context(staff=True):
            self.assertEqual(Refund.objects.get(item=item).provider_ref, "by_hand")
        self.assertEqual(self.personal(self.omar).status, "revoked")
        self.assertEqual(self.told(self.omar, "intake_cancelled"), 1)
        self.assertEqual(self.ok("get", f"/console/program-cohorts/{self.cohort}/live")["refunds"], [])

    def test_a_payment_after_the_cancel_is_kept_and_staff_are_told(self):
        lee = User.objects.create_user("lee@learnhub.example.com", "x", full_name="Lee Late")
        self.booking_open(True)  # the checkout page was opened while booking was open
        pending = self.buy_live(lee, self.cohort, self.g1).json()["order_id"]
        self.booking_open(False)
        self.as_(self.staff)
        with mock.patch("apps.commerce.gateway.expire_checkout_session", return_value="expired") as expire:
            self.cancel()
        expire.assert_called_once()
        self.assertEqual(self.pay(pending), "processed")  # paid a moment before the page closed
        e = self.personal(lee)
        self.assertEqual((e.status, e.cohort_id), ("active", None))
        self.assertEqual(self.told(self.staff, "intake_paid_after_cancel"), 1)
        self.as_(self.staff)
        live = self.ok("get", f"/console/program-cohorts/{self.cohort}/live")
        self.assertEqual(len(live["refunds"]), 1)  # listed to refund


class RefundOnceTest(M38Base):
    def test_a_refund_already_made_with_the_key_is_never_made_again(self):
        from types import SimpleNamespace

        from apps.commerce import gateway

        made = SimpleNamespace(id="re_old", status="succeeded", metadata={"lms_key": "k1"})
        client = mock.MagicMock()
        client.v1.refunds.list.return_value = SimpleNamespace(data=[made])
        with mock.patch.object(gateway, "_client", return_value=client):
            self.assertEqual(gateway.refund_once(payment_intent="pi_1", amount=100, key="k1"), "re_old")
            client.v1.refunds.create.assert_not_called()
            client.v1.refunds.create.return_value = SimpleNamespace(id="re_new")
            self.assertEqual(gateway.refund_once(payment_intent="pi_1", amount=100, key="k2"), "re_new")
            self.assertEqual(
                client.v1.refunds.create.call_args.kwargs["params"]["metadata"], {"lms_key": "k2"}
            )
