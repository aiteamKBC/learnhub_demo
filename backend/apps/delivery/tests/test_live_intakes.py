"""M37 (live intakes plan): the intake's booking window and minimum, Announce (once, public only,
staff permission), who is told (interest list, recorded learners, company admins: once each),
what the public sees (announced public intakes only, even without groups; cards show the
recorded offer), the interest list (same answer for a known email, no duplicates, consent,
unsubscribe), the retention job and the business notice (only the company's programmes)."""

from datetime import timedelta
from unittest import mock

from django.core import mail
from django.core.cache import cache
from django.utils import timezone

from apps.catalog.models import Course
from apps.corporate.tests.test_program_seats import SeatBase
from apps.delivery import services
from apps.delivery.models import Cohort, IntakeInterest
from apps.engagement.models import Notification
from apps.identity.models import User
from apps.learning import services as learning
from apps.learning.models import Enrollment
from apps.org import services as org_services
from apps.org.models import OrgMember
from core.tenancy import tenant_context


class IntakeBase(SeatBase):
    """SeatBase gives a published programme (live and recorded offers), one cohort ("Spring",
    next Monday) with two groups, Olive (company owner), Mia and five employees. Spring starts
    unannounced here."""

    announce_spring = False

    def setUp(self):
        super().setUp()
        cache.clear()  # the public sign-up is rate-limited per address
        with tenant_context(staff=True):
            program = Course.objects.get(pk=self.pid)
        self.slug = program.slug
        self.start = timezone.localdate() + timedelta(days=7 - timezone.localdate().weekday())

    def new_cohort(self, name, **extra):
        self.as_(self.staff)
        body = {"name": name, "start_date": (self.start + timedelta(days=28)).isoformat(), **extra}
        return self.call("post", f"/console/programs/{self.pid}/cohorts", body)

    def announce(self, cohort_id):
        self.as_(self.staff)
        return self.call("post", f"/console/program-cohorts/{cohort_id}/announce")

    def told(self, user, kind="intake_announced"):
        with tenant_context(staff=True):
            return Notification.objects.filter(user=user, kind=kind).count()

    def public_intakes(self):
        self.client.logout()
        return self.ok("get", f"/catalog/courses/{self.slug}?currency=GBP")["intakes"]


