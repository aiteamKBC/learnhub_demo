"""Mockup 31: each payout request and payout says which earnings period it covers (from - to),
derived from the ledger lines it settles. No new column: a waiting request covers the
available balance it would take, a bundled one covers its payout's lines, and one whose money
went back covers nothing. Another instructor never sees the period of someone else's payout."""

from datetime import timedelta

from django.core.cache import cache
from django.utils import timezone

from apps.identity.models import InstructorProfile
from apps.payouts.models import Earning
from core.tenancy import tenant_context
from core.tests import factories as f
from core.tests.base import SchemaTransactionTestCase

API = "/api/v1"


class PayoutPeriodTest(SchemaTransactionTestCase):
    def setUp(self):
        cache.clear()  # settings are cached for 60 s
        self.addCleanup(cache.clear)
        self.staff, self.tom, self.sara, self.omar = f.users()
        f.money(self.staff)
        InstructorProfile.objects.create(user=self.tom, status="approved")
        InstructorProfile.objects.create(user=self.omar, status="approved")
        self.course = f.course(staff=self.staff, owner=self.tom, slug="py", title="Python")

    def earn(self, pence, *, days_ago):
        at = timezone.now() - timedelta(days=days_ago)
        with tenant_context(user_id=self.staff.id, staff=True):
            Earning.objects.create(user=self.tom, kind="adjustment", course=self.course, channel="marketplace",
                                   gross_gbp_minor=0, share_bps=0, amount_gbp_minor=pence, earned_at=at,
                                   available_at=at + timedelta(days=30))  # fmt: skip
        return timezone.localtime(at).date().isoformat()

    def call(self, method, path, data=None, status=200):
        r = getattr(self.client, method)(API + path, data=data, content_type="application/json")
        self.assertEqual(r.status_code, status, r.content)
        return r.json()

    def bank_and_verify(self):
        self.client.force_login(self.tom)
        self.call("put", "/payouts/methods", {"method": "bank", "bank_account_name": "Tom Teacher",
                                               "bank_sort_code_last2": "42", "bank_account_last4": "4242",
                                               "make_default": True})  # fmt: skip
        self.client.force_login(self.staff)
        self.call("post", f"/console/payout-accounts/{self.tom.id}/verify")

    def test_request_and_payout_say_which_earnings_they_cover(self):
        first = self.earn(3000, days_ago=60)
        last = self.earn(2000, days_ago=40)
        self.earn(9000, days_ago=5)  # still inside the hold: not part of the request
        self.bank_and_verify()

        self.client.force_login(self.tom)
        req = self.call("post", "/payouts/requests", {"amount_gbp_minor": 4000, "method": "bank"})
        self.assertEqual((req["earnings_from"], req["earnings_to"]), (first, last))
        me = self.call("get", "/payouts/me")
        self.assertEqual(
            (me["open_request"]["earnings_from"], me["open_request"]["earnings_to"]), (first, last)
        )

        # approved: the payout holds those lines plus a negative carry-over dated today,
        # which must not stretch the period
        self.client.force_login(self.staff)
        self.call("post", f"/console/payout-requests/{req['id']}/approve")
        self.client.force_login(self.tom)
        [row] = self.call("get", "/payouts/requests")
        self.assertEqual((row["earnings_from"], row["earnings_to"]), (first, last))
        [payout] = self.call("get", "/studio/payouts")
        self.assertEqual((payout["earnings_from"], payout["earnings_to"]), (first, last))

    def test_money_sent_back_covers_nothing(self):
        self.earn(5000, days_ago=45)
        self.bank_and_verify()
        self.client.force_login(self.tom)
        req = self.call("post", "/payouts/requests", {"amount_gbp_minor": 5000, "method": "bank"})
        self.client.force_login(self.staff)
        self.call("post", f"/console/payout-requests/{req['id']}/approve")
        self.call("post", f"/console/payout-requests/{req['id']}/fail", {"reason": "The bank returned it"})
        self.client.force_login(self.tom)
        [row] = self.call("get", "/payouts/requests")
        self.assertEqual((row["status"], row["earnings_from"], row["earnings_to"]), ("failed", None, None))

    def test_other_instructor_sees_no_periods_of_mine(self):
        self.earn(3000, days_ago=60)
        self.bank_and_verify()
        self.client.force_login(self.tom)
        self.call("post", "/payouts/requests", {"amount_gbp_minor": 3000, "method": "bank"})
        self.client.force_login(self.omar)
        self.assertEqual(self.call("get", "/payouts/requests"), [])
        self.assertEqual(self.call("get", "/studio/payouts"), [])
        me = self.call("get", "/payouts/me")
        self.assertIsNone(me["open_request"])
