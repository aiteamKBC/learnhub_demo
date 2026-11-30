"""M24: the organisation setup wizard (decisions W1 to W14, docs/milestones/M24-*.md).
The company step's details and domain, inviting the team with seats (held, then claimed),
top-ups with no minimum at today's price, leavers, asking to join by email domain, the checklist
and the billing customer. Stripe and the invite email are replaced at their boundaries."""

import uuid
from unittest import mock

from allauth.account.models import EmailAddress

from apps.corporate.models import ProgramSeatAllocation, ProgramSeatHold
from apps.identity.models import User
from apps.learning.models import Enrollment
from apps.org.models import Invite, JoinRequest, Organization, OrgBranding, OrgMember, OrgUnit
from core.errors import ServiceError
from core.tenancy import tenant_context

from .test_program_seats import SeatBase, fake_session

SEATS = "/corporate/program-seats"


class WizardBase(SeatBase):
    def setUp(self):
        super().setUp()
        self.tokens = {}

    def capture(self, email, org_name, inviter, token):
        self.tokens[email] = token

    def invite(self, rows):
        with mock.patch("apps.org.tasks.send_invite_task.delay", side_effect=self.capture):
            return self.org_call("post", f"{SEATS}/invite-team", {"rows": rows})

    def line(self, line_id):
        found = self.org_ok("get", f"{SEATS}/orders")["items"]
        return next(ln for o in found for ln in o["lines"] if ln["id"] == line_id)

    def user(self, email, verified=True):
        u = User.objects.create_user(email, "x", full_name=email.split("@")[0].title())
        EmailAddress.objects.create(user=u, email=email, verified=verified, primary=True)
        return u


class SignupDetailsTest(WizardBase):
    def test_company_step_saves_details_domain_and_branding(self):
        self.as_(self.owner)
        r = self.client.post(f"/api/v1{SEATS}/signup", {
            "name": "Acme Ltd", "currency": "GBP", "legal_name": "Acme Trading Ltd", "vat_number": "gb 123 456 789",
            "billing_address": {"line1": "1 High St", "city": "Leeds", "postal_code": "LS1 1AA", "country": "gb"},
            "size_band": "11-50", "sector": "Construction", "logo_url": "https://cdn.example.com/acme.png",
            "primary_color": "#123ABC",
        }, content_type="application/json")  # fmt: skip
        self.assertEqual(r.status_code, 200, r.content)
        with tenant_context(staff=True):
            org = Organization.objects.get(pk=r.json()["org_id"])
            brand = OrgBranding.objects.get(org=org)
        self.assertEqual((org.legal_name, org.vat_number, org.size_band, org.sector, org.email_domain),
                         ("Acme Trading Ltd", "GB123456789", "11-50", "Construction", "acme.example.com"))  # fmt: skip
        self.assertEqual(org.billing_address["country"], "GB")
        self.assertEqual(
            (brand.logo_url, brand.primary_color), ("https://cdn.example.com/acme.png", "#123ABC")
        )

    def test_webmail_never_becomes_a_domain_and_bad_values_are_refused(self):
        gmail = User.objects.create_user("sam@gmail.com", "x")
        self.as_(gmail)
        body = {"name": "Sam Co", "currency": "GBP"}
        r = self.client.post(f"/api/v1{SEATS}/signup", body, content_type="application/json")
        with tenant_context(staff=True):
            self.assertEqual(Organization.objects.get(pk=r.json()["org_id"]).email_domain, "")
        other = User.objects.create_user("kim@kim.example.com", "x")
        self.as_(other)
        for extra, code in (({"size_band": "huge"}, "bad_size"), ({"primary_color": "red"}, "bad_color"),
                            ({"logo_url": "http://x.example.com/l.png"}, "bad_logo")):  # fmt: skip
            r = self.client.post(f"/api/v1{SEATS}/signup", {**body, **extra}, content_type="application/json")
            self.assertEqual(self.code(r), code)