class IntakeSettingsTest(IntakeBase):
    def test_date_rules(self):
        start = self.start + timedelta(days=28)
        bad = [
            ({"booking_opens_on": (start - timedelta(days=5)).isoformat(),
              "booking_closes_on": (start - timedelta(days=10)).isoformat()}, "bad_booking_window"),
            ({"booking_closes_on": (start + timedelta(days=1)).isoformat()}, "bad_booking_window"),
            ({"booking_opens_on": (start + timedelta(days=1)).isoformat()}, "bad_booking_window"),
            ({"capacity": 5, "min_learners": 6}, "bad_minimum"),
            ({"slot_deadline": (start + timedelta(days=1)).isoformat()}, "bad_slot_deadline"),
        ]  # fmt: skip
        for i, (extra, code) in enumerate(bad):
            r = self.new_cohort(f"Bad {i}", **extra)
            self.assertEqual(r.status_code, 400, extra)
            self.assertEqual(self.code(r), code, extra)
        self.assertEqual(self.new_cohort("Zero", min_learners=0).status_code, 422)

        ok = self.new_cohort(
            "Summer", capacity=12, min_learners=6,
            booking_opens_on=timezone.localdate().isoformat(),
            booking_closes_on=(start - timedelta(days=7)).isoformat(),
        )  # fmt: skip
        self.assertEqual(ok.status_code, 200, ok.content)
        cid = ok.json()["id"]
        detail = self.ok("get", f"/console/program-cohorts/{cid}")
        self.assertEqual(
            (detail["min_learners"], detail["booking_open"], detail["announced_at"]), (6, True, None)
        )
        self.assertEqual(detail["booking_closes_on"], (start - timedelta(days=7)).isoformat())

        # a patch is checked against the stored values too, and null clears a field
        r = self.call(
            "patch",
            f"/console/program-cohorts/{cid}",
            {"booking_closes_on": (start + timedelta(days=3)).isoformat()},
        )
        self.assertEqual(self.code(r), "bad_booking_window")
        self.assertEqual(
            self.code(self.call("patch", f"/console/program-cohorts/{cid}", {"capacity": 4})), "bad_minimum"
        )
        self.ok("patch", f"/console/program-cohorts/{cid}", {"booking_opens_on": None, "min_learners": None})
        detail = self.ok("get", f"/console/program-cohorts/{cid}")
        self.assertEqual((detail["booking_opens_on"], detail["min_learners"]), (None, None))

    def test_staff_permissions(self):
        cid = self.new_cohort("Autumn").json()["id"]
        plain = User.objects.create_user("pat@learnhub.example.com", "x", is_staff=True)
        for who in (self.tutor, plain):  # no cohorts.manage
            self.as_(who)
            for method, path, body in (
                (
                    "post",
                    f"/console/programs/{self.pid}/cohorts",
                    {"name": "X", "start_date": self.start.isoformat()},
                ),
                ("patch", f"/console/program-cohorts/{cid}", {"min_learners": 3}),
                ("post", f"/console/program-cohorts/{cid}/announce", None),
                ("get", f"/console/program-cohorts/{cid}/announce-audience", None),
            ):
                self.assertEqual(self.call(method, path, body).status_code, 403, (who.email, path))
        # a learner can't reach the console at all
        self.as_(self.sara)
        self.assertIn(self.call("post", f"/console/program-cohorts/{cid}/announce").status_code, (401, 403))
        with tenant_context(staff=True):
            self.assertIsNone(Cohort.objects.get(pk=cid).announced_at)


