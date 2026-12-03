"""M36: the two company actions that had an endpoint but no screen.

- Staff give a company member a seat from a package (`POST /console/corporate/allocations`), picking
  from the company's own people (`GET /console/companies/{id}/members`).
- Staff carry out a live-training postponement (`POST /console/corporate/cancellations/{id}/postpone`);
  the request list now says which booking it is about and how many places can move."""

import uuid

from django.utils import timezone

from apps.catalog.models import Category, Course, CourseVersion
from apps.commerce.models import PriceTier
from apps.corporate.models import (
    CancellationRequest,
    CohortCompany,
    CorporateOffering,
    LiveAttendee,
    LiveCohort,
    SeatAllocation,
    SeatPurchase,
)
from apps.identity.models import StaffRole, StaffRoleAssignment, User
from apps.org.models import Organization, OrgMember
from core.staff_perms import DEFAULT_ROLES
from core.tenancy import tenant_context
from core.tests import factories as f
from core.tests.base import SchemaTransactionTestCase

ROLES = {name: perms for name, _, perms in DEFAULT_ROLES}
C = "/api/v1/console"


class CompanyActionsTest(SchemaTransactionTestCase):
    def setUp(self):
        self.tag = tag = uuid.uuid4().hex[:8]
        now = timezone.now()
        self.admin = f.admin_role(
            User.objects.create_user(f"m36-admin-{tag}@learnhub.example.com", "x", is_staff=True)
        )
        with tenant_context(staff=True):
            self.org = Organization.objects.create(name=f"Acme {tag}", slug=f"m36-{tag}", status="active")
            self.boss = User.objects.create_user(
                f"m36-boss-{tag}@acme.example.com", "x", full_name="Bea Boss"
            )
            self.amy = User.objects.create_user(
                f"m36-amy-{tag}@acme.example.com", "x", full_name="Amy Learner"
            )
            self.outsider = User.objects.create_user(
                f"m36-out-{tag}@other.example.com", "x", full_name="Oscar Out"
            )
            OrgMember.objects.create(org=self.org, user=self.boss, role="admin", joined_at=now)
            OrgMember.objects.create(org=self.org, user=self.amy, role="learner", joined_at=now)
            cat = Category.objects.create(slug=f"m36-{tag}", name=f"M36 {tag}", sort_order=0)
            self.course = Course.objects.create(ownership="platform", status="published", created_by=self.admin,
                                                category=cat, slug=f"m36-c-{tag}", title="Fire safety")  # fmt: skip
            v = CourseVersion.objects.create(course=self.course, number=1, status="published")
            self.course.live_version = v
            self.course.save(update_fields=["live_version"])
            tier = PriceTier.objects.create(name=f"M36-{tag}", gbp_minor=5000, sort_order=0)
            base = {"org": self.org, "buyer": self.boss, "unit_price_minor": 5000, "currency": "GBP",
                    "status": "paid", "paid_at": now}  # fmt: skip
            recorded = CorporateOffering.objects.create(course=self.course, delivery_type="recorded", price_tier=tier,
                                                        is_active=True)  # fmt: skip
            self.package = SeatPurchase.objects.create(**base, offering=recorded, quantity=1, total_minor=5000,
                                                       gbp_total_minor=5000)  # fmt: skip
            live = CorporateOffering.objects.create(course=self.course, delivery_type="live", price_tier=tier,
                                                    is_active=True)  # fmt: skip
            live_buy = SeatPurchase.objects.create(**base, offering=live, quantity=3, total_minor=15000,
                                                   gbp_total_minor=15000)  # fmt: skip
            cohort = {"course": self.course, "delivery_mode": "online", "min_learners": 1, "max_learners": 10}
            self.now_cohort = LiveCohort.objects.create(
                **cohort, title="March", status="confirmed", current_seats=3
            )
            self.next_cohort = LiveCohort.objects.create(**cohort, title="June", status="forming")
            self.booking = CohortCompany.objects.create(org=self.org, cohort=self.now_cohort, seat_purchase=live_buy,
                                                        approved_seats=3, status="paid")  # fmt: skip
            LiveAttendee.objects.create(
                org=self.org,
                cohort_company=self.booking,
                cohort=self.now_cohort,
                user=self.amy,
                status="active",
            )
            self.request = CancellationRequest.objects.create(org=self.org, requester=self.boss, type="postponement",
                                                              reason="Two can't make March",
                                                              cohort_company=self.booking)  # fmt: skip
        self.client.force_login(self.admin)

    def get(self, path, status=200, **params):
        r = self.client.get(C + path, params)
        self.assertEqual(r.status_code, status, r.content)
        return r.json()

    def post(self, path, data, status=200):
        r = self.client.post(C + path, data=data, content_type="application/json")
        self.assertEqual(r.status_code, status, r.content)
        return r.json()

    def test_company_members_for_the_seat_picker(self):
        rows = self.get(f"/companies/{self.org.id}/members")["items"]
        self.assertEqual([r["name"] for r in rows], ["Amy Learner", "Bea Boss"])  # members only, by name
        self.assertEqual([r["email"] for r in self.get(f"/companies/{self.org.id}/members", q="amy")["items"]],
                         [self.amy.email])  # fmt: skip

    def test_give_a_seat(self):
        self.post(
            "/corporate/allocations", {"seat_purchase_id": str(self.package.id), "user_id": str(self.amy.id)}
        )
        with tenant_context(staff=True):
            self.assertTrue(SeatAllocation.objects.filter(seat_purchase=self.package, user=self.amy).exists())
        rows = self.get(f"/companies/{self.org.id}/members", seat_purchase_id=str(self.package.id))["items"]
        self.assertEqual({r["name"]: r["has_seat"] for r in rows}, {"Amy Learner": True, "Bea Boss": False})
        # the package had one seat; someone outside the company can never get one
        self.post("/corporate/allocations", {"seat_purchase_id": str(self.package.id), "user_id": str(self.boss.id)},
                  status=409)  # fmt: skip

    def test_outsider_cannot_get_a_seat(self):
        self.post("/corporate/allocations", {"seat_purchase_id": str(self.package.id), "user_id": str(self.outsider.id)},
                  status=400)  # fmt: skip

    def test_postponement_shows_its_booking_and_moves_places(self):
        row = next(c for c in self.get("/corporate/cancellations") if c["id"] == str(self.request.id))
        self.assertEqual(row["booking"]["cohort_title"], "March")
        self.assertEqual(
            (row["booking"]["approved_seats"], row["booking"]["unused_seats"]), (3, 2)
        )  # Amy is named
        self.post(f"/corporate/cancellations/{self.request.id}/postpone", {"target_cohort_id": str(self.next_cohort.id),
                  "seats": 3}, status=409)  # only the 2 unused places can move  # fmt: skip
        self.post(f"/corporate/cancellations/{self.request.id}/postpone",
                  {"target_cohort_id": str(self.next_cohort.id), "seats": 2, "admin_notes": "Moved to June"})  # fmt: skip
        with tenant_context(staff=True):
            self.booking.refresh_from_db()
            self.request.refresh_from_db()
            moved = CohortCompany.objects.get(cohort=self.next_cohort, org=self.org)
        self.assertEqual(
            (self.booking.approved_seats, moved.approved_seats, self.request.status), (1, 2, "processed")
        )

    def test_company_accounts_only(self):
        support = User.objects.create_user(f"m36-sup-{self.tag}@learnhub.example.com", "x", is_staff=True)
        with tenant_context(staff=True):
            role = StaffRole.objects.create(name=f"Support (m36 {self.tag})", permissions=ROLES["Support"])
            StaffRoleAssignment.objects.create(user=support, role=role)
        self.client.force_login(support)
        self.get(f"/companies/{self.org.id}/members", status=403)
        self.post("/corporate/allocations", {"seat_purchase_id": str(self.package.id), "user_id": str(self.amy.id)},
                  status=403)  # fmt: skip