class OpenSignupTest(WizardBase):
    """M26: the company opens at once; sites, departments and the Breathe HR key are optional."""

    def signup(self, **extra):
        r = self.client.post(f"/api/v1{SEATS}/signup", {"name": "Openco", "currency": "GBP", **extra},
                             content_type="application/json")  # fmt: skip
        self.assertEqual(r.status_code, 200, r.content)
        self.org_id = r.json()["org_id"]
        return r.json()

    def test_signup_opens_the_workspace_with_sites_and_departments(self):
        self.as_(self.owner)
        out = self.signup(sites=["Leeds", " leeds ", "York", ""], departments=["Care", "<b>Kitchen</b>"])
        self.assertEqual(
            (out["onboarding_state"], out["hr_connected"], out["hr_error"]), ("active", False, None)
        )
        self.assertEqual(self.ok("get", "/identity/me")["memberships"][0]["onboarding_state"], "active")
        self.assertEqual(self.org_call("get", "/org/people").status_code, 200)  # nothing is locked
        with tenant_context(staff=True):
            units = sorted(OrgUnit.objects.filter(org_id=self.org_id, depth=1).values_list("kind", "name"))
        self.assertEqual(
            units, [("department", "Care"), ("department", "Kitchen"), ("site", "Leeds"), ("site", "York")]
        )
        self.assertEqual(self.code(self.call("post", f"{SEATS}/signup", {"name": "Bad", "sites": ["x" * 161]})),
                         "bad_unit")  # fmt: skip

    def test_the_same_signup_sent_twice_makes_one_company(self):
        self.as_(self.owner)
        conn = mock.Mock(id=uuid.uuid4(), external_account_id="4242")
        with mock.patch("apps.integrations.services.connect", return_value=conn) as connect,                 mock.patch("apps.integrations.services.queue_sync"):  # fmt: skip
            first = self.signup(hr_api_key="key-123")["org_id"]
            again = self.signup(name="openco", hr_api_key="key-123")["org_id"]  # a double click
        self.assertEqual(first, again)
        self.assertEqual(connect.call_count, 1)  # the repeat doesn't connect Breathe HR again
        with tenant_context(staff=True):
            owned = OrgMember.objects.filter(
                user=self.owner, role="owner", org__name__iexact="openco"
            ).count()
        self.assertEqual(owned, 1)
        # a different name is a second company on purpose
        self.assertNotEqual(self.signup(name="Second Co")["org_id"], first)

    def test_hr_key_connects_or_reports_without_losing_the_company(self):
        self.as_(self.owner)
        conn = mock.Mock(id=uuid.uuid4(), external_account_id="4242")
        with mock.patch("apps.integrations.services.connect", return_value=conn) as connect,              mock.patch("apps.integrations.services.queue_sync") as sync:  # fmt: skip
            out = self.signup(hr_api_key="key-123", hr_environment="sandbox")
        self.assertEqual((out["hr_connected"], out["hr_error"]), (True, None))
        self.assertEqual(connect.call_args.kwargs["environment"], "sandbox")
        sync.assert_called_once()
        other = User.objects.create_user("ola@ola.example.com", "x")
        self.as_(other)
        refused = ServiceError("bad_key", "Breathe HR didn't accept that key.")
        with mock.patch("apps.integrations.services.connect", side_effect=refused):
            out = self.signup(hr_api_key="wrong")
        self.assertEqual((out["onboarding_state"], out["hr_connected"], out["hr_error"]),
                         ("active", False, "Breathe HR didn't accept that key."))  # fmt: skip

    def test_a_company_left_in_the_old_setup_opens_on_the_next_visit(self):
        self.as_(self.owner)
        self.signup()
        with tenant_context(staff=True):
            Organization.objects.filter(pk=self.org_id).update(onboarding_state="awaiting_payment")
        r = self.org_call("get", "/org/people")
        self.assertEqual((r.status_code, self.code(r)), (403, "workspace_locked"))
        self.assertEqual(self.org_ok("post", f"{SEATS}/open")["onboarding_state"], "active")
        self.assertEqual(self.org_ok("post", f"{SEATS}/open")["onboarding_state"], "active")  # twice is fine
        self.assertEqual(self.org_call("get", "/org/people").status_code, 200)
        self.as_(self.emps[0])  # someone of another company can't open it
        self.assertEqual(self.org_call("post", f"{SEATS}/open").status_code, 403)