class AnnounceTest(IntakeBase):
    def test_announce_only_once_and_only_public_open_intakes(self):
        r = self.announce(self.cohort)
        self.assertEqual(r.status_code, 200, r.content)
        self.assertIsNotNone(r.json()["announced_at"])
        self.assertEqual(self.code(self.announce(self.cohort)), "already_announced")
        detail = self.ok("get", f"/console/program-cohorts/{self.cohort}")
        self.assertEqual(detail["announced_by_name"], self.staff.full_name or self.staff.email)
        from apps.platform.models import AuditLog

        with tenant_context(staff=True):
            self.assertTrue(
                AuditLog.objects.filter(action="cohort.announce", target_id=str(self.cohort)).exists()
            )

        # a private intake is never announced
        private = self.new_cohort("Acme only").json()["id"]
        org = self.active_company()
        with tenant_context(staff=True):
            Cohort.objects.filter(pk=private).update(private_org=org)
        self.assertEqual(self.code(self.announce(private)), "private_intake")
        # nor one that is cancelled or running
        for status in ("cancelled", "running"):
            cid = self.new_cohort(f"Gone {status}").json()["id"]
            with tenant_context(staff=True):
                Cohort.objects.filter(pk=cid).update(status=status)
            self.assertEqual(self.code(self.announce(cid)), "cohort_not_open")

    def test_announcement_reaches_each_group_exactly_once(self):
        # the interest list: an address with no account, and Sara (signed in)
        self.client.logout()
        self.ok(
            "post",
            f"/catalog/programs/{self.pid}/interest",
            {"email": "Visitor@Example.com", "consent": True},
        )
        self.as_(self.sara)
        self.ok("post", f"/catalog/programs/{self.pid}/interest", {})
        # a recorded learner (personal, not in an intake) and a learner in another company only
        with tenant_context(staff=True):
            program = Course.objects.get(pk=self.pid)
            learning.enrol(user=self.omar, course=program, source=Enrollment.Source.PURCHASE)
        # a company that paid for recorded seats on the programme: its owner is told
        self.active_company()
        self.buy([{"offer_id": self.rec_m1, "seats": 1}])
        # someone in two groups (on the interest list and a recorded learner) hears once
        with tenant_context(staff=True):
            learning.enrol(user=self.sara, course=program, source=Enrollment.Source.PURCHASE)

        self.as_(self.staff)
        audience = self.ok("get", f"/console/program-cohorts/{self.cohort}/announce-audience")
        self.assertEqual(audience, {"interest": 2, "learners": 2, "company_admins": 1})

        mail.outbox.clear()
        with mock.patch("apps.delivery.tasks.announce_intake_task.delay") as queued:
            self.assertEqual(self.announce(self.cohort).status_code, 200)
        queued.assert_called_once_with(self.cohort)
        with tenant_context(staff=True):
            done = services.tell_intake_announced(self.cohort)
        self.assertEqual(
            done, {"interest_notified": 1, "interest_emailed": 1, "learners": 1, "company_admins": 1}
        )
        for user in (self.sara, self.omar, self.owner):
            self.assertEqual(self.told(user), 1, user.email)
        self.assertEqual(self.told(self.emps[0]), 0)  # a company learner isn't a buyer
        with tenant_context(staff=True):
            n = Notification.objects.get(user=self.owner, kind="intake_announced")
            self.assertEqual(n.url, "/business")
            self.assertEqual(
                Notification.objects.get(user=self.omar, kind="intake_announced").url, f"/courses/{self.slug}"
            )
            row = IntakeInterest.objects.get(email="visitor@example.com")
        self.assertEqual(str(row.last_told_cohort_id), self.cohort)
        self.assertIsNotNone(row.last_told_at)
        to_visitor = [m for m in mail.outbox if m.to == ["visitor@example.com"]]
        self.assertEqual(len(to_visitor), 1)
        self.assertIn(f"/interest/unsubscribe?token={row.unsubscribe_token}", to_visitor[0].body)
        self.assertIn(f"/courses/{self.slug}", to_visitor[0].body)

        # a retried job tells nobody twice
        before = len(mail.outbox)
        with tenant_context(staff=True):
            again = services.tell_intake_announced(self.cohort)
        self.assertEqual(
            again, {"interest_notified": 0, "interest_emailed": 0, "learners": 0, "company_admins": 0}
        )
        self.assertEqual(len(mail.outbox), before)
        for user in (self.sara, self.omar, self.owner):
            self.assertEqual(self.told(user), 1, user.email)
        # an account on the interest list is told how to leave it; others are not
        with tenant_context(staff=True):
            bodies = dict(Notification.objects.filter(kind="intake_announced").values_list("user_id", "body"))
        self.assertIn("Stop telling me", bodies[self.sara.id])
        self.assertNotIn("Stop telling me", bodies[self.omar.id])

    def test_changing_dates_after_announcing_tells_the_people_booked(self):
        self.ok("post", f"/console/program-groups/{self.g1}/members", {"emails": [self.omar.email]})
        later = (self.start + timedelta(days=7)).isoformat()
        self.ok("patch", f"/console/program-cohorts/{self.cohort}", {"start_date": later})
        self.assertEqual(self.told(self.omar, "intake_dates_changed"), 0)  # not announced yet
        with mock.patch("apps.delivery.tasks.announce_intake_task.delay"):
            self.announce(self.cohort)
        self.ok("patch", f"/console/program-cohorts/{self.cohort}", {"booking_closes_on": later})
        self.assertEqual(self.told(self.omar, "intake_dates_changed"), 1)
        # once per intake and day; a change to anything else tells nobody
        self.ok("patch", f"/console/program-cohorts/{self.cohort}", {"booking_closes_on": None})
        self.ok("patch", f"/console/program-cohorts/{self.cohort}", {"min_learners": 2})
        self.assertEqual(self.told(self.omar, "intake_dates_changed"), 1)
        self.assertEqual(self.told(self.sara, "intake_dates_changed"), 0)


