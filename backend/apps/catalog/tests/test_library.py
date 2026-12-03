"""M33 (docs/milestones/M33-curriculum-library.md): the Library hub. The question bank copies
questions into a draft quiz (never a link); a week template copies a programme week, with new
lecture keys, into a module of another draft programme; free courses filter the catalogue;
everything follows the staff permissions and is invisible outside the console."""

from apps.catalog.models import (
    Assignment,
    BankQuestion,
    Course,
    CourseInstructor,
    Lecture,
    Quiz,
    QuizQuestion,
    Section,
    WeekTemplate,
)
from apps.delivery.tests.test_programs import ProgramBase
from apps.identity.models import StaffRole, StaffRoleAssignment, User
from core.staff_perms import DEFAULT_ROLES
from core.tenancy import tenant_context

ROLES = {name: perms for name, _, perms in DEFAULT_ROLES}
L = "/console/library"
CHOICE = {
    "kind": "single_choice",
    "prompt": "<p>What does KSB stand for?</p>",
    "explanation": "Knowledge, skills and behaviours.",
    "points": 2,
    "options": [
        {"body": "Knowledge, skills and behaviours", "is_correct": True},
        {"body": "Key study books", "is_correct": False},
    ],
    "tags": ["Standards", "  standards ", "Week 1"],
}


