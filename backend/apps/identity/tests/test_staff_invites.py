"""M29 (docs/milestones/M29-people-and-staff-invites.md): People > Staff and staff invitations.

Acceptance: an invited person accepts and lands in their main area with exactly the invited
roles; no invite without people.invite; nobody gives more than they hold; revoked, expired and
someone else's links are refused; suspend removes staff access at once and reactivate restores
the same roles; the data migration adds the new codes and roles and renames Admin.
"""

import importlib
import re
from datetime import timedelta
from types import SimpleNamespace

from allauth.account.models import EmailAddress
from django.apps import apps as django_apps
from django.core import mail
from django.db import connection, transaction
from django.utils import timezone

from apps.identity.models import StaffInvite, StaffProfile, StaffRole, StaffRoleAssignment, User
from apps.platform import services as platform
from core.staff_perms import DEFAULT_ROLES
from core.tenancy import tenant_context
from core.tests import factories as f
from core.tests.base import SchemaTransactionTestCase

API = "/api/v1/console/people"
ACCEPT = "/api/v1/identity/staff-invites"
ROLES = {name: perms for name, _, perms in DEFAULT_ROLES}


class StaffInvitesTest(SchemaTransactionTestCase):
    def setUp(self):
        self.admin, *_ = f.users()  # holds every permission (the Super admin role)
        with tenant_context(staff=True):
            self.super = StaffRole.objects.get(name="Super admin")
            self.tutor, _ = StaffRole.objects.get_or_create(
                name="Tutor", defaults={"permissions": ROLES["Tutor"]}
            )
            self.people, _ = StaffRole.objects.get_or_create(
                name="People manager", defaults={"permissions": ROLES["People manager"]}
            )

    # ---------------------------------------------------------------- helpers
    def staff_with(self, email: str, *roles: StaffRole) -> User:
        user = User.objects.create_user(email, "x", is_staff=True, full_name=email.split("@")[0])
        with tenant_context(staff=True):
            for r in roles:
                StaffRoleAssignment.objects.create(user=user, role=r)
        return user

    def learner(self, email: str, *, verified: bool = True) -> User:
        user = User.objects.create_user(email, "x", full_name="New Person")
        EmailAddress.objects.create(user=user, email=email, verified=verified, primary=True)
        return user

    def invite(self, emails, roles, area="teaching", **extra):
        body = {"emails": emails, "role_ids": [str(r.id) for r in roles], "main_area": area, **extra}
        return self.client.post(f"{API}/staff/invites", data=body, content_type="application/json")

    def token(self) -> str:
        return re.search(r"/staff/invite/(\S+)", mail.outbox[-1].body).group(1)

    def accept(self, token):
        return self.client.post(f"{ACCEPT}/accept", data={"token": token}, content_type="application/json")

    # ---------------------------------------------------------------- the happy path
    def test_invited_person_accepts_and_lands_in_their_main_area_with_exactly_those_roles(self):
        self.client.force_login(self.admin)
        r = self.invite(["new.tutor@learnhub.example.com"], [self.tutor], job_title="Tutor, Level 3")
        self.assertEqual(r.status_code, 200, r.content)
        token = self.token()
        self.assertEqual(
            self.client.get(f"{API}/staff/invites").json()[0]["email"], "new.tutor@learnhub.example.com"
        )

        preview = self.client.get(f"{ACCEPT}/preview", {"token": token})
        self.assertEqual(preview.status_code, 200)
        self.assertEqual(preview.json()["roles"], ["Tutor"])
        self.assertEqual(preview.json()["main_area"], "teaching")

        person = self.learner("new.tutor@learnhub.example.com")
        self.client.force_login(person)
        r = self.accept(token)
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json(), {"main_area": "teaching"})
        person.refresh_from_db()
        self.assertTrue(person.is_staff)
        with tenant_context(staff=True):
            held = set(StaffRoleAssignment.objects.filter(user=person).values_list("role__name", flat=True))
            self.assertEqual(StaffProfile.objects.get(user=person).job_title, "Tutor, Level 3")
        self.assertEqual(held, {"Tutor"})
        me = self.client.get("/api/v1/identity/me").json()
        self.assertEqual(me["staff_main_area"], "teaching")
        self.assertEqual(set(me["staff_permissions"]), set(ROLES["Tutor"]))
        # used once
        self.assertEqual(self.accept(token).status_code, 404)

    def test_several_emails_at_once(self):
        self.client.force_login(self.admin)
        r = self.invite(["a@learnhub.example.com", "B@learnhub.example.com, "], [self.tutor])
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(
            {i["email"] for i in r.json()["invites"]}, {"a@learnhub.example.com", "b@learnhub.example.com"}
        )
        self.assertEqual(len(mail.outbox), 2)

    # ---------------------------------------------------------------- who may invite and give what
    def test_without_people_invite_nobody_invites(self):
        with tenant_context(staff=True):
            finance = StaffRole.objects.create(
                name="Money only", permissions=["finance.view", "finance.manage"]
            )
        self.client.force_login(self.staff_with("money@learnhub.example.com", finance))
        self.assertEqual(self.invite(["x@learnhub.example.com"], [self.tutor]).status_code, 403)
        self.assertEqual(self.client.get(f"{API}/staff").status_code, 403)

    def test_a_people_manager_cannot_give_super_admin(self):
        self.client.force_login(self.staff_with("pm@learnhub.example.com", self.people))
        r = self.invite(["x@learnhub.example.com"], [self.super], area="people")
        self.assertEqual(r.status_code, 403, r.content)
        self.assertEqual(r.json()["code"], "beyond_own_access")
        # a role inside their own access is fine
        with tenant_context(staff=True):
            viewer = StaffRole.objects.create(name="People viewer", permissions=["people.view"])
        self.assertEqual(self.invite(["x@learnhub.example.com"], [viewer], area="people").status_code, 200)
        options = {r["name"]: r["givable"] for r in self.client.get(f"{API}/staff/options").json()["roles"]}
        self.assertFalse(options["Super admin"])
        self.assertTrue(options["People viewer"])

    def test_the_main_area_must_be_one_the_roles_open(self):
        self.client.force_login(self.admin)
        r = self.invite(["x@learnhub.example.com"], [self.tutor], area="finance")
        self.assertEqual(r.status_code, 400)
        self.assertEqual(r.json()["code"], "area_not_opened")

    def test_existing_staff_cannot_be_invited(self):
        self.client.force_login(self.admin)
        r = self.invite([self.admin.email], [self.tutor])
        self.assertEqual(r.json()["code"], "already_staff")

    # ---------------------------------------------------------------- refused links
    def test_a_revoked_link_is_refused(self):
        self.client.force_login(self.admin)
        invite_id = self.invite(["gone@learnhub.example.com"], [self.tutor]).json()["invites"][0]["id"]
        token = self.token()
        self.assertEqual(self.client.post(f"{API}/staff/invites/{invite_id}/cancel").status_code, 200)
        self.client.force_login(self.learner("gone@learnhub.example.com"))
        self.assertEqual(self.accept(token).status_code, 404)
        self.assertEqual(self.client.get(f"{ACCEPT}/preview", {"token": token}).status_code, 404)

    def test_an_expired_link_is_refused(self):
        self.client.force_login(self.admin)
        self.invite(["late@learnhub.example.com"], [self.tutor])
        token = self.token()
        with tenant_context(staff=True):
            StaffInvite.objects.update(expires_at=timezone.now() - timedelta(minutes=1))
        self.client.force_login(self.learner("late@learnhub.example.com"))
        r = self.accept(token)
        self.assertEqual(r.status_code, 404)
        self.assertEqual(r.json()["code"], "invite_expired")

    def test_a_tampered_link_is_refused(self):
        self.client.force_login(self.learner("x@learnhub.example.com"))
        self.assertEqual(self.accept("not-a-real-token-at-all").status_code, 404)

    def test_another_account_cannot_accept_someone_elses_invite(self):
        self.client.force_login(self.admin)
        self.invite(["meant@learnhub.example.com"], [self.tutor])
        token = self.token()
        self.client.force_login(self.learner("someone.else@learnhub.example.com"))
        r = self.accept(token)
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.json()["code"], "wrong_account")

    def test_an_unverified_address_cannot_accept_while_verification_is_required(self):
        with tenant_context(staff=True):
            platform.set_setting(key="security.require_email_verification", value=True, by=self.admin)
        self.client.force_login(self.admin)
        self.invite(["unverified@learnhub.example.com"], [self.tutor])
        token = self.token()
        self.client.force_login(self.learner("unverified@learnhub.example.com", verified=False))
        r = self.accept(token)
        self.assertEqual(r.status_code, 403)
        self.assertEqual(r.json()["code"], "email_not_verified")

    # ---------------------------------------------------------------- suspend and reactivate
    def test_suspend_removes_staff_access_and_reactivate_restores_the_same_roles(self):
        tutor = self.staff_with("teach@learnhub.example.com", self.tutor)
        self.client.force_login(tutor)
        self.assertEqual(self.client.get("/api/v1/console/program-teaching").status_code, 200)

        self.client.force_login(self.admin)
        r = self.client.post(f"{API}/staff/{tutor.id}/suspend")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["status"], "suspended")
        self.client.force_login(tutor)
        self.assertEqual(self.client.get("/api/v1/console/program-teaching").status_code, 403)
        self.assertEqual(self.client.get("/api/v1/identity/me").json()["staff_permissions"], [])

        self.client.force_login(self.admin)
        listed = self.client.get(f"{API}/staff", {"status": "suspended"}).json()["items"]
        self.assertEqual([m["email"] for m in listed], [tutor.email])
        self.assertEqual(self.client.post(f"{API}/staff/{tutor.id}/reactivate").status_code, 200)
        self.client.force_login(tutor)
        self.assertEqual(self.client.get("/api/v1/console/program-teaching").status_code, 200)
        with tenant_context(staff=True):
            held = list(StaffRoleAssignment.objects.filter(user=tutor).values_list("role__name", flat=True))
        self.assertEqual(held, ["Tutor"])

    def test_nobody_suspends_themselves(self):
        self.client.force_login(self.admin)
        r = self.client.post(f"{API}/staff/{self.admin.id}/suspend")
        self.assertEqual(r.json()["code"], "self")

    def test_suspending_the_last_role_manager_is_refused(self):
        """A superuser (break-glass, no role) can't suspend the only staff member who manages
        roles: the provider would be locked out of its own staff roles."""
        root = User.objects.create_user("root@learnhub.example.com", "x", is_staff=True, is_superuser=True)
        with tenant_context(staff=True):  # the People manager role also manages roles: keep only one holder
            StaffRoleAssignment.objects.exclude(user=self.admin).filter(
                role__permissions__contains=["roles.manage"]
            ).delete()
        self.client.force_login(root)
        r = self.client.post(f"{API}/staff/{self.admin.id}/suspend")
        self.assertEqual(r.status_code, 400, r.content)
        self.assertEqual(r.json()["code"], "last_manager")
        self.admin.refresh_from_db()
        self.assertTrue(self.admin.is_staff)  # nothing changed

    def test_a_people_manager_cannot_suspend_a_super_admin(self):
        pm = self.staff_with("pm2@learnhub.example.com", self.people)
        self.client.force_login(pm)
        r = self.client.post(f"{API}/staff/{self.admin.id}/suspend")
        self.assertEqual(r.status_code, 403)

    # ---------------------------------------------------------------- edit
    def test_edit_roles_and_main_area(self):
        tutor = self.staff_with("edit@learnhub.example.com", self.tutor)
        with tenant_context(staff=True):
            support = StaffRole.objects.create(name="Desk", permissions=["support.manage"])
        self.client.force_login(self.admin)
        body = {
            "role_ids": [str(self.tutor.id), str(support.id)],
            "main_area": "support",
            "job_title": "Desk lead",
        }
        r = self.client.patch(f"{API}/staff/{tutor.id}", data=body, content_type="application/json")
        self.assertEqual(r.status_code, 200, r.content)
        self.assertEqual(r.json()["main_area"], "support")
        self.assertEqual(set(r.json()["areas"]), {"teaching", "support"})
        # taking away the role that opened the main area clears it (they land in their first area)
        body = {"role_ids": [str(self.tutor.id)]}
        r = self.client.patch(f"{API}/staff/{tutor.id}", data=body, content_type="application/json")
        self.assertEqual(r.json()["main_area"], "")

    def test_overview_cards_follow_permissions(self):
        self.client.force_login(self.admin)
        d = self.client.get(f"{API}/overview").json()
        self.assertTrue(
            all(d[k] is not None for k in ("staff", "roles", "learners", "instructors", "companies"))
        )
        with tenant_context(staff=True):
            viewer = StaffRole.objects.create(name="Viewer", permissions=["people.view"])
        self.client.force_login(self.staff_with("viewer@learnhub.example.com", viewer))
        d = self.client.get(f"{API}/overview").json()
        self.assertIsNone(d["staff"])
        self.assertIsNone(d["companies"])
        self.assertIsNotNone(d["learners"])

    # ---------------------------------------------------------------- reviewer findings (M29)
    def test_a_people_manager_cannot_escalate_through_the_roles_page(self):
        pm = self.staff_with("pm3@learnhub.example.com", self.people)
        self.client.force_login(pm)
        j = "application/json"
        # widen their own role, build an all-powerful role, join or empty Super admin: all refused
        r = self.client.patch(
            f"/api/v1/console/roles/{self.people.id}",
            data={"permissions": ROLES["People manager"] + ["settings.manage"]},
            content_type=j,
        )
        self.assertEqual(r.status_code, 403)
        r = self.client.post(
            "/api/v1/console/roles",
            data={"name": "Everything", "permissions": ROLES["Super admin"]},
            content_type=j,
        )
        self.assertEqual(r.status_code, 403)
        r = self.client.post(
            f"/api/v1/console/roles/{self.super.id}/members", data={"email": pm.email}, content_type=j
        )
        self.assertEqual(r.status_code, 403)
        r = self.client.delete(f"/api/v1/console/roles/{self.super.id}/members/{self.admin.id}")
        self.assertEqual(r.status_code, 403)
        # a role inside their own access is still theirs to make
        r = self.client.post(
            "/api/v1/console/roles", data={"name": "Viewers", "permissions": ["people.view"]}, content_type=j
        )
        self.assertEqual(r.status_code, 200)

    def test_a_suspended_admin_keeps_the_staff_account_guards(self):
        other = self.staff_with("other2@learnhub.example.com", self.super)
        self.client.force_login(other)
        self.assertEqual(self.client.post(f"{API}/staff/{self.admin.id}/suspend").status_code, 200)
        with tenant_context(staff=True):
            people_only = StaffRole.objects.create(
                name="People only", permissions=["people.view", "people.manage"]
            )
        self.client.force_login(self.staff_with("pplonly@learnhub.example.com", people_only))
        r = self.client.patch(
            f"{API}/accounts/{self.admin.id}",
            data={"email": "mine@learnhub.example.com"},
            content_type="application/json",
        )
        self.assertEqual(r.status_code, 403)
        students = self.client.get(f"{API}/students", {"q": self.admin.email}).json()["items"]
        self.assertEqual(students, [])
        self.assertEqual(
            self.client.post(
                f"{API}/accounts/{self.admin.id}/suspend",
                data={"reason": "test"},
                content_type="application/json",
            ).json()["code"],
            "staff",
        )

    def test_only_a_superuser_edits_a_superuser(self):
        root = User.objects.create_user("root2@learnhub.example.com", "x", is_staff=True, is_superuser=True)
        self.client.force_login(self.staff_with("pm4@learnhub.example.com", self.people))
        r = self.client.patch(
            f"{API}/staff/{root.id}", data={"job_title": "x"}, content_type="application/json"
        )
        self.assertEqual(r.status_code, 403)

    def test_an_invitation_from_someone_since_suspended_no_longer_works(self):
        sender = self.staff_with("sender@learnhub.example.com", self.super)
        self.client.force_login(sender)
        self.invite(["late.joiner@learnhub.example.com"], [self.tutor])
        token = self.token()
        self.client.force_login(self.admin)
        self.assertEqual(self.client.post(f"{API}/staff/{sender.id}/suspend").status_code, 200)
        self.client.force_login(self.learner("late.joiner@learnhub.example.com"))
        self.assertEqual(self.accept(token).status_code, 404)


