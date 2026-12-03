"""Studio data for mockups 01, 19 and 24: course rows (cover, sections, lessons, sales),
recent sales and activity, trends against the period before, and each learner's progress.

Privacy rules checked here: an instructor sees only learners and sales on their OWN
courses, a buyer or learner in a feed is a first name only, and another instructor gets
404 for someone else's course or learner (never a hint that it exists)."""

from unittest import mock

from django.db import connection
from django.test.utils import CaptureQueriesContext

from apps.commerce import services as shop
from apps.identity.models import InstructorProfile, User
from apps.learning import services as learning
from apps.learning.models import Enrollment
from core.tenancy import tenant_context
from core.tests import factories as f
from core.tests.base import SchemaTransactionTestCase

S = "/api/v1/studio"


def fake_session(**kw):
    return {"id": f"cs_{kw['metadata']['id']}", "url": "https://pay.test"}


@mock.patch("apps.commerce.gateway.create_checkout_session", side_effect=fake_session)
class StudioInsightsTest(SchemaTransactionTestCase):
    def setUp(self):
        self.staff, self.tom, self.sara, self.omar = f.users()
        category = f.money(self.staff)
        InstructorProfile.objects.create(user=self.tom, status="approved", headline="Teacher")
        InstructorProfile.objects.create(user=self.omar, status="approved", headline="Other teacher")
        self.course = f.course(staff=self.staff, owner=self.tom, slug="py", title="Python", category=category)
        self.other = f.course(staff=self.staff, owner=self.omar, slug="js", title="JavaScript")

    # ------------------------------------------------------------ helpers
    def buy(self, user, course):
        with tenant_context(user_id=user.id):
            order = shop.create_order(user=user, course_ids=[course.id], currency="GBP")["order"]
        with tenant_context(user_id=self.staff.id, staff=True):
            shop.fulfil_order(order_id=order.id, payment_intent=f"pi_{order.id}", amount_minor=order.total_minor,
                              currency="gbp")  # fmt: skip
        with tenant_context(user_id=user.id):
            return Enrollment.objects.get(user=user, course=course)

    def get(self, path, status=200):
        r = self.client.get(S + path)
        self.assertEqual(r.status_code, status, r.content)
        return r.json()

    def learn(self, enrollment):
        """Sara finishes the first lesson, passes the quiz and hands in the assignment."""
        course = self.course
        with tenant_context(user_id=self.sara.id):
            lectures = {
                lec.kind: lec for lec in course.live_version.lectures.select_related("quiz", "assignment")
            }
            learning.complete_lecture(enrollment=enrollment, lecture_key=lectures["video"].lecture_key)
            quiz = lectures["quiz"].quiz
            answers = {str(q.id): str(q.options.get(is_correct=True).id) for q in quiz.questions.all()}
            attempt = learning.submit_attempt(attempt=learning.start_attempt(enrollment=enrollment, quiz=quiz),
                                              answers=answers)  # fmt: skip
            self.assertTrue(attempt.passed)
            learning.submit_assignment(enrollment=enrollment, assignment=lectures["assignment"].assignment,
                                       text_body="My answer")  # fmt: skip
        return lectures

    # ------------------------------------------------------------ tests
    def test_course_rows_count_sections_lessons_and_sales(self, _s):
        self.buy(self.sara, self.course)
        self.client.force_login(self.tom)
        rows = {r["slug"]: r for r in self.get("/courses")}
        self.assertEqual(set(rows), {"py"})  # Omar's course is not Tom's
        row = rows["py"]
        self.assertEqual(
            (row["section_count"], row["lecture_count"]), (1, 4)
        )  # video, reading, quiz, assignment
        self.assertEqual(row["sales"], 1)
        self.assertEqual(row["category"], "Development")
        self.assertEqual(row["thumbnail_url"], "")
        self.assertGreater(row["earned_gbp_minor"], 0)

    def test_course_rows_stay_constant_in_queries(self, _s):
        self.client.force_login(self.tom)
        self.get("/courses")  # warm up
        with CaptureQueriesContext(connection) as before:
            self.get("/courses")
        f.course(staff=self.staff, owner=self.tom, slug="py2", title="Python 2")
        self.buy(self.sara, self.course)
        with CaptureQueriesContext(connection) as after:
            rows = self.get("/courses")
        self.assertEqual(len(rows), 2)
        self.assertEqual(len(after.captured_queries), len(before.captured_queries))

    def test_transactions_show_first_names_and_only_my_sales(self, _s):
        self.sara.full_name = "Sara Ahmed"
        self.sara.save(update_fields=["full_name"])
        self.buy(self.sara, self.course)
        self.buy(self.sara, self.other)  # Omar's sale
        self.client.force_login(self.tom)
        r = self.client.get(f"{S}/transactions")
        self.assertEqual(r.status_code, 200, r.content)
        page = r.json()
        self.assertEqual(len(page["items"]), 1)
        sale = page["items"][0]
        self.assertEqual((sale["kind"], sale["course_title"], sale["buyer"]), ("sale", "Python", "Sara"))
        self.assertGreater(sale["earned_gbp_minor"], 0)
        self.assertGreaterEqual(sale["sale_gbp_minor"], sale["earned_gbp_minor"])
        self.assertFalse(sale["available"])  # still inside the refund window
        self.assertIsNone(page["next_cursor"])
        self.assertNotIn(b"sara@", r.content)  # no email, no surname
        self.assertNotIn(b"Ahmed", r.content)
        self.get("/transactions?cursor=not-a-uuid", status=400)

    def test_transactions_page_with_a_cursor(self, _s):
        self.buy(self.sara, self.course)
        self.buy(User.objects.create_user("lina@learnhub.example.com", "x", full_name="Lina"), self.course)
        self.client.force_login(self.tom)
        first = self.get("/transactions?limit=1")
        self.assertEqual(first["items"][0]["buyer"], "Lina")  # newest first
        self.assertIsNotNone(first["next_cursor"])
        second = self.get(f"/transactions?limit=1&cursor={first['next_cursor']}")
        self.assertEqual(second["items"][0]["buyer"], "Sara")
        self.assertIsNone(second["next_cursor"])

    def test_dashboard_and_revenue_trends(self, _s):
        self.buy(self.sara, self.course)
        self.client.force_login(self.tom)
        d = self.get("/dashboard")
        self.assertEqual((d["sales_this_month"], d["new_students_this_month"]), (1, 1))
        self.assertEqual((d["sales_prev_period"], d["new_students_prev_period"]), (0, 0))
        self.assertGreater(d["earned_this_month_gbp_minor"], 0)
        self.assertEqual(d["earned_prev_period_gbp_minor"], 0)

        p = self.get("/revenue?days=30")["period"]
        self.assertEqual((p["days"], p["sales"], p["sales_prev"], p["refunds"]), (30, 1, 0, 0))
        self.assertEqual(p["earned"], d["earned_this_month_gbp_minor"])
        self.assertGreaterEqual(p["gross"], p["earned"])
        self.assertEqual(self.get("/revenue")["period"]["days"], 30)  # the default
        self.get("/revenue?days=12", status=400)

        self.client.force_login(self.omar)  # Omar sold nothing and has no learners
        d = self.get("/dashboard")
        self.assertEqual((d["sales_this_month"], d["new_students_this_month"], d["earned_this_month_gbp_minor"]),
                         (0, 0, 0))  # fmt: skip

    def test_activity_lists_my_courses_only(self, _s):
        self.sara.full_name = "Sara Ahmed"
        self.sara.save(update_fields=["full_name"])
        e = self.buy(self.sara, self.course)
        self.learn(e)
        self.buy(self.sara, self.other)
        self.client.force_login(self.tom)
        feed = self.get("/activity")
        self.assertEqual({a["kind"] for a in feed}, {"enrolment", "submission"})
        self.assertTrue(all(a["course_title"] == "Python" and a["who"] == "Sara" for a in feed))
        self.assertEqual(next(a for a in feed if a["kind"] == "submission")["title"], "Do it")

        self.client.force_login(self.omar)
        self.assertEqual({a["course_title"] for a in self.get("/activity")}, {"JavaScript"})

    def test_students_list_and_detail(self, _s):
        e = self.buy(self.sara, self.course)
        self.learn(e)
        self.client.force_login(self.tom)
        [row] = self.get(f"/courses/{self.course.id}/students")
        self.assertEqual(row["enrollment_id"], str(e.id))
        self.assertEqual(row["email"], self.sara.email)
        self.assertEqual((row["quizzes_passed"], row["quizzes_total"]), (1, 1))
        self.assertEqual((row["assignments_done"], row["assignments_total"]), (1, 1))
        self.assertEqual(row["certificate"], "not_yet")

        d = self.get(f"/courses/{self.course.id}/students/{e.id}")
        self.assertEqual((d["lessons_total"], d["quizzes_passed"], d["assignments_done"]), (4, 1, 1))
        self.assertGreaterEqual(d["lessons_done"], 1)
        [section] = d["sections"]
        self.assertEqual((section["title"], section["total"]), ("Start", 4))
        [quiz] = d["quizzes"]
        self.assertEqual(
            (quiz["title"], quiz["attempts"], quiz["passed"], quiz["best_pct"]), ("Check", 1, True, 100.0)
        )
        [task] = d["assignments"]
        self.assertEqual((task["title"], task["status"], task["attempts"]), ("Do it", "submitted", 1))
        self.assertLessEqual({"lesson", "quiz", "assignment"}, {r["kind"] for r in d["recent"]})
        self.assertEqual(d["certificate"], "not_yet")

    def test_finished_learner_has_a_certificate(self, _s):
        e = self.buy(self.sara, self.course)
        with tenant_context(user_id=self.sara.id):
            learning.complete_course(Enrollment.objects.select_related("course", "user").get(pk=e.pk))
        self.client.force_login(self.tom)
        [row] = self.get(f"/courses/{self.course.id}/students")
        self.assertEqual(row["certificate"], "issued")
        d = self.get(f"/courses/{self.course.id}/students/{e.id}")
        self.assertEqual(d["certificate"], "issued")
        self.assertIsNotNone(d["certificate_issued_at"])

    def test_other_instructor_cannot_see_my_learners(self, _s):
        e = self.buy(self.sara, self.course)
        mine = self.buy(self.sara, self.other)
        self.client.force_login(self.omar)
        self.get(f"/courses/{self.course.id}/students", status=404)
        self.get(f"/courses/{self.course.id}/students/{e.id}", status=404)
        # nor through his own course: the learner must be enrolled on THAT course
        self.get(f"/courses/{self.other.id}/students/{e.id}", status=404)
        self.get(f"/courses/{self.other.id}/students/{mine.id}")  # his own learner is fine
        self.assertEqual(self.get("/transactions")["items"][0]["course_title"], "JavaScript")
        self.assertEqual(len(self.get("/transactions")["items"]), 1)

    def test_students_list_stays_constant_in_queries(self, _s):
        self.buy(self.sara, self.course)
        path = f"{S}/courses/{self.course.id}/students"
        self.client.force_login(self.tom)
        self.client.get(path)  # warm up
        with CaptureQueriesContext(connection) as before:
            self.client.get(path)
        for i in range(3):
            learner = User.objects.create_user(f"l{i}@learnhub.example.com", "x", full_name=f"Learner {i}")
            self.learn_quickly(self.buy(learner, self.course), learner)
        with CaptureQueriesContext(connection) as after:
            r = self.client.get(path)
        self.assertEqual(len(r.json()), 4)
        self.assertEqual(len(after.captured_queries), len(before.captured_queries))

    def learn_quickly(self, enrollment, user):
        with tenant_context(user_id=user.id):
            lec = self.course.live_version.lectures.get(kind="video")
            learning.complete_lecture(enrollment=enrollment, lecture_key=lec.lecture_key)