class InviteTeamTest(WizardBase):
    def setUp(self):
        super().setUp()
        self.active_company()
        self.m1_line = self.buy([{"offer_id": self.rec_m1, "seats": 2}])[(self.rec_m1, None)]

    def test_held_seats_are_claimed_on_accept(self):
        e1 = self.emps[0]
        r = self.invite([{"email": "New.One@Acme.example.com", "line_id": self.m1_line},
                         {"email": e1.email, "line_id": self.m1_line},
                         {"email": "plain@acme.example.com"}])  # fmt: skip
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual([x["result"] for x in r.json()["results"]], ["invited", "seat_given", "invited"])
        line = self.line(self.m1_line)
        self.assertEqual((line["used"], line["held"]), (2, 1))  # one given, one held
        # the line is full now: the next seat is refused before anything is written
        r = self.invite([{"email": "third@acme.example.com", "line_id": self.m1_line}])
        self.assertEqual(self.code(r), "no_seats_left")
        self.assertEqual(r.json()["error"]["details"]["left"], 0)
        with tenant_context(staff=True):
            self.assertFalse(Invite.objects.filter(email="third@acme.example.com").exists())

        # accepting the invite gives the held seat: a company enrolment on that module
        newbie = self.user("new.one@acme.example.com")
        self.as_(newbie)
        r = self.client.post(f"/api/v1/org/invitations/{self.tokens['new.one@acme.example.com']}/accept")
        self.assertEqual(r.status_code, 200, r.content)
        with tenant_context(staff=True):
            e = Enrollment.objects.get(user=newbie, course_id=self.pid, org_id=self.org_id)
            hold = ProgramSeatHold.objects.get(email="new.one@acme.example.com")
        self.assertEqual((e.scope, e.status), ("modules", "active"))
        self.assertIsNotNone(hold.claimed_at)
        self.as_(self.owner)
        line = self.line(self.m1_line)
        self.assertEqual((line["used"], line["held"]), (2, 0))

    def test_rows_are_checked_first_and_revoking_frees_the_seat(self):
        for rows, code in (([{"email": "not-an-email"}], "bad_email"),
                           ([{"email": "a@acme.example.com"}, {"email": "A@acme.example.com"}], "duplicate_email")):  # fmt: skip
            self.assertEqual(self.code(self.invite(rows)), code)
        self.invite([{"email": "x@acme.example.com", "line_id": self.m1_line},
                     {"email": "y@acme.example.com", "line_id": self.m1_line}])  # fmt: skip
        self.assertEqual(self.line(self.m1_line)["held"], 2)
        with tenant_context(staff=True):
            inv = Invite.objects.get(email="x@acme.example.com")
        self.org_ok("delete", f"/org/invites/{inv.id}")
        self.assertEqual(self.line(self.m1_line)["held"], 1)
        # inviting the same person again (from Invitations, or the list again) keeps their seat
        with mock.patch("apps.org.tasks.send_invite_task.delay"):
            self.org_ok("post", "/org/invites", {"email": "y@acme.example.com", "role": "learner"})
        self.assertEqual(self.line(self.m1_line)["held"], 1)
        r = self.invite([{"email": "y@acme.example.com", "line_id": self.m1_line}])
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(self.line(self.m1_line)["held"], 1)
        with tenant_context(staff=True):
            hold = ProgramSeatHold.objects.get(email="y@acme.example.com", released_at__isnull=True)
            self.assertIsNone(hold.invite.revoked_at)
        # a manager can't invite with seats (owners and admins only, W13)
        self.as_(self.mia)
        self.assertEqual(self.invite([{"email": "z@acme.example.com"}]).status_code, 403)


class TopUpTest(WizardBase):
    def test_top_up_has_no_minimum_and_uses_todays_price(self):
        self.active_company()
        m1_line = self.buy([{"offer_id": self.rec_m1, "seats": 2}])[(self.rec_m1, None)]
        # a first purchase still needs the program's minimum
        self.assertEqual(
            self.code(self.org_call("put", f"{SEATS}/draft",
                                    {"lines": [{"offer_id": self.live, "cohort_id": self.cohort, "seats": 1}]})),
            "bad_seats",
        )  # fmt: skip
        self.org_call("put", f"{SEATS}/draft", {"lines": [{"offer_id": self.rec_m1, "seats": 2}]})
        with mock.patch("apps.commerce.gateway.create_checkout_session", side_effect=fake_session):
            r = self.org_call("post", f"{SEATS}/lines/{m1_line}/top-up", {"seats": 1})
        self.assertEqual(self.code(r), "order_open")  # never replaces an order being built
        with tenant_context(staff=True):
            from apps.corporate.models import ProgramSeatOrder

            ProgramSeatOrder.objects.filter(org_id=self.org_id, status="draft").delete()
        with mock.patch("apps.commerce.gateway.create_checkout_session", side_effect=fake_session), \
             mock.patch("apps.commerce.gateway.expire_checkout_session"):  # fmt: skip
            r = self.org_call("post", f"{SEATS}/lines/{m1_line}/top-up", {"seats": 1})
        self.assertEqual(r.status_code, 200, r.content)
        draft = self.org_ok("get", f"{SEATS}/setup")["draft"]
        price = next(o["unit_minor"] for p in self.org_ok("get", f"{SEATS}/catalogue")["programs"]
                     for o in p["offers"] if o["id"] == self.rec_m1)  # fmt: skip
        self.assertEqual((draft["status"], draft["lines"][0]["seats"], draft["lines"][0]["unit_minor"]),
                         ("pending", 1, price))  # fmt: skip
        self.session_event(draft["id"], eid="evt_topup")
        lines = [ln for o in self.org_ok("get", f"{SEATS}/orders")["items"] for ln in o["lines"]]
        self.assertEqual(sum(ln["seats"] for ln in lines if ln["offer_id"] == self.rec_m1), 3)


