"""The company menu's badges: managers get their own area's counts, admins also get the
admin-only pages' counts, and a manager with no units is told so (no_units)."""

from datetime import timedelta

from django.utils import timezone

from apps.compliance.models import MemberStatus
from apps.compliance.tests.test_compliance import ComplianceBase
from apps.identity.models import User
from apps.org import services as org_services
from apps.org.models import OrgMember, OrgUnit
from core.tenancy import tenant_context
from core.tests.base import SchemaTransactionTestCase


class OrgNavCountsTest(SchemaTransactionTestCase):
    def setUp(self):
        self.hr = User.objects.create_user("hana@acme.example.com", "x", full_name="Hana")
        self.acme = org_services.create_organization(name="Acme", slug="acme", owner=self.hr)
        self.mia = User.objects.create_user("mia@acme.example.com", "x", full_name="Mia")
        with tenant_context(org_id=self.acme.id, user_id=self.hr.id):
            self.mia_member = OrgMember.objects.create(
                org=self.acme, user=self.mia, role="manager", joined_at=timezone.now()
            )
            org_services.invite(org_id=self.acme.id, email="new@acme.example.com", role="learner",
                                invited_by=self.hr, by_role="owner")  # fmt: skip

    def counts(self, user):
        self.client.force_login(user)
        return self.client.get("/api/v1/org/nav-counts", HTTP_X_ORG_ID=str(self.acme.id))

    def test_admin_gets_admin_counts(self):
        r = self.counts(self.hr)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json(), {"people_overdue": 0, "swaps_waiting": 0, "invites_pending": 1,
                                    "requests_pending": 0, "cancellations_open": 0})  # fmt: skip

    def test_manager_needs_a_unit_and_never_gets_admin_counts(self):
        r = self.counts(self.mia)
        self.assertEqual((r.status_code, r.json()["error"]["code"]), (403, "no_units"))
        with tenant_context(org_id=self.acme.id, user_id=self.hr.id):
            root = OrgUnit.objects.get(org=self.acme, parent__isnull=True)
            org_services.set_unit_managers(unit=root, members=[self.mia_member])
        r = self.counts(self.mia)
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r.json()["invites_pending"], 0)  # invitations are an admin page


class ManagerOverdueScopeTest(ComplianceBase):
    """A manager's "people overdue" badge counts only the people in the teams they manage."""

    def test_manager_counts_only_their_units(self):
        mia = User.objects.create_user("mia@acme-demo.com", "x", full_name="Mia")
        with tenant_context(**self.ACME):
            org_services.add_member_to_unit(member=self.m_sara, unit=self.north, primary=True)
            org_services.add_member_to_unit(member=self.m_omar, unit=self.south, primary=True)
            m_mia = OrgMember.objects.create(
                org=self.acme, user=mia, role="manager", joined_at=timezone.now()
            )
            org_services.set_unit_managers(unit=self.north, members=[m_mia])
        req = self.require([{}], due_days=30)
        self.refresh(timezone.now() + timedelta(days=31))
        with tenant_context(**self.ACME):
            overdue = set(
                MemberStatus.objects.filter(requirement=req, status="overdue").values_list(
                    "member_id", flat=True
                )
            )
        self.assertTrue({self.m_sara.id, self.m_omar.id} <= overdue)

        def badge(user):
            self.client.force_login(user)
            r = self.client.get("/api/v1/org/nav-counts", HTTP_X_ORG_ID=str(self.acme.id))
            self.assertEqual(r.status_code, 200, r.content)
            return r.json()["people_overdue"]

        self.assertEqual(badge(self.hr), len(overdue))  # the admin sees the whole company
        self.assertEqual(badge(mia), 1)  # Mia manages North: Sara only, not Omar in South
