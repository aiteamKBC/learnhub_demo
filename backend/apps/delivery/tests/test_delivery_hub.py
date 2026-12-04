"""M31 (docs/milestones/M31-curriculum-delivery-hub.md): the Delivery hub. Figures and cards
follow the page each opens (R11); the groups board flags groups needing a tutor or full; the
calendar spans cohorts; placement puts unplaced learners in a group and moves people between
groups under the usual capacity rules."""

from datetime import timedelta

from django.utils import timezone

from apps.catalog.models import Course, Section
from apps.delivery.models import Workshop
from apps.identity.models import StaffRole, StaffRoleAssignment, User
from apps.learning.models import Enrollment
from apps.learning.services import enrol
from core.staff_perms import DEFAULT_ROLES
from core.tenancy import tenant_context

from .test_programs import ProgramBase

ROLES = {name: perms for name, _, perms in DEFAULT_ROLES}
D = "/console/delivery"


class DeliveryHubTest(ProgramBase):
    def setUp(self):
        super().setUp()
        pid, v, _ = self.build_program((2, 1))
        with tenant_context(staff=True):
            first = Section.objects.filter(version_id=v).order_by("position").first()
        self.ok(
            "post", f"/studio/sections/{first.id}/lectures", {"kind": "live_session", "title": "Live class"}
        )
        self.publish(pid, v)
        self.pid = pid
        today = timezone.localdate()
        self.monday = today + timedelta(days=7 - today.weekday())
        self.cohort = self.ok("post", f"/console/programs/{pid}/cohorts",
                              {"name": "Spring", "start_date": self.monday.isoformat()})["id"]  # fmt: skip
        self.g1 = self.ok("post", f"/console/program-cohorts/{self.cohort}/groups",
                          {"name": "G1", "tutor_id": str(self.tutor.id), "weekday": 2, "capacity": 2,
                           "starts_at": "18:00", "ends_at": "19:30"})["id"]  # fmt: skip
        self.g2 = self.ok("post", f"/console/program-cohorts/{self.cohort}/groups", {"name": "G2"})["id"]
        self.ok("post", f"/console/program-groups/{self.g1}/members",
                {"emails": ["sara@learnhub.example.com", "omar@learnhub.example.com"]})  # fmt: skip
        self.ok("post", f"/console/program-groups/{self.g1}/sessions/plan")
        # a learner on the programme with no group yet
        self.lina = User.objects.create_user("lina@learnhub.example.com", "x", full_name="Lina Learner")
        with tenant_context(staff=True):
            self.lina_e = enrol(
                user=self.lina, course=Course.objects.get(pk=pid), source=Enrollment.Source.ADMIN_GRANT
            ).id
            self.sara_e = Enrollment.objects.get(user=self.sara, course_id=pid).id

    def staff_with(self, role: str) -> User:
        user = User.objects.create_user(
            f"{role.lower().replace(' ', '.')}@learnhub.example.com", "x", is_staff=True
        )
        with tenant_context(staff=True):
            r, _ = StaffRole.objects.get_or_create(
                name=f"{role} (m31)", defaults={"permissions": ROLES[role]}
            )
            StaffRoleAssignment.objects.create(user=user, role=r)
        return user

    def groups(self, **params) -> dict:
        qs = "&".join(f"{k}={v}" for k, v in params.items())
        return {g["name"]: g for g in self.ok("get", f"{D}/groups?{qs}")["items"]}

    # ------------------------------------------------------------ tests
    def test_overview_cards_follow_permissions(self):
        self.as_(self.staff_with("Cohort manager"))
        o = self.ok("get", f"{D}/overview")
        self.assertEqual(o["cohorts"]["planned"], 1)
        self.assertEqual(o["groups"], {"active": 2, "no_tutor": 1, "full": 1})
        self.assertEqual(o["unplaced"], 1)
        self.assertIsNotNone(o["workshops_next_30_days"])
        self.assertIsNotNone(o["seat_swaps_waiting"])  # the default Cohort manager decides seat swaps
        self.assertIsNone(o["live_training_waiting"])  # no companies.manage
        self.assertIsNotNone(o["teams_connected"])

        self.as_(self.staff_with("Curriculum designer"))
        o = self.ok("get", f"{D}/overview")
        self.assertIsNotNone(o["cohorts"])
        self.assertIsNone(o["unplaced"])  # learners' names: cohort managers only
        self.assertIsNone(o["hours_waiting"])
        self.assertIsNone(o["teams_connected"])  # the card opens Workshops (cohorts.manage)
        self.assertIsNone(o["seat_swaps_waiting"])

        self.as_(self.staff_with("Finance"))
        self.assertEqual(self.call("get", f"{D}/overview").status_code, 403)
        self.assertEqual(self.call("get", f"{D}/groups").status_code, 403)

    def test_groups_board_flags_filters_and_assigning_a_tutor(self):
        self.as_(self.staff_with("Cohort manager"))
        board = self.groups()
        self.assertTrue(board["G1"]["full"])
        self.assertEqual(board["G1"]["learners"], 2)
        self.assertEqual(board["G1"]["tutor_name"], "Tia Tutor")
        self.assertTrue(board["G2"]["needs_tutor"])
        self.assertEqual(set(self.groups(flag="needs_tutor")), {"G2"})
        self.assertEqual(set(self.groups(flag="full")), {"G1"})
        self.assertEqual(set(self.groups(tutor_id=self.tutor.id)), {"G1"})
        self.ok("patch", f"/console/program-groups/{self.g2}", {"tutor_id": str(self.tutor.id)})
        self.assertEqual(self.groups(flag="needs_tutor"), {})

        # keyset pages: one group per page, nothing lost or repeated
        r = self.ok("get", f"{D}/groups?limit=1")
        r2 = self.ok("get", f"{D}/groups?limit=1&cursor={r['next_cursor']}")
        self.assertEqual({r["items"][0]["name"], r2["items"][0]["name"]}, {"G1", "G2"})
        self.assertIsNone(r2["next_cursor"])

        from core import cursor as keyset

        bad = keyset.encode("2027-01-01", "not-a-uuid", "x")
        self.assertEqual(self.call("get", f"{D}/groups?cursor={bad}").status_code, 400)

        designer = self.staff_with("Curriculum designer")
        self.as_(designer)
        self.assertFalse(self.ok("get", f"{D}/groups")["can_manage"])
        self.assertEqual(
            self.call("patch", f"/console/program-groups/{self.g2}", {"tutor_id": None}).status_code, 403
        )

    def test_cohorts_list(self):
        self.as_(self.staff)
        self.ok("post", f"/console/programs/{self.pid}/cohorts",
                {"name": "Autumn", "start_date": (self.monday + timedelta(days=90)).isoformat()})  # fmt: skip
        r = self.ok("get", f"{D}/cohorts?limit=1")
        self.assertEqual(r["items"][0]["name"], "Autumn")  # newest start first
        self.assertTrue(r["programmes"])
        r2 = self.ok("get", f"{D}/cohorts?limit=1&cursor={r['next_cursor']}")
        spring = r2["items"][0]
        self.assertEqual(spring["name"], "Spring")
        self.assertEqual((spring["groups"], spring["groups_without_tutor"], spring["learners"]), (2, 1, 2))
        self.assertTrue(spring["sessions_planned"])
        self.assertEqual(spring["url"], f"/curriculum/cohorts/{self.cohort}")
        self.assertEqual(self.ok("get", f"{D}/cohorts?status=running")["items"], [])
        self.assertEqual(len(self.ok("get", f"{D}/cohorts?q=autumn")["items"]), 1)

    def test_calendar_spans_cohorts_with_workshops_and_a_range_limit(self):
        self.as_(self.staff)
        start = timezone.localdate()
        with tenant_context(staff=True):
            Workshop.objects.create(program_id=self.pid, title="Portfolio clinic", duration_min=60,
                                    starts_at=timezone.now() + timedelta(days=3))  # fmt: skip
        cal = self.ok("get", f"{D}/calendar?start={start}&end={start + timedelta(days=41)}")
        kinds = {e["kind"] for e in cal["events"]}
        self.assertEqual(kinds, {"session", "workshop"})
        session = next(e for e in cal["events"] if e["kind"] == "session")
        self.assertEqual((session["group_name"], session["tutor_name"]), ("G1", "Tia Tutor"))
        # a tutor filter leaves workshops out (they have no tutor)
        only = self.ok(
            "get", f"{D}/calendar?start={start}&end={start + timedelta(days=41)}&tutor_id={self.tutor.id}"
        )
        self.assertEqual({e["kind"] for e in only["events"]}, {"session"})
        self.assertEqual(
            self.call("get", f"{D}/calendar?start={start}&end={start + timedelta(days=42)}").status_code, 400
        )
        # a programme-wide workshop belongs to each of its cohorts
        one = self.ok(
            "get", f"{D}/calendar?start={start}&end={start + timedelta(days=41)}&cohort_id={self.cohort}"
        )
        self.assertIn("workshop", {e["kind"] for e in one["events"]})
        # a curriculum designer can read the calendar but not open Workshops
        self.as_(self.staff_with("Curriculum designer"))
        cal = self.ok("get", f"{D}/calendar?start={start}&end={start + timedelta(days=41)}")
        self.assertIsNone(next(e for e in cal["events"] if e["kind"] == "workshop")["url"])
        self.assertEqual(
            self.call("get", f"{D}/calendar?start={start}&end={start - timedelta(days=1)}").status_code, 400
        )

    def test_placement_places_moves_and_respects_capacity(self):
        manager = self.staff_with("Cohort manager")
        self.as_(manager)
        unplaced = self.ok("get", f"{D}/placement")
        self.assertEqual(unplaced["total"], 1)
        self.assertEqual(unplaced["items"][0]["email"], "lina@learnhub.example.com")

        # G1 is full: placing Lina there is refused and nothing changes
        r = self.call("post", f"{D}/placement", {"group_id": self.g1, "enrollment_ids": [str(self.lina_e)]})
        self.assertEqual(r.status_code, 400, r.content)
        self.assertEqual(r.json()["error"]["code"], "group_full")

        self.assertEqual(self.ok("post", f"{D}/placement", {"group_id": self.g2, "enrollment_ids": [str(self.lina_e)]}),
                         {"placed": 1})  # fmt: skip
        self.assertEqual(self.ok("get", f"{D}/placement")["total"], 0)
        # move Sara from G1 to G2: G1 then has room
        self.ok("post", f"{D}/placement", {"group_id": self.g2, "enrollment_ids": [str(self.sara_e)]})
        board = self.groups()
        self.assertEqual((board["G1"]["learners"], board["G2"]["learners"]), (1, 2))
        self.assertFalse(board["G1"]["full"])

        # someone on another programme can't be placed here
        other, ov, _ = self.build_program((1,))
        self.publish(other, ov)
        with tenant_context(staff=True):
            stray = enrol(
                user=self.lina, course=Course.objects.get(pk=other), source=Enrollment.Source.ADMIN_GRANT
            )
        self.as_(manager)
        r = self.call("post", f"{D}/placement", {"group_id": self.g2, "enrollment_ids": [str(stray.id)]})
        self.assertEqual(r.json()["error"]["code"], "wrong_programme")

        self.as_(self.staff_with("Curriculum designer"))
        self.assertEqual(self.call("get", f"{D}/placement").status_code, 403)
        r = self.call("post", f"{D}/placement", {"group_id": self.g1, "enrollment_ids": [str(self.lina_e)]})
        self.assertEqual(r.status_code, 403)