class PublicIntakesTest(IntakeBase):
    def test_private_and_unannounced_intakes_are_never_public(self):
        self.assertEqual(self.public_intakes(), [])  # the cohort exists but isn't announced
        private = self.new_cohort("Acme only").json()["id"]
        no_groups = self.new_cohort(
            "Winter", booking_closes_on=(self.start + timedelta(days=20)).isoformat()
        ).json()["id"]
        org = self.active_company()
        with tenant_context(staff=True):  # even announced, a private intake stays hidden
            Cohort.objects.filter(pk=private).update(private_org=org, announced_at=timezone.now())
        with mock.patch("apps.delivery.tasks.announce_intake_task.delay"):
            self.announce(self.cohort)
            self.announce(no_groups)
        found = {i["id"]: i for i in self.public_intakes()}
        self.assertEqual(set(found), {self.cohort, no_groups})
        spring, winter = found[self.cohort], found[no_groups]
        self.assertEqual(
            (spring["has_groups"], spring["booking_open"], spring["places_left"]), (True, True, 7)
        )
        self.assertEqual({g["weekday"] for g in spring["groups"]}, {2, 3})
        self.assertTrue(all(g["tutor_name"] is None for g in spring["groups"]))  # no tutor set (Q-L2)
        self.assertEqual((winter["has_groups"], winter["groups"], winter["places_left"]), (False, [], None))

        # a group's tutor is shown by name
        self.as_(self.staff)
        self.ok("patch", f"/console/program-groups/{self.g1}", {"tutor_id": str(self.tutor.id)})
        found = {i["id"]: i for i in self.public_intakes()}
        self.assertIn("Tia Tutor", [g["tutor_name"] for g in found[self.cohort]["groups"]])

        # booking not open yet: listed, but checkout refuses
        with tenant_context(staff=True):  # opens tomorrow, whatever day of the week today is
            Cohort.objects.filter(pk=self.cohort).update(
                booking_opens_on=timezone.localdate() + timedelta(days=1)
            )
        found = {i["id"]: i for i in self.public_intakes()}
        self.assertFalse(found[self.cohort]["booking_open"])
        self.as_(self.sara)
        with mock.patch("apps.commerce.gateway.create_checkout_session"):
            r = self.call("post", "/commerce/programs/checkout",
                          {"offer_id": self.live, "currency": "GBP", "cohort_id": self.cohort})  # fmt: skip
        self.assertEqual(self.code(r), "booking_closed")

    def test_cards_show_the_recorded_offer_only(self):
        self.client.logout()
        card = next(c for c in self.ok("get", "/catalog/courses?limit=60")["items"] if c["id"] == self.pid)
        self.assertTrue(card["price_from"])  # the recorded module offer
        self.assertFalse(card["live_only"])
        # live only: no price on the card, "Dates coming soon" until an intake is announced
        self.as_(self.staff)
        self.ok("patch", f"/console/program-offers/{self.rec_m1}", {"is_active": False})
        self.client.logout()
        card = next(c for c in self.ok("get", "/catalog/courses?limit=60")["items"] if c["id"] == self.pid)
        self.assertEqual((card["live_only"], card["price"], card["next_intake_on"]), (True, None, None))
        with mock.patch("apps.delivery.tasks.announce_intake_task.delay"):
            self.announce(self.cohort)
        self.client.logout()
        card = next(c for c in self.ok("get", "/catalog/courses?limit=60")["items"] if c["id"] == self.pid)
        self.assertEqual(card["next_intake_on"], self.start.isoformat())