class LibraryTest(ProgramBase):
    def setUp(self):
        super().setUp()
        self.pid, self.v, self.modules = self.build_program((2, 1))
        with tenant_context(staff=True):
            self.week = Section.objects.filter(version_id=self.v, module_id=self.modules[0]).order_by(
                "position"
            )[0]
        # a quiz and an assignment in the first week, so the template carries both
        quiz_lec = self.ok(
            "post", f"/studio/sections/{self.week.id}/lectures", {"kind": "quiz", "title": "Check"}
        )
        hand_in = self.ok(
            "post", f"/studio/sections/{self.week.id}/lectures", {"kind": "assignment", "title": "Hand in"}
        )
        with tenant_context(staff=True):
            self.quiz = Quiz.objects.get(lecture_id=quiz_lec["id"])
            assignment = Assignment.objects.get(lecture_id=hand_in["id"])
        self.ok("patch", f"/studio/assignments/{assignment.id}", {"instructions": "<p>Upload your plan.</p>"})
        self.ok("post", f"/studio/quizzes/{self.quiz.id}/questions",
                {"kind": "true_false", "prompt": "Apprentices log OTJ hours.",
                 "options": [{"body": "True", "is_correct": True}, {"body": "False"}]})  # fmt: skip

    def staff_with(self, role: str) -> User:
        user = User.objects.create_user(
            f"{role.lower().replace(' ', '.')}@learnhub.example.com", "x", is_staff=True
        )
        with tenant_context(staff=True):
            r, _ = StaffRole.objects.get_or_create(
                name=f"{role} (m33)", defaults={"permissions": ROLES[role]}
            )
            StaffRoleAssignment.objects.create(user=user, role=r)
        return user

    # ------------------------------------------------------------ question bank
    def test_bank_create_list_filter_and_tags(self):
        qid = self.ok("post", f"{L}/questions", CHOICE)["id"]
        self.ok(
            "post",
            f"{L}/questions",
            {"kind": "essay", "prompt": "Describe a project.", "tags": ["reflection"]},
        )
        page = self.ok("get", f"{L}/questions")
        self.assertEqual(len(page["items"]), 2)
        first = next(i for i in page["items"] if i["id"] == qid)
        self.assertEqual(first["tags"], ["standards", "week 1"])  # cleaned, lower case, no repeats
        self.assertEqual(first["points"], 2)
        self.assertEqual([i["id"] for i in self.ok("get", f"{L}/questions?tag=Standards")["items"]], [qid])
        self.assertEqual(len(self.ok("get", f"{L}/questions?kind=essay")["items"]), 1)
        self.assertEqual(len(self.ok("get", f"{L}/questions?q=KSB")["items"]), 1)
        tags = {t["tag"]: t["count"] for t in self.ok("get", f"{L}/questions/tags")}
        self.assertEqual(tags, {"standards": 1, "week 1": 1, "reflection": 1})

    def test_bank_checks_answers(self):
        bad = {**CHOICE, "options": [{"body": "A"}, {"body": "B"}]}
        self.assertEqual(self.call("post", f"{L}/questions", bad).status_code, 400)  # nothing correct
        one = {**CHOICE, "options": [{"body": "A"}]}
        self.assertEqual(self.call("post", f"{L}/questions", one).status_code, 400)  # one answer
        two = {**CHOICE, "options": [{"body": "A", "is_correct": True}, {"body": "B", "is_correct": True}]}
        self.assertEqual(
            self.call("post", f"{L}/questions", two).status_code, 400
        )  # single choice, two right
        self.assertEqual(self.call("post", f"{L}/questions", {**CHOICE, "kind": "nonsense"}).status_code, 400)
        blank = {"kind": "fill_blank", "prompt": "The ___ standard", "options": [{"body": ""}]}
        self.assertEqual(self.call("post", f"{L}/questions", blank).status_code, 400)

    def test_edit_archive_and_paging(self):
        qid = self.ok("post", f"{L}/questions", CHOICE)["id"]
        self.ok("put", f"{L}/questions/{qid}", {**CHOICE, "prompt": "Edited", "tags": []})
        with tenant_context(staff=True):
            q = BankQuestion.objects.get(pk=qid)
        self.assertEqual(q.prompt, "Edited")
        self.ok("post", f"{L}/questions/{qid}/archive", {"archived": True})
        self.assertEqual(self.ok("get", f"{L}/questions")["items"], [])
        self.assertEqual(len(self.ok("get", f"{L}/questions?state=archived")["items"]), 1)
        self.ok("post", f"{L}/questions/{qid}/archive", {"archived": False})
        for i in range(3):
            self.ok("post", f"{L}/questions", {**CHOICE, "prompt": f"Q{i}"})
        page = self.ok("get", f"{L}/questions?limit=2")
        rest = self.ok("get", f"{L}/questions?limit=2&cursor={page['next_cursor']}")
        ids = [i["id"] for i in page["items"] + rest["items"]]
        self.assertEqual(len(ids), 4)
        self.assertEqual(len(set(ids)), 4)
        self.assertEqual(self.call("get", f"{L}/questions?cursor=nonsense").status_code, 400)

    def test_add_to_draft_quiz_copies(self):
        a = self.ok("post", f"{L}/questions", CHOICE)["id"]
        b = self.ok("post", f"{L}/questions", {"kind": "short_answer", "prompt": "Name the regulator.",
                                               "options": [{"body": "Ofsted"}, {"body": "OFSTED"}]})["id"]  # fmt: skip
        r = self.ok("post", f"{L}/questions/add-to-quiz", {"quiz_id": str(self.quiz.id), "ids": [b, a, b]})
        self.assertEqual(r["added"], 2)
        with tenant_context(staff=True):
            qs = list(QuizQuestion.objects.filter(quiz=self.quiz).order_by("position"))
            self.assertEqual([q.kind for q in qs], ["true_false", "short_answer", "single_choice"])
            self.assertTrue(all(o.is_correct for o in qs[1].options.all()))
            self.assertEqual(BankQuestion.objects.get(pk=a).use_count, 1)
        # a copy, not a link: editing the bank leaves the quiz alone
        self.ok("put", f"{L}/questions/{a}", {**CHOICE, "prompt": "Changed in the bank"})
        with tenant_context(staff=True):
            self.assertNotEqual(qs[2].__class__.objects.get(pk=qs[2].pk).prompt, "Changed in the bank")

    def test_add_to_published_quiz_is_refused(self):
        self.publish(self.pid, self.v)
        a = self.ok("post", f"{L}/questions", CHOICE)["id"]
        r = self.call("post", f"{L}/questions/add-to-quiz", {"quiz_id": str(self.quiz.id), "ids": [a]})
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.json()["error"]["code"], "version_locked")

    def test_save_quiz_question_to_bank(self):
        with tenant_context(staff=True):
            source = QuizQuestion.objects.get(quiz=self.quiz)
        qid = self.ok("post", f"{L}/questions/from-quiz", {"question_id": str(source.id), "tags": ["OTJ"]})[
            "id"
        ]
        with tenant_context(staff=True):
            q = BankQuestion.objects.get(pk=qid)
        self.assertEqual((q.kind, q.tags), ("true_false", ["otj"]))
        self.assertEqual([o["is_correct"] for o in q.options], [True, False])

    # ------------------------------------------------------------ week templates
    def test_save_and_insert_week(self):
        tid = self.ok(
            "post", f"{L}/week-templates", {"section_id": str(self.week.id), "title": "Induction week"}
        )["id"]
        detail = self.ok("get", f"{L}/week-templates/{tid}")
        self.assertEqual(detail["component_count"], 3)
        self.assertEqual([c["kind"] for c in detail["components"]], ["article", "quiz", "assignment"])
        self.assertEqual(detail["components"][1]["questions"], 1)
        self.assertIn("Professional Certificate", detail["source"])

        # into the second module of the same draft
        r = self.ok("post", f"{L}/week-templates/{tid}/insert", {"module_id": self.modules[1]})
        self.assertEqual(r["components"], 3)
        with tenant_context(staff=True):
            new = Section.objects.get(pk=r["section_id"])
            self.assertEqual((str(new.module_id), new.title), (self.modules[1], "Induction week"))
            old_keys = set(Lecture.objects.filter(section=self.week).values_list("lecture_key", flat=True))
            new_lecs = list(Lecture.objects.filter(section=new).order_by("position"))
            self.assertFalse(
                old_keys & {lec.lecture_key for lec in new_lecs}
            )  # new keys: progress never shared
            self.assertEqual(new_lecs[1].quiz.questions.count(), 1)
            self.assertTrue(hasattr(new_lecs[2], "assignment"))
            self.assertEqual(WeekTemplate.objects.get(pk=tid).use_count, 1)

        # a later edit to the source week doesn't change the template (a snapshot)
        self.ok("post", f"/studio/sections/{self.week.id}/lectures", {"kind": "article", "title": "Extra"})
        self.assertEqual(self.ok("get", f"{L}/week-templates/{tid}")["component_count"], 3)

    def test_week_rules(self):
        empty = self.ok(
            "post", f"/studio/versions/{self.v}/sections", {"title": "Empty", "module_id": self.modules[1]}
        )
        r = self.call("post", f"{L}/week-templates", {"section_id": empty["id"]})
        self.assertEqual(r.json()["error"]["code"], "empty_week")
        tid = self.ok("post", f"{L}/week-templates", {"section_id": str(self.week.id)})["id"]
        self.ok("patch", f"{L}/week-templates/{tid}", {"title": "Renamed", "description": "Our first week"})
        self.assertEqual(
            self.ok("get", f"{L}/week-templates?q=renamed")["items"][0]["description"], "Our first week"
        )
        self.ok("post", f"{L}/week-templates/{tid}/archive", {"archived": True})
        self.assertEqual(self.ok("get", f"{L}/week-templates")["items"], [])
        self.publish(self.pid, self.v)  # a published programme can't change: make a draft first
        r = self.call("post", f"{L}/week-templates/{tid}/insert", {"module_id": self.modules[1]})
        self.assertEqual(r.json()["error"]["code"], "version_locked")

    # ------------------------------------------------------------ permissions
    def test_permissions(self):
        a = self.ok("post", f"{L}/questions", CHOICE)["id"]
        tid = self.ok("post", f"{L}/week-templates", {"section_id": str(self.week.id)})["id"]

        self.as_(self.staff_with("Curriculum designer"))  # builds programmes and courses
        o = self.ok("get", f"{L}/overview")
        self.assertEqual((o["questions"], o["week_templates"]), (1, 1))
        self.assertIsNotNone(o["free_courses"])

        self.as_(self.staff_with("Cohort manager"))  # no building: KSB standards only
        o = self.ok("get", f"{L}/overview")
        self.assertIsNone(o["questions"])
        self.assertIsNone(o["week_templates"])
        self.assertIsNotNone(o["ksb_standards"])
        self.assertEqual(self.call("get", f"{L}/questions").status_code, 403)
        self.assertEqual(self.call("get", f"{L}/week-templates/{tid}").status_code, 403)

        self.as_(self.tutor)
        for path in (f"{L}/overview", f"{L}/questions", f"{L}/week-templates"):
            self.assertEqual(self.call("get", path).status_code, 403, path)

        # an instructor can't reach the bank, and can't push it into a quiz outside the console
        self.as_(self.teacher)
        r = self.call("post", f"{L}/questions/add-to-quiz", {"quiz_id": str(self.quiz.id), "ids": [a]})
        self.assertIn(r.status_code, (401, 403))

    def test_free_courses_filter(self):
        self.as_(self.staff_with("Curriculum designer"))
        rows = self.ok("get", "/console/curriculum/catalogue?price=free")["items"]
        self.assertTrue(all(r["kind"] == "course" for r in rows))  # never a programme, even a free one

    # ------------------------------------------------------------ review fixes
    def test_only_the_providers_own_courses(self):
        """A staff member who also co-teaches an instructor's course can't copy into or out of it."""
        a = self.ok("post", f"{L}/questions", CHOICE)["id"]
        with tenant_context(staff=True):
            Course.objects.filter(pk=self.pid).update(ownership="instructor")
            CourseInstructor.objects.get_or_create(
                course_id=self.pid, user=self.staff, defaults={"can_edit": True}
            )
            source = QuizQuestion.objects.get(quiz=self.quiz)
        refused = [
            self.call("post", f"{L}/questions/add-to-quiz", {"quiz_id": str(self.quiz.id), "ids": [a]}),
            self.call("post", f"{L}/questions/from-quiz", {"question_id": str(source.id)}),
            self.call("post", f"{L}/week-templates", {"section_id": str(self.week.id)}),
        ]
        # 404 from the provider check (or 403 if the studio stops a staff member without an instructor profile)
        self.assertTrue(all(r.status_code in (403, 404) for r in refused), [r.status_code for r in refused])
        with tenant_context(staff=True):
            self.assertEqual(QuizQuestion.objects.filter(quiz=self.quiz).count(), 1)
            self.assertFalse(BankQuestion.objects.filter(prompt=source.prompt).exists())

    def test_archived_template_cannot_be_inserted(self):
        tid = self.ok("post", f"{L}/week-templates", {"section_id": str(self.week.id)})["id"]
        self.ok("post", f"{L}/week-templates/{tid}/archive", {"archived": True})
        r = self.call("post", f"{L}/week-templates/{tid}/insert", {"module_id": self.modules[1]})
        self.assertEqual(r.json()["error"]["code"], "archived")

    def test_half_pairs_and_case_sensitivity(self):
        half = {"kind": "matching", "prompt": "Match", "options": [
            {"body": "A", "match_text": "1"}, {"body": "B", "match_text": "2"}, {"body": "C"}]}  # fmt: skip
        self.assertEqual(self.call("post", f"{L}/questions", half).json()["error"]["code"], "half_pair")
        short = {"kind": "short_answer", "prompt": "Name the regulator.", "options": [{"body": "Ofsted"}],
                 "case_sensitive": True, "tags": [f"t{i}" for i in range(20)]}  # fmt: skip
        qid = self.ok("post", f"{L}/questions", short)["id"]
        with tenant_context(staff=True):
            q = BankQuestion.objects.get(pk=qid)
        self.assertTrue(q.case_sensitive)
        self.assertEqual(len(q.tags), 12)  # the first 12 are kept
        self.ok("put", f"{L}/questions/{qid}", {**short, "case_sensitive": None})  # the form doesn't send it
        self.ok("post", f"{L}/questions/add-to-quiz", {"quiz_id": str(self.quiz.id), "ids": [qid]})
        with tenant_context(staff=True):
            self.assertTrue(QuizQuestion.objects.get(quiz=self.quiz, kind="short_answer").case_sensitive)
        o = self.ok("get", f"{L}/overview")
        self.assertEqual(o["tags"], 12)