class LeaverTest(WizardBase):
    def test_unstarted_seat_returns_started_seat_stays(self):
        self.active_company()
        m1_line = self.buy([{"offer_id": self.rec_m1, "seats": 2}])[(self.rec_m1, None)]
        e1, e2 = self.emps[:2]
        for u in (e1, e2):
            self.org_ok("post", f"{SEATS}/allocate", {"line_id": m1_line, "user_id": str(u.id)})
        with tenant_context(staff=True):
            Enrollment.objects.filter(user=e2, org_id=self.org_id).update(progress_pct=10)
            members = {m.user_id: m.id for m in OrgMember.objects.filter(org_id=self.org_id)}
        for u in (e1, e2):
            self.org_ok("delete", f"/org/people/{members[u.id]}")
        with tenant_context(staff=True):
            status = dict(
                ProgramSeatAllocation.objects.filter(line_id=m1_line).values_list("user_id", "status")
            )
        self.assertEqual((status[e1.id], status[e2.id]), ("released", "active"))
        self.assertEqual(self.line(m1_line)["used"], 1)


class DomainJoinTest(WizardBase):
    def setUp(self):
        super().setUp()
        org = self.active_company()
        with tenant_context(staff=True):
            Organization.objects.filter(pk=org.id).update(email_domain="acme.example.com")

    def test_ask_and_approve(self):
        zed = self.user("zed@acme.example.com")
        self.as_(zed)
        opts = self.client.get("/api/v1/org/join-options").json()
        self.assertEqual([(o["name"], o["requested"]) for o in opts], [("Acme", False)])
        r = self.client.post(
            "/api/v1/org/join-requests", {"org_id": str(self.org_id)}, content_type="application/json"
        )
        self.assertEqual(r.status_code, 200, r.content)
        self.assertTrue(self.client.get("/api/v1/org/join-options").json()[0]["requested"])

        self.as_(self.owner)
        pending = self.org_ok("get", "/org/join-requests")
        self.assertEqual([p["email"] for p in pending], ["zed@acme.example.com"])
        self.org_ok("post", f"/org/join-requests/{pending[0]['id']}/decide", {"approve": True})
        with tenant_context(staff=True):
            m = OrgMember.objects.get(org_id=self.org_id, user=zed)
            self.assertEqual(m.role, "learner")
            self.assertFalse(
                ProgramSeatAllocation.objects.filter(user=zed).exists()
            )  # joining is free, no seat
        self.as_(zed)
        self.assertEqual(self.client.get("/api/v1/org/join-options").json(), [])

    def test_only_verified_work_emails_on_the_domain(self):
        for email, verified in (("una@acme.example.com", False), ("ola@other.example.com", True)):
            u = self.user(email, verified=verified)
            self.as_(u)
            self.assertEqual(self.client.get("/api/v1/org/join-options").json(), [])
            r = self.client.post("/api/v1/org/join-requests", {"org_id": str(self.org_id)},
                                 content_type="application/json")  # fmt: skip
            self.assertIn(r.status_code, (403, 404))
        with tenant_context(staff=True):
            self.assertFalse(JoinRequest.objects.exists())
            Organization.objects.filter(pk=self.org_id).update(domain_join=False)
        self.as_(self.user("vic@acme.example.com"))
        self.assertEqual(self.client.get("/api/v1/org/join-options").json(), [])

    def test_decline(self):
        yan = self.user("yan@acme.example.com")
        self.as_(yan)
        self.client.post(
            "/api/v1/org/join-requests", {"org_id": str(self.org_id)}, content_type="application/json"
        )
        self.as_(self.owner)
        rid = self.org_ok("get", "/org/join-requests")[0]["id"]
        self.org_ok("post", f"/org/join-requests/{rid}/decide", {"approve": False})
        self.assertEqual(
            self.org_call("post", f"/org/join-requests/{rid}/decide", {"approve": True}).status_code, 404
        )
        with tenant_context(staff=True):
            self.assertFalse(OrgMember.objects.filter(org_id=self.org_id, user=yan).exists())
        # asking again within a week returns the "no" and doesn't bother the admins again
        self.as_(yan)
        with mock.patch("apps.engagement.notify.notify") as told:
            r = self.client.post(
                "/api/v1/org/join-requests", {"org_id": str(self.org_id)}, content_type="application/json"
            )
        self.assertEqual(r.status_code, 200, r.content)
        told.assert_not_called()
        with tenant_context(staff=True):
            self.assertEqual(JoinRequest.objects.filter(user=yan).count(), 1)

    def test_approval_respects_the_member_limit(self):
        with tenant_context(staff=True):
            people = OrgMember.objects.filter(org_id=self.org_id, removed_at__isnull=True).count()
            Organization.objects.filter(pk=self.org_id).update(seat_limit=people)
        self.as_(self.user("wes@acme.example.com"))
        self.client.post(
            "/api/v1/org/join-requests", {"org_id": str(self.org_id)}, content_type="application/json"
        )
        self.as_(self.owner)
        rid = self.org_ok("get", "/org/join-requests")[0]["id"]
        r = self.org_call("post", f"/org/join-requests/{rid}/decide", {"approve": True})
        self.assertEqual(self.code(r), "no_seats")
        self.assertEqual(len(self.org_ok("get", "/org/join-requests")), 1)  # still waiting