class InterestListTest(IntakeBase):
    def rows(self, **filters):
        with tenant_context(staff=True):
            return list(IntakeInterest.objects.filter(program_id=self.pid, **filters))

    def test_sign_up_gives_the_same_answer_and_never_duplicates(self):
        self.client.logout()
        path = f"/catalog/programs/{self.pid}/interest"
        r = self.call("post", path, {"email": "visitor@example.com"})
        self.assertEqual(self.code(r), "consent_required")
        self.assertEqual(
            self.code(self.call("post", path, {"email": "not an email", "consent": True})), "bad_email"
        )
        first = self.ok("post", path, {"email": "Visitor@example.com", "consent": True})
        again = self.ok("post", path, {"email": "visitor@EXAMPLE.com", "consent": True})
        self.assertEqual(first, again)
        self.assertEqual(len(self.rows()), 1)
        self.assertEqual(self.rows()[0].email, "visitor@example.com")

        # signed in: one click, the account's email; an earlier email-only row becomes theirs
        cache.clear()  # five sign-ups a minute from one address: start the signed-in part afresh
        visitor = User.objects.create_user("visitor@example.com", "x")
        self.as_(visitor)
        self.assertEqual(self.ok("post", path, {}), first)
        rows = self.rows()
        self.assertEqual((len(rows), rows[0].user_id), (1, visitor.id))

        # the list is staff-only: a signed-in request can't read it
        self.as_(self.sara)
        self.ok("post", path, {})
        with tenant_context(user_id=self.sara.id):
            self.assertEqual(IntakeInterest.objects.count(), 0)
        # an unknown programme is a 404, not a hint
        self.assertEqual(
            self.call(
                "post", "/catalog/programs/00000000-0000-0000-0000-000000000000/interest", {}
            ).status_code,
            404,
        )

    def test_unsubscribe(self):
        self.client.logout()
        self.ok(
            "post", f"/catalog/programs/{self.pid}/interest", {"email": "leave@example.com", "consent": True}
        )
        token = self.rows()[0].unsubscribe_token
        path = f"/catalog/interest/unsubscribe?token={token}"
        looked = self.ok("get", path)  # looking changes nothing (mail scanners open links)
        self.assertEqual(looked["found"], True)
        self.assertEqual(len(self.rows()), 1)
        self.assertEqual(self.ok("post", path), {"found": True, "program_title": looked["program_title"]})
        self.assertEqual(self.rows(), [])
        self.assertEqual(self.ok("post", path)["found"], False)  # already used
        self.assertEqual(self.ok("get", "/catalog/interest/unsubscribe?token=nope")["found"], False)

    def test_retention_job_removes_rows_24_months_after_the_last_email(self):
        now = timezone.now()
        old, recent = now - timedelta(days=services.INTEREST_KEEP_DAYS + 1), now - timedelta(days=30)
        with tenant_context(staff=True):
            program = Course.objects.get(pk=self.pid)
            for i, (created, told) in enumerate([(old, None), (old, old), (old, recent), (recent, None)]):
                row = IntakeInterest.objects.create(program=program, email=f"p{i}@example.com", consent_at=created,
                                                    unsubscribe_token=f"tok-{i}", last_told_at=told)  # fmt: skip
                IntakeInterest.objects.filter(pk=row.pk).update(created_at=created)
        from apps.delivery.tasks import prune_intake_interest

        self.assertEqual(prune_intake_interest(), 2)
        self.assertEqual(sorted(r.email for r in self.rows()), ["p2@example.com", "p3@example.com"])


class BusinessNoticeTest(IntakeBase):
    def test_only_the_companys_programmes(self):
        with mock.patch("apps.delivery.tasks.announce_intake_task.delay"):
            self.announce(self.cohort)
        # a second programme with an announced intake that this company never bought
        pid2, v2, _ = self.build_program((1,))
        self.publish(pid2, v2)
        other = self.ok(
            "post",
            f"/console/programs/{pid2}/cohorts",
            {"name": "Other", "start_date": self.start.isoformat()},
        )["id"]
        with mock.patch("apps.delivery.tasks.announce_intake_task.delay"):
            self.announce(other)

        self.active_company()
        self.as_(self.owner)
        self.assertEqual(
            self.org_ok("get", "/org/upcoming-intakes"),
            {"items": [], "can_book": True, "has_programmes": False},
        )
        self.buy([{"offer_id": self.rec_m1, "seats": 1}])
        found = self.org_ok("get", "/org/upcoming-intakes")
        self.assertEqual(
            [(i["program_id"], i["cohort_id"]) for i in found["items"]], [(self.pid, self.cohort)]
        )
        self.assertEqual(found["items"][0]["program_slug"], self.slug)
        self.assertTrue(found["has_programmes"])

        # another company that bought nothing sees nothing; a learner can't ask
        boss = User.objects.create_user("bo@other.example.com", "x")
        self.as_(boss)
        with tenant_context(staff=True):
            org2 = org_services.create_organization(name="Other Co", slug="other-co", owner=boss)
            OrgMember.objects.create(org=org2, user=self.emps[4], role="learner", joined_at=timezone.now())
        self.assertEqual(self.org_ok("get", "/org/upcoming-intakes", org=org2.id)["items"], [])
        self.as_(self.emps[4])
        self.assertEqual(self.org_call("get", "/org/upcoming-intakes", org=org2.id).status_code, 403)
        # a manager sees the dates but can't book
        self.as_(self.mia)
        self.assertFalse(self.org_ok("get", "/org/upcoming-intakes")["can_book"])


