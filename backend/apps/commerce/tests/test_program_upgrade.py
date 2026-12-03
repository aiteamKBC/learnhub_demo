"""M39 (live intakes plan L3, L8, Q-L5; client questions 58 to 61): a learner who has a programme
(or a module) recorded adds a live seat at the offer's upgrade price. Paid in full, placed on the
same enrolment (progress and what they own stay), and refunding it ends only the live place.
Stripe is replaced at the gateway boundary; everything else is real."""

from datetime import timedelta
from unittest import mock

from django.utils import timezone

from apps.commerce.models import Order, OrderItem, PriceTier
from apps.commerce.tests import test_program_buying as buying
from apps.delivery.models import Cohort
from apps.delivery.tests.test_programs import ProgramBase
from apps.learning.models import Enrollment
from core.tenancy import tenant_context


class UpgradeTest(buying.BuyingSetup, ProgramBase):
    """The programme, intake, groups and offers of the M21 buying tests (not their tests)."""

    def with_upgrade_price(self):
        with tenant_context(staff=True):
            self.cheap = (
                PriceTier.objects.filter(is_active=True).exclude(pk=self.tier.pk).order_by("gbp_minor")[0]
            )
        self.as_(self.staff)
        self.ok("patch", f"/console/program-offers/{self.live}", {"upgrade_tier_id": str(self.cheap.id)})

    def recorded_whole(self, user):
        """`user` buys the whole programme recorded and pays."""
        self.as_(self.staff)
        rec = self.ok("post", f"/console/programs/{self.pid}/offers",
                      {"mode": "recorded", "tier_id": str(self.tier.id)})["id"]  # fmt: skip
        self.as_(user)
        order = self.buy(rec).json()
        self.assertEqual(self.paid(order["order_id"], event_id=f"evt_rec_{user.id}"), "processed")
        return rec

    def code(self, r):
        return r.json()["error"]["code"]

    def offer_row(self, offer_id):
        return next(
            o for o in self.ok("get", f"/console/programs/{self.pid}/offers")["items"] if o["id"] == offer_id
        )

    def live_offer(self, slug):
        return next(
            o
            for o in self.ok("get", f"/catalog/courses/{slug}?currency=GBP")["offers"]
            if o["mode"] == "live"
        )

    def test_staff_set_the_upgrade_price_on_live_offers_only(self):
        with tenant_context(staff=True):
            other = PriceTier.objects.filter(is_active=True).exclude(pk=self.tier.pk)[0]
        r = self.call("patch", f"/console/program-offers/{self.rec_m1}", {"upgrade_tier_id": str(other.id)})
        self.assertEqual(self.code(r), "bad_upgrade")
        self.with_upgrade_price()
        row = next(
            o for o in self.ok("get", f"/console/programs/{self.pid}/offers")["items"] if o["id"] == self.live
        )
        self.assertEqual(
            (row["upgrade_tier_id"], row["upgrade_gbp_minor"]), (str(self.cheap.id), self.cheap.gbp_minor)
        )
        # sending null clears it; leaving it out keeps it
        self.ok("patch", f"/console/program-offers/{self.live}", {"is_active": True})
        self.assertEqual(self.offer_row(self.live)["upgrade_tier_id"], str(self.cheap.id))
        self.ok("patch", f"/console/program-offers/{self.live}", {"upgrade_tier_id": None})
        row = next(
            o for o in self.ok("get", f"/console/programs/{self.pid}/offers")["items"] if o["id"] == self.live
        )
        self.assertIsNone(row["upgrade_tier_id"])

    def test_a_recorded_owner_adds_a_live_seat_at_the_upgrade_price(self):
        self.with_upgrade_price()
        self.recorded_whole(self.sara)
        before = self.enrolment(self.sara)
        self.as_(self.sara)
        live = self.live_offer(self.slug)
        self.assertEqual(live["upgrade_price"]["list_minor"], self.cheap.gbp_minor)
        # paid in full only (client question 60)
        r = self.buy(self.live, cohort_id=self.cohort, instalments=3)
        self.assertEqual(self.code(r), "bad_instalments")
        order = self.buy(self.live, cohort_id=self.cohort).json()
        with tenant_context(staff=True):
            o = Order.objects.get(pk=order["order_id"])
            item = OrderItem.objects.get(order=o)
        self.assertEqual((o.total_minor, item.is_upgrade), (self.cheap.gbp_minor, True))
        self.assertEqual(self.paid(order["order_id"], event_id="evt_upgrade"), "processed")
        e = self.enrolment(self.sara)
        # the same enrolment, now live; what it covers and where it came from are unchanged
        self.assertEqual((e.id, e.scope, e.source_ref), (before.id, "program", before.source_ref))
        self.assertEqual(str(e.group_id), self.g2)
        self.assertIsNone(self.live_offer(self.slug)["upgrade_price"])  # live now: nothing to add

    def test_no_upgrade_price_means_the_full_price_and_strangers_never_see_one(self):
        self.recorded_whole(self.sara)
        self.as_(self.sara)
        self.assertIsNone(self.live_offer(self.slug)["upgrade_price"])  # client question 59
        order = self.buy(self.live, cohort_id=self.cohort).json()
        with tenant_context(staff=True):
            item = OrderItem.objects.get(order_id=order["order_id"])
        self.assertEqual((item.gross_minor, item.is_upgrade), (self.tier.gbp_minor, False))
        self.with_upgrade_price()
        self.as_(self.omar)  # owns nothing
        self.assertIsNone(self.live_offer(self.slug)["upgrade_price"])
        self.client.logout()
        self.assertIsNone(self.live_offer(self.slug)["upgrade_price"])

    def test_a_module_owner_upgrades_that_module_only(self):
        self.as_(self.staff)
        live_m1 = self.ok("post", f"/console/programs/{self.pid}/offers",
                          {"mode": "live", "module_key": self.m1, "tier_id": str(self.tier.id)})["id"]  # fmt: skip
        with tenant_context(staff=True):
            cheap = PriceTier.objects.filter(is_active=True).exclude(pk=self.tier.pk).order_by("gbp_minor")[0]
        self.ok("patch", f"/console/program-offers/{live_m1}", {"upgrade_tier_id": str(cheap.id)})
        self.ok("patch", f"/console/program-offers/{self.live}", {"upgrade_tier_id": str(cheap.id)})
        self.as_(self.sara)
        order = self.buy(self.rec_m1).json()
        self.assertEqual(self.paid(order["order_id"], event_id="evt_rec_m1"), "processed")
        offers = {o["id"]: o for o in self.ok("get", f"/catalog/courses/{self.slug}?currency=GBP")["offers"]}
        self.assertIsNotNone(offers[live_m1]["upgrade_price"])  # the module they own
        self.assertIsNone(offers[self.live]["upgrade_price"])  # the whole programme: they don't own it

    def test_a_whole_programme_owner_makes_one_module_live(self):
        """Client question 62 (user, 2026-12-03): one module live, the rest stays recorded."""
        from apps.learning import live as live_svc

        self.as_(self.staff)
        live_m1 = self.ok("post", f"/console/programs/{self.pid}/offers",
                          {"mode": "live", "module_key": self.m1, "tier_id": str(self.tier.id)})["id"]  # fmt: skip
        self.with_upgrade_price()
        self.ok("patch", f"/console/program-offers/{live_m1}", {"upgrade_tier_id": str(self.cheap.id)})
        self.recorded_whole(self.sara)
        self.as_(self.sara)
        order = self.buy(live_m1, cohort_id=self.cohort).json()
        self.assertEqual(self.paid(order["order_id"], event_id="evt_m1_live"), "processed")
        e = self.enrolment(self.sara)
        self.assertEqual(
            ([str(k) for k in e.live_modules], e.scope, str(e.group_id)), ([self.m1], "program", self.g2)
        )
        with tenant_context(staff=True):  # only module 1's live components are theirs
            keys = live_svc._owned_session_keys(e)
            from apps.catalog.models import Lecture

            m2_live = set(Lecture.objects.filter(version__course_id=self.pid, kind="live_session",
                                                 section__module__module_key=self.m2)
                          .values_list("lecture_key", flat=True))  # fmt: skip
        self.assertFalse(keys & m2_live)
        detail = self.ok("get", f"/catalog/courses/{self.slug}?currency=GBP")
        self.assertEqual(detail["program_access"]["live_module_keys"], [self.m1])
        offers = {o["id"]: o for o in detail["offers"]}
        self.assertIsNone(offers[live_m1]["upgrade_price"])  # module 1 is live now
        self.assertIsNotNone(offers[self.live]["upgrade_price"])  # the whole programme can still go live
        # refunding the module upgrade ends the live place; the programme stays recorded
        with tenant_context(staff=True):
            item = OrderItem.objects.get(order_id=order["order_id"])
        with mock.patch("apps.commerce.gateway.refund", return_value="re_m1"):
            self.ok("post", f"/commerce/orders/items/{item.id}/refund", {"reason": "Changed my mind"})
        e = self.enrolment(self.sara)
        self.assertEqual((e.status, e.scope, e.group_id, e.live_modules), ("active", "program", None, None))

    def test_refunding_an_upgrade_ends_the_live_place_and_keeps_recorded(self):
        self.with_upgrade_price()
        self.recorded_whole(self.sara)
        self.as_(self.sara)
        order = self.buy(self.live, cohort_id=self.cohort).json()
        self.assertEqual(self.paid(order["order_id"], event_id="evt_upgrade"), "processed")
        with tenant_context(staff=True):
            item = OrderItem.objects.get(order_id=order["order_id"])
        with mock.patch("apps.commerce.gateway.refund", return_value="re_up"):
            self.ok("post", f"/commerce/orders/items/{item.id}/refund", {"reason": "Can't make the evenings"})
        e = self.enrolment(self.sara)
        self.assertEqual((e.status, e.scope, e.cohort_id, e.group_id), ("active", "program", None, None))
        # and they may add it again later
        self.assertIsNotNone(self.live_offer(self.slug)["upgrade_price"])

    def test_cancelling_the_intake_refunds_the_upgrade_only(self):
        from apps.corporate import live_intakes

        self.with_upgrade_price()
        self.recorded_whole(self.sara)
        self.as_(self.sara)
        order = self.buy(self.live, cohort_id=self.cohort).json()
        self.assertEqual(self.paid(order["order_id"], event_id="evt_upgrade"), "processed")
        with tenant_context(staff=True):
            item = OrderItem.objects.get(order_id=order["order_id"])
            Cohort.objects.filter(pk=self.cohort).update(
                status=Cohort.Status.CANCELLED, minimum_decision="cancelled"
            )
        with mock.patch("apps.commerce.gateway.refund_once", return_value="re_x") as refund:
            out = live_intakes.run_cancel_refunds(self.cohort, self.staff.id, "Too few learners")
        self.assertEqual([r["id"] for r in out["refunded"]], [str(item.id)])  # automatic, not "by hand"
        self.assertEqual(refund.call_args.kwargs["amount"], self.cheap.gbp_minor)
        e = self.enrolment(self.sara)
        self.assertEqual((e.status, e.cohort_id), ("active", None))

    def test_booking_rules_still_apply(self):
        self.with_upgrade_price()
        self.recorded_whole(self.sara)
        self.as_(self.sara)
        # the slot is still required once the groups are set (M38)
        r = self.buy(self.live, cohort_id=self.cohort, group_id=None)
        self.assertEqual(self.code(r), "choose_slot")
        with tenant_context(staff=True):  # Q-L5: only until booking closes
            Cohort.objects.filter(pk=self.cohort).update(
                booking_closes_on=timezone.localdate() - timedelta(days=1)
            )
        self.assertEqual(self.code(self.buy(self.live, cohort_id=self.cohort)), "booking_closed")

    def test_the_upgrade_price_must_be_lower_than_the_live_price(self):
        with tenant_context(staff=True):
            dearer = PriceTier.objects.filter(is_active=True, gbp_minor__gte=self.tier.gbp_minor).exclude(
                pk=self.tier.pk
            )[0]
        r = self.call("patch", f"/console/program-offers/{self.live}", {"upgrade_tier_id": str(dearer.id)})
        self.assertEqual(self.code(r), "bad_upgrade")

    def test_an_upgrade_paid_after_the_recorded_access_ended_gives_nothing(self):
        self.with_upgrade_price()
        self.recorded_whole(self.sara)
        self.as_(self.sara)
        order = self.buy(self.live, cohort_id=self.cohort).json()
        # the recorded purchase can't be refunded while the upgrade payment is open
        with tenant_context(staff=True):
            rec_item = OrderItem.objects.filter(user=self.sara, is_upgrade=False, order__status="paid").get()
        r = self.call("post", f"/commerce/orders/items/{rec_item.id}/refund", {"reason": "x"})
        self.assertEqual(self.code(r), "upgrade_pending")
        # the access ends another way (staff revoke it), then the upgrade payment lands
        with tenant_context(staff=True):
            Enrollment.objects.filter(user=self.sara, course_id=self.pid).update(
                status=Enrollment.Status.REVOKED
            )
        self.assertEqual(self.paid(order["order_id"], event_id="evt_upgrade"), "processed")
        e = self.enrolment(self.sara)
        self.assertEqual((e.status, e.cohort_id, e.group_id), ("revoked", None, None))  # nothing given
        self.assertEqual(self.told_staff("upgrade_paid_without_access"), 1)

    def test_a_second_live_checkout_closes_the_first(self):
        self.with_upgrade_price()
        self.recorded_whole(self.sara)
        self.as_(self.sara)
        first = self.buy(self.live, cohort_id=self.cohort).json()["order_id"]
        with mock.patch("apps.commerce.gateway.expire_checkout_session", return_value="expired") as expire:
            self.buy(self.live, cohort_id=self.cohort)
        expire.assert_called_once()
        with tenant_context(staff=True):
            self.assertEqual(Order.objects.get(pk=first).status, "expired")
        with mock.patch("apps.commerce.gateway.expire_checkout_session", return_value="paid"):
            self.assertEqual(self.code(self.buy(self.live, cohort_id=self.cohort)), "already_paid")

    def told_staff(self, code):
        from apps.engagement.models import Notification

        with tenant_context(staff=True):
            return Notification.objects.filter(user=self.staff, kind=code).count()