class ChecklistAndCustomerTest(WizardBase):
    def test_checklist_follows_the_data(self):
        self.active_company()
        items = {i["key"]: i["done"] for i in self.org_ok("get", f"{SEATS}/checklist")["items"]}
        self.assertNotIn("seats", items)  # nothing bought yet, so no seats to give
        self.assertFalse(items["buy"])  # M26: the first order comes from the Marketplace
        self.buy([{"offer_id": self.rec_m1, "seats": 2}])
        items = {i["key"]: i["done"] for i in self.org_ok("get", f"{SEATS}/checklist")["items"]}
        self.assertTrue(items["buy"])
        self.assertTrue(items["invite"])  # the team is already there
        self.assertEqual((items["seats"], items["branding"], items["units"], items["training"]),
                         (False, False, True, False))  # fmt: skip

    def test_billing_details_make_one_stripe_customer(self):
        org = self.active_company()
        with tenant_context(staff=True):
            Organization.objects.filter(pk=org.id).update(legal_name="Acme Trading Ltd", vat_number="GB1",
                                                          billing_address={"city": "Leeds", "country": "GB"})  # fmt: skip
        self.org_call("put", f"{SEATS}/draft", {"lines": [{"offer_id": self.rec_m1, "seats": 2}]})
        with mock.patch("apps.commerce.gateway.create_customer", return_value="cus_acme") as made, \
             mock.patch("apps.commerce.gateway.update_customer") as updated, \
             mock.patch("apps.commerce.gateway.create_checkout_session", side_effect=fake_session) as session, \
             mock.patch("apps.commerce.gateway.expire_checkout_session"):  # fmt: skip
            self.assertEqual(self.org_call("post", f"{SEATS}/draft/checkout").status_code, 200)
            # an edit keeps the one customer (the Team plan and quotes share it) and updates it
            self.org_ok("patch", f"{SEATS}/profile", {"legal_name": "Acme Group Ltd"})
            self.assertEqual(self.org_call("post", f"{SEATS}/draft/checkout").status_code, 200)
        self.assertEqual(made.call_count, 1)
        self.assertEqual(made.call_args.kwargs["name"], "Acme Trading Ltd")
        self.assertEqual(updated.call_args_list[0].kwargs["vat_number"], "GB1")
        self.assertEqual((updated.call_args.kwargs["customer"], updated.call_args.kwargs["name"]),
                         ("cus_acme", "Acme Group Ltd"))  # fmt: skip
        self.assertEqual(session.call_args.kwargs["customer"], "cus_acme")
        with tenant_context(staff=True):
            self.assertEqual(Organization.objects.get(pk=org.id).stripe_customer_id, "cus_acme")
