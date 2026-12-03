"""M30 (docs/milestones/M30-curriculum-home-and-catalogue.md): Curriculum Home and Programmes and
courses. Each attention line and figure appears only for someone whose permissions open its page
(R11); the hub lists programmes and the provider's own courses, never instructor or company ones.
"""

from datetime import timedelta

from django.utils import timezone

from apps.catalog.models import Course
from apps.delivery.models import Cohort, Group
from apps.identity.models import StaffRole, StaffRoleAssignment, User
from core.staff_perms import DEFAULT_ROLES
from core.tenancy import tenant_context
from core.tests import factories as f

from .test_programs import ProgramBase

ROLES = {name: perms for name, _, perms in DEFAULT_ROLES}
HOME = "/console/curriculum/home"
LIST = "/console/curriculum/catalogue"


class CurriculumHomeTest(ProgramBase):
    def staff_with(self, role: str) -> User:
        user = User.objects.create_user(
            f"{role.lower().replace(' ', '.')}@learnhub.example.com", "x", is_staff=True
        )
        with tenant_context(staff=True):
            r, _ = StaffRole.objects.get_or_create(
                name=f"{role} (m30)", defaults={"permissions": ROLES[role]}
            )
            StaffRoleAssignment.objects.create(user=user, role=r)
        return user

    def programme_with_cohort(self):
        """A published programme, a cohort starting in a week with one group and no tutor, and
        no live sessions planned."""
        pid, v, _ = self.build_program((1,))
        self.publish(pid, v)
        with tenant_context(staff=True):
            cohort = Cohort.objects.create(
                program_id=pid, name="January", start_date=timezone.localdate() + timedelta(days=7)
            )
            Group.objects.create(cohort=cohort, name="Group A")
        return pid, cohort

    def kinds(self, user) -> set[str]:
        self.as_(user)
        r = self.call("get", HOME)
        self.assertEqual(r.status_code, 200, r.content)
        return {a["kind"] for a in r.json()["attention"]}

    def test_each_role_sees_only_the_lines_it_can_act_on(self):
        pid, cohort = self.programme_with_cohort()
        # an unpublished change: a new draft next to the live version
        self.as_(self.staff)
        self.ok("post", f"/studio/courses/{pid}/draft")

        manager = self.kinds(self.staff_with("Cohort manager"))
        self.assertIn("no_tutor", manager)
        self.assertIn("no_timetable", manager)
        self.assertNotIn("unpublished", manager)

        designer = self.kinds(self.staff_with("Curriculum designer"))
        self.assertNotIn("no_tutor", designer)
        self.assertNotIn("no_timetable", designer)
        self.assertIn("unpublished", designer)

        # giving the group a tutor clears its line
        with tenant_context(staff=True):
            Group.objects.filter(cohort=cohort).update(tutor=self.tutor)
        self.assertNotIn("no_tutor", self.kinds(self.staff_with("Super admin")))

    def test_figures_are_null_for_what_the_person_cannot_open(self):
        self.as_(self.staff_with("Cohort manager"))
        d = self.ok("get", HOME)
        self.assertIsNone(d["figures"]["courses"])
        self.assertIsNotNone(d["figures"]["programmes"])
        self.assertFalse(d["links"]["new_programme"])
        self.assertTrue(d["links"]["hours"])

    def test_the_hub_link_only_for_people_who_can_open_it(self):
        """Company accounts enter Curriculum (live training) but can't open Programmes and courses."""
        self.as_(self.staff_with("Company accounts"))
        d = self.ok("get", HOME)
        self.assertFalse(d["links"]["catalogue"])
        self.assertTrue(d["links"]["live_training"])
        self.assertEqual(self.call("get", LIST).status_code, 403)

    def test_people_outside_curriculum_are_refused(self):
        self.as_(self.staff_with("Finance"))
        self.assertEqual(self.call("get", HOME).status_code, 403)
        self.assertEqual(self.call("get", LIST).status_code, 403)
        self.as_(self.sara)  # a learner
        self.assertIn(self.call("get", HOME).status_code, (401, 403))

    def test_ksb_gaps(self):
        pid, _ = self.programme_with_cohort()
        self.as_(self.staff)
        std = self.ok("post", "/console/ksb-standards", {"code": "ST9999", "title": "Our own set"})["id"]
        for text in ("Knows the rules", "Can plan a project"):
            self.ok("post", f"/console/ksb-standards/{std}/items", {"kind": "knowledge", "text": text})
        self.ok("put", f"/console/programs/{pid}/settings", {"ksb_standard_id": std})
        line = next(a for a in self.ok("get", HOME)["attention"] if a["kind"] == "ksb_gaps")
        self.assertEqual(line["count"], 2)
        self.assertEqual(line["url"], f"/curriculum/programs/{pid}?tab=ksbs")

    # ---------------------------------------------------------------- the hub
    def test_hub_lists_programmes_and_our_courses_only(self):
        pid, _ = self.programme_with_cohort()
        ours = f.course(
            staff=self.staff, owner=self.staff, slug="ours", title="Our short course", ownership="platform"
        )
        theirs = f.course(staff=self.staff, owner=self.teacher, slug="theirs", title="Instructor course")
        self.as_(self.staff)
        d = self.ok("get", LIST)
        ids = {r["id"] for r in d["items"]}
        self.assertIn(str(pid), ids)
        self.assertIn(str(ours.id), ids)
        self.assertNotIn(str(theirs.id), ids)
        row = next(r for r in d["items"] if r["id"] == str(pid))
        self.assertEqual((row["kind"], row["url"]), ("program", f"/curriculum/programs/{pid}"))
        self.assertEqual(
            {r["id"] for r in self.ok("get", LIST + "?kind=course")["items"]} & {str(pid)}, set()
        )

    def test_hub_follows_permissions(self):
        pid, _ = self.programme_with_cohort()
        f.course(
            staff=self.staff, owner=self.staff, slug="ours2", title="Our course two", ownership="platform"
        )
        self.as_(self.staff_with("Cohort manager"))
        d = self.ok("get", LIST)
        self.assertIsNone(d["counts"]["courses"])
        self.assertTrue(all(r["kind"] == "program" for r in d["items"]))
        self.assertFalse(d["can_create_course"])
        self.assertFalse(d["can_create_programme"])

    def test_hub_pages_by_keyset(self):
        for i in range(3):
            f.course(
                staff=self.staff, owner=self.staff, slug=f"page-{i}", title=f"Page {i}", ownership="platform"
            )
        self.as_(self.staff)
        first = self.ok("get", LIST + "?limit=2")
        self.assertEqual(len(first["items"]), 2)
        second = self.ok("get", f"{LIST}?limit=2&cursor={first['next_cursor']}")
        self.assertFalse({r["id"] for r in first["items"]} & {r["id"] for r in second["items"]})
        with tenant_context(staff=True):
            self.assertEqual(Course.objects.filter(ownership="platform", slug__startswith="page-").count(), 3)
