"""M32 (docs/milestones/M32-teaching-area.md): the Teaching area. A tutor sees only their own groups
(server-checked): another tutor's group, session, hand-in or attempt is a 404. Marking from Teaching
uses the studio's rules; a group message reaches that group's learners and nobody else."""

from datetime import timedelta

from django.utils import timezone

from apps.catalog.models import Course, Section
from apps.engagement.models import Notification
from apps.identity.models import StaffRole, StaffRoleAssignment, User
from apps.learning import services as learning
from apps.learning.models import Enrollment, Submission
from core.tenancy import tenant_context

from .test_programs import ProgramBase

T = "/console/teaching"


class TeachingTest(ProgramBase):
    def setUp(self):
        super().setUp()
        pid, v, _ = self.build_program((2, 1))
        with tenant_context(staff=True):
            first = Section.objects.filter(version_id=v).order_by("position").first()
        self.ok(
            "post", f"/studio/sections/{first.id}/lectures", {"kind": "live_session", "title": "Live class"}
        )
        self.ok(
            "post", f"/studio/sections/{first.id}/lectures", {"kind": "assignment", "title": "Module task"}
        )
        self.publish(pid, v)
        self.pid = pid
        today = timezone.localdate()
        monday = today + timedelta(days=7 - today.weekday())
        cohort = self.ok("post", f"/console/programs/{pid}/cohorts",
                         {"name": "Spring", "start_date": monday.isoformat()})["id"]  # fmt: skip
        self.mine = self.ok("post", f"/console/program-cohorts/{cohort}/groups",
                            {"name": "Mine", "tutor_id": str(self.tutor.id), "weekday": 2,
                             "starts_at": "18:00", "ends_at": "19:30"})["id"]  # fmt: skip
        # another tutor's group in the same cohort
        self.other_tutor = User.objects.create_user("otto@learnhub.example.com", "x", is_staff=True)
        with tenant_context(staff=True):
            teach = StaffRole.objects.get(name="Tutor")
            StaffRoleAssignment.objects.create(user=self.other_tutor, role=teach)
        self.theirs = self.ok("post", f"/console/program-cohorts/{cohort}/groups",
                              {"name": "Theirs", "tutor_id": str(self.other_tutor.id), "weekday": 3,
                               "starts_at": "18:00", "ends_at": "19:30"})["id"]  # fmt: skip
        self.ok(
            "post", f"/console/program-groups/{self.mine}/members", {"emails": ["sara@learnhub.example.com"]}
        )
        self.ok(
            "post",
            f"/console/program-groups/{self.theirs}/members",
            {"emails": ["omar@learnhub.example.com"]},
        )
        self.ok("post", f"/console/program-groups/{self.mine}/sessions/plan")
        self.ok("post", f"/console/program-groups/{self.theirs}/sessions/plan")
        with tenant_context(staff=True):
            self.sara_e = Enrollment.objects.get(user=self.sara, course_id=pid)
            self.omar_e = Enrollment.objects.get(user=self.omar, course_id=pid)
            from apps.delivery.models import LiveSession

            # one session of each group already happened
            for gid in (self.mine, self.theirs):
                s = LiveSession.objects.filter(group_id=gid).order_by("starts_at").first()
                LiveSession.objects.filter(pk=s.pk).update(starts_at=timezone.now() - timedelta(hours=3))
            self.my_session = LiveSession.objects.filter(group_id=self.mine).order_by("starts_at").first()
            self.their_session = (
                LiveSession.objects.filter(group_id=self.theirs).order_by("starts_at").first()
            )
            assignment = Course.objects.get(pk=pid).live_version.lectures.get(kind="assignment").assignment
        self.sub_mine = self._submit(self.sara, self.sara_e, assignment)
        self.sub_theirs = self._submit(self.omar, self.omar_e, assignment)

    def _submit(self, user, enrollment, assignment) -> Submission:
        with tenant_context(user_id=user.id):
            return learning.submit_assignment(
                enrollment=enrollment, assignment=assignment, text_body="<p>Done</p>"
            )

    # ------------------------------------------------------------ tests
    def test_today_and_figures_cover_only_my_groups(self):
        self.as_(self.tutor)
        d = self.ok("get", f"{T}/today")
        self.assertEqual(d["figures"]["groups"], 1)
        self.assertEqual(d["figures"]["learners"], 1)
        self.assertEqual(d["figures"]["to_mark"], 1)
        self.assertEqual(d["figures"]["registers_to_take"], 1)
        self.assertEqual([r["id"] for r in d["registers"]], [str(self.my_session.id)])

    def test_another_tutors_group_is_not_found(self):
        self.as_(self.tutor)
        for path in (f"{T}/groups/{self.theirs}", f"{T}/groups/{self.theirs}/learners"):
            self.assertEqual(self.call("get", path).status_code, 404, path)
        r = self.call("post", f"{T}/groups/{self.theirs}/message", {"title": "Hello", "message": "Hi"})
        self.assertEqual(r.status_code, 404)
        # their sessions too, through the shared session endpoints (never 403: that would confirm it)
        for path in (
            f"/console/program-groups/{self.theirs}/sessions",
            f"/console/program-sessions/{self.their_session.id}/attendance",
        ):
            self.assertEqual(self.call("get", path).status_code, 404, path)
        r = self.call("put", f"/console/program-sessions/{self.their_session.id}/attendance",
                      {"marks": [{"enrollment_id": str(self.omar_e.id), "minutes": 90}]})  # fmt: skip
        self.assertEqual(r.status_code, 404)
        learners = self.ok("get", f"{T}/groups/{self.mine}/learners")["items"]
        self.assertEqual([x["email"] for x in learners], ["sara@learnhub.example.com"])
        self.assertEqual((learners[0]["held"], learners[0]["attended"]), (1, 0))
        # registers and recordings hold only my sessions
        for path in (f"{T}/registers", f"{T}/recordings"):
            ids = {r["id"] for r in self.ok("get", path)["items"]}
            self.assertEqual(ids, {str(self.my_session.id)}, path)
        # a staff member without groups.teach can't open Teaching
        self.as_(User.objects.create_user("plain@learnhub.example.com", "x", is_staff=True))
        self.assertEqual(self.call("get", f"{T}/today").status_code, 403)

    def test_registers_move_to_done_once_marked(self):
        self.as_(self.tutor)
        self.ok("put", f"/console/program-sessions/{self.my_session.id}/attendance",
                {"marks": [{"enrollment_id": str(self.sara_e.id), "minutes": 90}]})  # fmt: skip
        self.assertEqual(self.ok("get", f"{T}/registers")["items"], [])
        done = self.ok("get", f"{T}/registers?state=done")["items"]
        self.assertEqual((done[0]["id"], done[0]["marked"]), (str(self.my_session.id), 1))
        learner = self.ok("get", f"{T}/groups/{self.mine}/learners")["items"][0]
        self.assertEqual(learner["attended"], 1)

    def test_marking_is_scoped_to_my_groups(self):
        self.as_(self.tutor)
        q = self.ok("get", f"{T}/marking")
        self.assertEqual([s["id"] for s in q["submissions"]], [str(self.sub_mine.id)])
        r = self.call("post", f"{T}/marking/submissions/{self.sub_theirs.id}/grade", {"score": 50})
        self.assertEqual(r.status_code, 404)
        out = self.ok(
            "post",
            f"{T}/marking/submissions/{self.sub_mine.id}/grade",
            {"score": 100, "feedback": "<p>Good</p>"},
        )
        self.assertEqual(out["status"], "graded")
        self.assertEqual(self.ok("get", f"{T}/marking")["submissions"], [])
        with tenant_context(staff=True):  # the learner is told, as from the studio
            self.assertTrue(Notification.objects.filter(kind="work_marked", user=self.sara).exists())
        # hand-in files: Omar's (another tutor's group) is not found; Sara's passes the check
        from apps.catalog.models import MediaAsset
        from apps.learning.models import SubmissionFile

        files = {}
        with tenant_context(user_id=self.staff.id, staff=True):
            for who, sub in (("sara", self.sub_mine), ("omar", self.sub_theirs)):
                asset = MediaAsset.objects.create(kind="file", status="ready", uploaded_by=sub.enrollment.user,
                                                  storage_key=f"submissions/{who}/report.pdf",
                                                  original_filename="Report.pdf", size_bytes=10)  # fmt: skip
                files[who] = SubmissionFile.objects.create(submission=sub, asset=asset)
        self.assertEqual(self.call("get", f"{T}/marking/files/{files['omar'].id}").status_code, 404)
        self.assertIn(self.call("get", f"{T}/marking/files/{files['sara'].id}").status_code, (200, 503))

    def test_group_message_reaches_my_learners_only(self):
        self.as_(self.tutor)
        sent = self.ok("post", f"{T}/groups/{self.mine}/message",
                       {"title": "Next session", "message": "Bring your portfolio."})  # fmt: skip
        self.assertEqual(sent["sent"], 1)
        # the same send again (a retry with the dialog's key) reaches nobody twice
        body = {
            "title": "Room change",
            "message": "Room 4 today.",
            "key": "8f6d2c1e-0b7a-4c55-9d1e-3a2b4c5d6e7f",
        }
        self.assertEqual(self.ok("post", f"{T}/groups/{self.mine}/message", body)["sent"], 1)
        self.assertEqual(self.ok("post", f"{T}/groups/{self.mine}/message", body)["sent"], 0)
        with tenant_context(staff=True):
            got = Notification.objects.filter(kind="group_message")
            self.assertEqual({n.user_id for n in got}, {self.sara.id})
            n = got.get(title__endswith="Next session")
        self.assertIn("Bring your portfolio.", n.body)
        self.assertTrue(n.url.startswith("/learn/") and n.url.endswith("/sessions"))

    def test_calendar_shows_my_sessions_only(self):
        self.as_(self.tutor)
        start = timezone.localdate() - timedelta(days=1)
        cal = self.ok("get", f"{T}/calendar?start={start}&end={start + timedelta(days=40)}")
        groups = {e["group_name"] for e in cal["events"] if e["kind"] == "session"}
        self.assertEqual(groups, {"Mine"})
        self.assertEqual(
            self.call("get", f"{T}/calendar?start={start}&end={start + timedelta(days=42)}").status_code, 400
        )