class InterestListConsoleTest(IntakeBase):
    def test_staff_see_and_export_the_list(self):
        self.client.logout()
        for i in range(3):
            self.ok(
                "post",
                f"/catalog/programs/{self.pid}/interest",
                {"email": f"p{i}@example.com", "consent": True},
            )
        self.as_(self.sara)
        self.ok("post", f"/catalog/programs/{self.pid}/interest", {})

        # cohort managers only (emails are personal data)
        for who in (self.tutor, self.sara):
            self.as_(who)
            for path in (
                f"/console/programs/{self.pid}/interest",
                f"/console/programs/{self.pid}/interest/export.csv",
            ):
                self.assertIn(self.call("get", path).status_code, (401, 403), (who.email, path))

        self.as_(self.staff)
        first = self.ok("get", f"/console/programs/{self.pid}/interest?limit=3")
        self.assertEqual((first["total"], len(first["items"])), (4, 3))
        self.assertEqual(first["items"][0]["email"], self.sara.email.lower())  # newest first
        self.assertEqual(first["items"][0]["name"], self.sara.full_name or None)
        rest = self.ok("get", f"/console/programs/{self.pid}/interest?limit=3&cursor={first['next_cursor']}")
        self.assertEqual((len(rest["items"]), rest["next_cursor"]), (1, None))
        self.assertEqual(rest["items"][0]["email"], "p0@example.com")

        r = self.call("get", f"/console/programs/{self.pid}/interest/export.csv")
        self.assertEqual(r.status_code, 200)
        self.assertEqual(r["Content-Type"], "text/csv; charset=utf-8")
        lines = r.content.decode().strip().splitlines()
        self.assertEqual(lines[0], "Email,Name,Signed up,Last told")
        self.assertEqual(len(lines), 5)
        from apps.platform.models import AuditLog

        with tenant_context(staff=True):
            log = AuditLog.objects.get(action="intake_interest.export", target_id=str(self.pid))
        self.assertEqual(log.data, {"rows": 4})
        self.assertEqual(
            self.call("get", "/console/programs/00000000-0000-0000-0000-000000000000/interest").status_code,
            404,
        )


