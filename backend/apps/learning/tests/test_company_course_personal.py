"""NEEDS-USER #4, option A (2026-11-29): a learner's assigned company course shows on My
learning and works in the player from the "Personal" workspace, without choosing the
company under "Learning as" first. Through real sessions, middleware and RLS
(catalog 0015_member_read, engagement 0013_member_qa)."""

from django.utils import timezone

from apps.catalog.models import Course
from apps.learning import services as learning
from apps.org import services as org_services
from apps.org.models import OrgMember
from core.tenancy import tenant_context
from core.tests import factories as f
from core.tests.test_api_learner import ApiBase


class CompanyCourseFromPersonalTest(ApiBase):
    def setUp(self):
        super().setUp()
        hr = self.omar
        self.acme = org_services.create_organization(name="Acme", slug="acme", owner=hr)
        self.induction = f.course(staff=self.staff, owner=hr, slug="acme-induction", title="Acme Induction",
                                  ownership="organization", org_id=self.acme.id)  # fmt: skip
        self.secret = f.course(staff=self.staff, owner=hr, slug="acme-secret", title="Acme Secret",
                               ownership="organization", org_id=self.acme.id)  # fmt: skip
        with tenant_context(org_id=self.acme.id, user_id=hr.id):
            self.member = OrgMember.objects.create(org=self.acme, user=self.sara, joined_at=timezone.now())
            self.enrol = learning.enrol(user=self.sara, course=self.induction, source="organization",
                                        org_id=self.acme.id)  # fmt: skip

    def mine(self):
        return {c["slug"]: c for c in self.get("/learning/my/courses").json()["items"]}

    def test_assigned_course_works_from_personal(self):
        self.login(self.sara)  # no X-Org-Id header: the "Personal" workspace
        mine = self.mine()
        self.assertEqual((mine["acme-induction"]["title"], mine["acme-induction"]["org_name"]),
                         ("Acme Induction", "Acme"))  # fmt: skip

        player = self.get(f"/learning/enrollments/{self.enrol.id}")
        self.assertEqual(player.status_code, 200, player.content)
        lectures = player.json()["sections"][0]["lectures"]
        self.assertEqual(len(lectures), 4)
        article = lectures[1]["key"]
        self.assertEqual(
            self.get(f"/learning/enrollments/{self.enrol.id}/lectures/{article}").status_code, 200
        )
        done = self.post(f"/learning/enrollments/{self.enrol.id}/lectures/{article}/complete")
        self.assertEqual((done.status_code, done.json()["progress_pct"]), (200, 25.0))

        # the course's Q&A works from Personal too: ask, then read it back
        q = self.post(
            f"/engagement/courses/{self.induction.id}/questions", {"title": "Where?", "body": "Room?"}
        )
        self.assertEqual(q.status_code, 200, q.content)
        self.assertEqual(self.get(f"/engagement/questions/{q.json()['id']}").status_code, 200)

    def test_nothing_else_of_the_company_shows(self):
        self.login(self.sara)
        # a company course she isn't enrolled on stays hidden outside the company
        self.assertNotIn("acme-secret", self.mine())
        self.assertEqual(self.get("/catalog/courses/acme-secret").status_code, 404)
        slugs = {c["slug"] for c in self.get("/catalog/courses?q=acme").json()["items"]}
        self.assertFalse(slugs & {"acme-induction", "acme-secret"}, "never in the public catalogue")
        with tenant_context(user_id=self.sara.id):
            visible = set(Course.objects.filter(owner_org_id=self.acme.id).values_list("slug", flat=True))
        self.assertEqual(visible, {"acme-induction"})

        # someone outside the company reads none of it
        with tenant_context(user_id=self.teacher.id):
            self.assertFalse(Course.objects.filter(owner_org_id=self.acme.id).exists())

    def test_a_leaver_loses_the_course(self):
        with tenant_context(org_id=self.acme.id, user_id=self.omar.id):
            OrgMember.objects.filter(pk=self.member.pk).update(removed_at=timezone.now())
        self.login(self.sara)
        self.assertNotIn("acme-induction", self.mine())
        self.assertEqual(self.get(f"/learning/enrollments/{self.enrol.id}").status_code, 404)