class PeopleManagerMigrationTest(SchemaTransactionTestCase):
    def test_adds_codes_and_the_people_manager_and_renames_admin(self):
        with tenant_context(staff=True):
            StaffRole.objects.filter(name__in=["Super admin", "People manager"]).delete()
            admin = StaffRole.objects.create(name="Admin", permissions=["roles.manage"], is_system=True)
            tutor = StaffRole.objects.create(name="Tutor (mig)", permissions=["groups.teach"])
        migration = importlib.import_module("apps.identity.migrations.0011_people_manager_role")
        for _ in range(2):  # running twice changes nothing more
            with transaction.atomic():
                migration.forward(
                    django_apps, SimpleNamespace(connection=connection, execute=connection.cursor().execute)
                )
        with tenant_context(staff=True):
            admin.refresh_from_db()
            tutor.refresh_from_db()
            pm = StaffRole.objects.get(name="People manager")
        self.assertEqual(admin.name, "Super admin")
        self.assertEqual(admin.permissions, ["roles.manage", "people.invite", "inclusion.view"])
        self.assertEqual(tutor.permissions, ["groups.teach"])
        self.assertIn("people.invite", pm.permissions)
        self.assertTrue(pm.is_system)


class DefaultAreaTest(SchemaTransactionTestCase):
    def test_each_default_role_lands_in_its_real_job(self):
        """Without a chosen main area: a side door (companies.manage opening Curriculum's live
        training, people.view opening People) never decides the landing."""
        from core.staff_perms import default_area

        want = {
            "Super admin": "curriculum",
            "People manager": "people",
            "Curriculum designer": "curriculum",
            "Cohort manager": "curriculum",
            "Tutor": "teaching",
            "Finance": "finance",
            "Support": "support",
            "Company accounts": "people",
        }
        self.assertEqual({name: default_area(perms) for name, _, perms in DEFAULT_ROLES}, want)