class ReviewFixesTest(IntakeBase):
    """The M37 review: throttling, retries, erasure, leaving the list, announced means bookable
    for companies, dates changed for company learners, and a fixed query count."""

    def quiet_announce(self, cohort_id):
        with mock.patch("apps.delivery.tasks.announce_intake_task.delay"):
            r = self.announce(cohort_id)
        self.assertEqual(r.status_code, 200, r.content)

    def add_group(self, cohort_id, name="A1"):
        self.as_(self.staff)
        return self.ok("post", f"/console/program-cohorts/{cohort_id}/groups",
                       {"name": name, "weekday": 2, "capacity": 5})["id"]  # fmt: skip

    def test_a_page_load_never_uses_up_the_sign_up_limit(self):
        self.client.logout()
        for _ in range(8):  # the general limit (120 a minute) and the sign-up limit are separate
            self.ok("get", f"/catalog/courses/{self.slug}?currency=GBP")
        path = f"/catalog/programs/{self.pid}/interest"
        for i in range(5):
            self.ok("post", path, {"email": f"v{i}@example.com", "consent": True})
        self.assertEqual(
            self.call("post", path, {"email": "v9@example.com", "consent": True}).status_code, 429
        )

    def test_a_failed_email_is_sent_again_on_retry_and_nobody_twice(self):
        from django.core.mail import get_connection as real_connection

        self.client.logout()
        for address in ("a@example.com", "b@example.com"):
            self.ok("post", f"/catalog/programs/{self.pid}/interest", {"email": address, "consent": True})
        self.quiet_announce(self.cohort)

        class Flaky:  # the mail server refuses b@example.com once
            def __init__(self):
                self.inner = real_connection()

            def open(self):
                return self.inner.open()

            def close(self):
                return self.inner.close()

            def send_messages(self, messages):
                if messages[0].to == ["b@example.com"]:
                    raise OSError("mail server down")
                return self.inner.send_messages(messages)

        mail.outbox.clear()
        with mock.patch("apps.delivery.services.get_connection", return_value=Flaky()):
            with self.assertRaises(services.IntakeMailNotSent):
                services.tell_intake_announced(self.cohort)
        self.assertEqual([m.to for m in mail.outbox], [["a@example.com"]])
        with tenant_context(staff=True):
            told = dict(IntakeInterest.objects.values_list("email", "last_told_cohort_id"))
        self.assertEqual((str(told["a@example.com"]), told["b@example.com"]), (self.cohort, None))

        again = services.tell_intake_announced(self.cohort)  # the Celery retry
        self.assertEqual(again["interest_emailed"], 1)
        self.assertEqual(sorted(m.to[0] for m in mail.outbox), ["a@example.com", "b@example.com"])
        services.tell_intake_announced(self.cohort)
        self.assertEqual(len(mail.outbox), 2)

    def test_erasure_removes_the_persons_interest_rows(self):
        from apps.identity import services as identity

        self.client.logout()
        path = f"/catalog/programs/{self.pid}/interest"
        self.ok("post", path, {"email": self.sara.email.upper(), "consent": True})
        self.ok("post", path, {"email": "someone@example.com", "consent": True})
        with tenant_context(staff=True):
            identity.anonymize(user=User.objects.get(pk=self.sara.pk))
            left = list(IntakeInterest.objects.values_list("email", flat=True))
        self.assertEqual(left, ["someone@example.com"])

    def test_an_account_leaves_the_list_from_the_programme_page(self):
        path = f"/catalog/programs/{self.pid}/interest"
        self.client.logout()
        self.assertIn(self.call("get", f"{path}/me").status_code, (401, 403))
        self.assertIn(self.call("delete", path).status_code, (401, 403))
        self.as_(self.sara)
        self.assertFalse(self.ok("get", f"{path}/me")["on_list"])
        self.ok("post", path, {})
        self.assertTrue(self.ok("get", f"{path}/me")["on_list"])
        self.ok("delete", path)
        self.assertFalse(self.ok("get", f"{path}/me")["on_list"])
        with tenant_context(staff=True):
            self.assertFalse(IntakeInterest.objects.exists())

    def test_companies_book_announced_intakes_and_their_own_private_one(self):
        autumn = self.new_cohort("Autumn").json()["id"]
        self.add_group(autumn)
        theirs = self.new_cohort("Other Co only").json()["id"]
        self.add_group(theirs)
        ours = self.new_cohort("Acme only").json()["id"]
        self.add_group(ours)
        self.quiet_announce(self.cohort)
        org = self.active_company()
        boss = User.objects.create_user("bo@other.example.com", "x")
        with tenant_context(staff=True):
            org2 = org_services.create_organization(name="Other Co", slug="other-co", owner=boss)
            Cohort.objects.filter(pk=theirs).update(private_org=org2)
            Cohort.objects.filter(pk=ours).update(private_org=org)

        self.as_(self.owner)
        program = next(p for p in self.org_ok("get", "/corporate/program-seats/catalogue")["programs"]
                       if p["id"] == self.pid)  # fmt: skip
        self.assertEqual({i["id"] for i in program["intakes"]}, {self.cohort, ours})
        for cohort in (autumn, theirs):  # unannounced, or another company's
            r = self.org_call("put", "/corporate/program-seats/draft",
                              {"lines": [{"offer_id": self.live, "cohort_id": cohort, "seats": 2}]})  # fmt: skip
            self.assertEqual(self.code(r), "intake_closed")
        self.org_ok("put", "/corporate/program-seats/draft",
                    {"lines": [{"offer_id": self.live, "cohort_id": ours, "seats": 2}]})  # fmt: skip

    def test_company_seats_respect_the_booking_window(self):
        self.quiet_announce(self.cohort)
        self.active_company()
        self.as_(self.owner)
        line = {"offer_id": self.live, "cohort_id": self.cohort, "seats": 2}
        self.org_ok("put", "/corporate/program-seats/draft", {"lines": [line]})
        tomorrow = timezone.localdate() + timedelta(days=1)
        with tenant_context(staff=True):  # booking now opens tomorrow
            Cohort.objects.filter(pk=self.cohort).update(booking_opens_on=tomorrow)
        self.assertEqual(self.code(self.checkout()), "booking_closed")
        r = self.org_call("put", "/corporate/program-seats/draft", {"lines": [line]})
        self.assertEqual(self.code(r), "booking_closed")
        # a line already in the company's draft keeps its intake even if it is no longer announced
        with tenant_context(staff=True):
            Cohort.objects.filter(pk=self.cohort).update(booking_opens_on=None, announced_at=None)
        self.org_ok("put", "/corporate/program-seats/draft", {"lines": [line]})
        self.assertEqual(self.checkout().status_code, 200)

    def test_changed_dates_reach_company_seat_learners(self):
        self.quiet_announce(self.cohort)
        self.active_company()
        lines = self.buy([{"offer_id": self.live, "cohort_id": self.cohort, "seats": 2}])
        self.as_(self.owner)
        r = self.org_call("post", "/corporate/program-seats/allocate",
                          {"line_id": lines[(self.live, self.cohort)], "user_id": str(self.emps[0].id)})  # fmt: skip
        self.assertEqual(r.status_code, 200, r.content)
        self.as_(self.staff)
        later = (self.start + timedelta(days=7)).isoformat()
        self.ok("patch", f"/console/program-cohorts/{self.cohort}", {"start_date": later})
        self.assertEqual(self.told(self.emps[0], "intake_dates_changed"), 1)
        self.assertEqual(self.told(self.emps[1], "intake_dates_changed"), 0)

    def test_upcoming_intakes_is_a_fixed_number_of_queries(self):
        from django.db import connection
        from django.test.utils import CaptureQueriesContext

        from apps.corporate.program_seats import upcoming_intakes

        self.quiet_announce(self.cohort)
        self.active_company()
        self.buy([{"offer_id": self.rec_m1, "seats": 1}])

        def measure():
            with tenant_context(staff=True), CaptureQueriesContext(connection) as ctx:
                found = upcoming_intakes(self.org_id)
            return len(ctx.captured_queries), found

        before, found = measure()
        self.assertEqual(len(found["items"]), 1)
        # a second programme, also bought, with its own announced intake
        self.as_(self.staff)
        pid2, v2, _ = self.build_program((1,))
        self.publish(pid2, v2)
        other = self.ok("post", f"/console/programs/{pid2}/cohorts",
                        {"name": "Other", "start_date": self.start.isoformat()})["id"]  # fmt: skip
        self.add_group(other)
        self.quiet_announce(other)
        self.as_(self.staff)
        rec2 = self.ok("post", f"/console/programs/{pid2}/offers",
                       {"mode": "recorded", "tier_id": str(self.tier.id)})["id"]  # fmt: skip
        self.buy([{"offer_id": rec2, "seats": 2}])
        after, found = measure()
        self.assertEqual(len(found["items"]), 2)
        self.assertEqual(after, before)
