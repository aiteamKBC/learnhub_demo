"""M34 (docs/milestones/M34-curriculum-quality.md): the Quality hub. KSB coverage lists the KSBs
no component evidences; published content shows each version; the cohort report counts learners,
completion, OTJ and attendance; quality checks run a provider form on a programme, module or group,
need every item judged (and an action for anything not met), and a builder signs them off, after
which they are read only. Every page follows the staff permissions (R11)."""

from datetime import timedelta

from django.db import connection
from django.test.utils import CaptureQueriesContext
from django.utils import timezone

from apps.catalog.models import Lecture, Module
from apps.delivery.tests.test_programs import ProgramBase
from apps.identity.models import StaffRole, StaffRoleAssignment, User
from apps.quality.models import QualityCheck
from core.staff_perms import DEFAULT_ROLES
from core.tenancy import tenant_context

ROLES = {name: perms for name, _, perms in DEFAULT_ROLES}
Q = "/console/quality"
FORM = {
    "title": "Group observation",
    "description": "A teaching observation.",
    "applies_to": "group",
    "items": [
        {"text": "Register taken"},
        {"text": "Learners engaged", "help": "Most of the group joins in."},
    ],
}


class QualityTest(ProgramBase):
    def setUp(self):
        super().setUp()
        self.pid, self.v, self.modules = self.build_program((2, 1))
        self.publish(self.pid, self.v)
        today = timezone.localdate()
        self.cohort = self.ok("post", f"/console/programs/{self.pid}/cohorts",
                              {"name": "Spring", "start_date": (today - timedelta(days=14)).isoformat()})["id"]  # fmt: skip
        self.group = self.ok("post", f"/console/program-cohorts/{self.cohort}/groups",
                             {"name": "G1", "tutor_id": str(self.tutor.id)})["id"]  # fmt: skip
        self.ok(
            "post", f"/console/program-groups/{self.group}/members", {"emails": ["sara@learnhub.example.com"]}
        )

    def staff_with(self, role: str) -> User:
        user = User.objects.create_user(
            f"{role.lower().replace(' ', '.')}@learnhub.example.com", "x", is_staff=True
        )
        with tenant_context(staff=True):
            r, _ = StaffRole.objects.get_or_create(
                name=f"{role} (m34)", defaults={"permissions": ROLES[role]}
            )
            StaffRoleAssignment.objects.create(user=user, role=r)
        return user

    def form(self, **over) -> str:
        return self.ok("post", f"{Q}/templates", {**FORM, **over})["id"]

    # ------------------------------------------------------------ KSB coverage
    def test_ksb_coverage_lists_the_gaps(self):
        std = self.ok("post", "/console/ksb-standards", {"code": "ST9999", "title": "Our own set"})["id"]
        for text in ("Knows the rules", "Can plan a project"):
            self.ok("post", f"/console/ksb-standards/{std}/items", {"kind": "knowledge", "text": text})
        self.ok("put", f"/console/programs/{self.pid}/settings", {"ksb_standard_id": std})
        d = self.ok("get", f"{Q}/ksb-coverage")
        row = next(r for r in d["items"] if r["programme_id"] == str(self.pid))
        self.assertEqual((row["total"], row["mapped"], len(row["gaps"])), (2, 0, 2))
        first = row["gaps"][0]["id"]
        with tenant_context(staff=True):
            key = (
                Lecture.objects.filter(version__course_id=self.pid)
                .values_list("lecture_key", flat=True)
                .first()
            )
        self.ok("put", f"/console/programs/{self.pid}/ksb-map/{key}", {"item_ids": [first]})
        row = next(
            r for r in self.ok("get", f"{Q}/ksb-coverage")["items"] if r["programme_id"] == str(self.pid)
        )
        self.assertEqual((row["mapped"], [g["text"] for g in row["gaps"]]), (1, ["Can plan a project"]))

    # ------------------------------------------------------------ published content
    def test_content_and_versions(self):
        rows = self.ok("get", f"{Q}/content?kind=program")["items"]
        row = next(r for r in rows if r["id"] == str(self.pid))
        self.assertEqual((row["live_number"], row["pending"], row["versions"]), (1, None, 1))
        self.ok("post", f"/studio/courses/{self.pid}/draft")  # a new draft beside the live version
        row = next(
            r for r in self.ok("get", f"{Q}/content?state=changes")["items"] if r["id"] == str(self.pid)
        )
        self.assertEqual(row["pending"], "draft")
        v = self.ok("get", f"{Q}/content/{self.pid}/versions")
        self.assertEqual([x["status"] for x in v["versions"]], ["draft", "published"])
        self.assertEqual(v["url"], f"/curriculum/programs/{self.pid}")

    # ------------------------------------------------------------ reports
    def test_cohort_report(self):
        rows = self.ok("get", f"{Q}/reports/cohorts")["items"]
        row = next(r for r in rows if r["id"] == self.cohort)
        self.assertEqual((row["learners"], row["completed"]), (1, 0))
        self.assertEqual(sum(row["otj"].values()), 1)
        self.assertIsNone(row["attendance_pct"])  # no session held yet
        self.assertEqual(self.ok("get", f"{Q}/reports/cohorts?status=finished")["items"], [])

    # ------------------------------------------------------------ forms and checks
    def test_form_keeps_item_keys_and_archives(self):
        tid = self.form()
        t = next(x for x in self.ok("get", f"{Q}/templates") if x["id"] == tid)
        keys = [i["key"] for i in t["items"]]
        items = [{"key": keys[0], "text": "Register taken on time"}, {"text": "New item"}]
        self.ok("put", f"{Q}/templates/{tid}", {**FORM, "items": items})
        t = next(x for x in self.ok("get", f"{Q}/templates") if x["id"] == tid)
        self.assertEqual(t["items"][0]["key"], keys[0])
        self.assertNotIn(t["items"][1]["key"], keys)
        # a key sent twice is kept once: the second item gets its own
        twice = [{"key": keys[0], "text": "One"}, {"key": keys[0], "text": "Two"}]
        self.ok("put", f"{Q}/templates/{tid}", {**FORM, "items": twice})
        t = next(x for x in self.ok("get", f"{Q}/templates") if x["id"] == tid)
        self.assertEqual(t["items"][0]["key"], keys[0])
        self.assertNotEqual(t["items"][1]["key"], keys[0])
        self.ok("post", f"{Q}/templates/{tid}/archive", {"archived": True})
        self.assertEqual(self.ok("get", f"{Q}/templates"), [])
        r = self.call(
            "post", f"{Q}/checks", {"template_id": tid, "programme_id": str(self.pid), "group_id": self.group}
        )
        self.assertEqual(r.json()["error"]["code"], "archived")
        bad = self.call("post", f"{Q}/templates", {**FORM, "items": [{"text": "  "}]})
        self.assertEqual(bad.json()["error"]["code"], "no_items")

    def test_check_flow(self):
        tid = self.form()
        body = {"template_id": tid, "programme_id": str(self.pid)}
        self.assertEqual(self.call("post", f"{Q}/checks", body).json()["error"]["code"], "missing_group")
        cid = self.ok("post", f"{Q}/checks", {**body, "group_id": self.group})["id"]
        c = self.ok("get", f"{Q}/checks/{cid}")
        self.assertEqual((c["target"], c["status"], c["total"]), ("Spring · G1", "in_progress", 2))
        keys = [r["key"] for r in c["results"]]
        # editing the form later never rewrites the check
        self.ok("put", f"{Q}/templates/{tid}", {**FORM, "items": [{"text": "Something else"}]})
        self.assertEqual(len(self.ok("get", f"{Q}/checks/{cid}")["results"]), 2)

        self.ok("put", f"{Q}/checks/{cid}/results", {"results": [{"key": keys[0], "result": "met"}]})
        self.assertEqual(
            self.call("post", f"{Q}/checks/{cid}/complete").json()["error"]["code"], "unanswered"
        )
        self.ok("put", f"{Q}/checks/{cid}/results",
                {"results": [{"key": keys[1], "result": "not_met", "note": "Quiet"}], "summary": "Mostly fine"})  # fmt: skip
        self.assertEqual(
            self.call("post", f"{Q}/checks/{cid}/complete").json()["error"]["code"], "needs_action"
        )
        aid = self.ok("post", f"{Q}/checks/{cid}/actions", {"text": "Plan group work", "owner": "Tia",
                                                           "due_on": "2000-01-01"})["id"]  # fmt: skip
        self.assertTrue(self.ok("get", f"{Q}/checks/{cid}")["actions"][0]["overdue"])
        c = self.ok("post", f"{Q}/checks/{cid}/complete")
        self.assertEqual((c["status"], c["outcome"], c["can_sign_off"]), ("completed", "not_met", True))
        # its only action can't be removed, or it could be signed off with nothing to do
        self.assertEqual(self.call("delete", f"{Q}/actions/{aid}").json()["error"]["code"], "last_action")

        # a cohort manager runs checks but doesn't sign them off
        self.as_(self.staff_with("Cohort manager"))
        self.assertEqual(self.call("post", f"{Q}/checks/{cid}/sign-off", {}).status_code, 403)
        self.as_(self.staff)
        c = self.ok("post", f"{Q}/checks/{cid}/sign-off", {"note": "Agreed"})
        self.assertEqual(
            (c["status"], c["signed_off_by"]), ("signed_off", self.staff.full_name or self.staff.email)
        )
        # signed off: read only, but its actions can still be closed
        r = self.call("put", f"{Q}/checks/{cid}/results", {"results": [{"key": keys[0], "result": "na"}]})
        self.assertEqual(r.json()["error"]["code"], "signed_off")
        self.assertEqual(self.call("post", f"{Q}/checks/{cid}/actions", {"text": "More"}).status_code, 400)
        self.assertEqual(self.call("patch", f"{Q}/actions/{aid}", {"text": "Changed"}).status_code, 400)
        self.ok("patch", f"{Q}/actions/{aid}", {"done": True})
        c = self.ok("get", f"{Q}/checks/{cid}")
        self.assertEqual((c["actions_open"], c["actions"][0]["overdue"]), (0, False))
        self.assertEqual([x["id"] for x in self.ok("get", f"{Q}/checks?status=signed_off")["items"]], [cid])
        self.assertEqual(self.ok("get", f"{Q}/checks?status=open")["items"], [])

    def test_saving_answers_reopens_a_completed_check(self):
        tid = self.form(applies_to="module")
        with tenant_context(staff=True):
            module = Module.objects.filter(version_id=self.v).order_by("position").first()
        cid = self.ok("post", f"{Q}/checks", {"template_id": tid, "programme_id": str(self.pid),
                                              "module_id": str(module.id)})["id"]  # fmt: skip
        c = self.ok("get", f"{Q}/checks/{cid}")
        self.assertEqual(c["target"], module.title)
        all_met = {"results": [{"key": r["key"], "result": "met"} for r in c["results"]]}
        self.ok("put", f"{Q}/checks/{cid}/results", all_met)
        self.assertEqual(self.ok("post", f"{Q}/checks/{cid}/complete")["outcome"], "met")
        c = self.ok("put", f"{Q}/checks/{cid}/results", all_met)
        self.assertEqual((c["status"], c["outcome"]), ("in_progress", ""))
        with tenant_context(staff=True):
            self.assertIsNone(QualityCheck.objects.get(pk=cid).completed_at)

    def test_lists_do_not_query_per_row(self):
        """The checks list, published content and the cohort report run a fixed number of queries
        however many rows they show (core/tests/test_query_budgets.py for the other pages)."""
        tid = self.form()
        pages = [f"{Q}/checks?status=", f"{Q}/content", f"{Q}/reports/cohorts", f"{Q}/templates"]

        def grow(n):
            for i in range(n):
                cid = self.ok("post", f"{Q}/checks", {"template_id": tid, "programme_id": str(self.pid),
                                                      "group_id": self.group})["id"]  # fmt: skip
                self.ok("post", f"{Q}/checks/{cid}/actions", {"text": f"Do {i}"})
                self.form(title=f"Form {i}")
            self.ok("post", f"/console/program-groups/{self.group}/members",
                    {"emails": [f"m34.{n}.{i}@learnhub.example.com" for i in range(n)]})  # fmt: skip

        def count(path) -> int:
            with CaptureQueriesContext(connection) as ctx:
                self.ok("get", path)
            return len(ctx.captured_queries)

        grow(1)
        for p in pages:
            count(p)  # warm caches (settings, schedules)
        before = {p: count(p) for p in pages}
        grow(4)
        for p in pages:
            self.assertEqual(count(p), before[p], f"{p}: queries grow with rows")
            self.assertLessEqual(before[p], 30, p)

    def test_tables_force_staff_only_rls(self):
        """core/tests/test_rls.py checks company tables (org_id); these have none, so check here
        that each keeps FORCE RLS and a policy."""
        with connection.cursor() as cur:
            cur.execute(
                "SELECT c.relname, c.relrowsecurity, c.relforcerowsecurity,"
                " (SELECT count(*) FROM pg_policy p WHERE p.polrelid = c.oid)"
                " FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace"
                " WHERE n.nspname = 'quality' AND c.relkind = 'r'"
            )
            rows = {r[0]: r[1:] for r in cur.fetchall()}
        self.assertEqual(set(rows), {"check_templates", "checks", "actions"})
        for table, (enabled, forced, policies) in rows.items():
            self.assertTrue(enabled and forced and policies, table)

    def test_targets(self):
        self.assertIn(str(self.pid), [p["id"] for p in self.ok("get", f"{Q}/programmes")])
        t = self.ok("get", f"{Q}/targets?programme_id={self.pid}")
        self.assertEqual(len(t["modules"]), 2)
        self.assertEqual([g["name"] for g in t["groups"]], ["G1"])

    # ------------------------------------------------------------ permissions
    def test_permissions(self):
        tid = self.form()
        self.as_(self.staff_with("Cohort manager"))
        o = self.ok("get", f"{Q}/overview")
        self.assertIsNotNone(o["checks"])
        self.assertIsNotNone(o["cohorts_running"])  # the default Cohort manager has reports.view
        self.assertIsNone(o["approvals_waiting"])
        self.assertEqual(self.call("post", f"{Q}/templates", FORM).status_code, 403)  # forms are for builders
        self.ok(
            "post", f"{Q}/checks", {"template_id": tid, "programme_id": str(self.pid), "group_id": self.group}
        )

        self.as_(self.tutor)
        for path in ("/overview", "/ksb-coverage", "/content", "/reports/cohorts", "/templates", "/checks"):
            self.assertEqual(self.call("get", Q + path).status_code, 403, path)

        self.as_(self.staff_with("Finance"))  # no curriculum codes at all
        self.assertEqual(self.call("get", f"{Q}/checks").status_code, 403)
