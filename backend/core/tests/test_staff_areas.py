"""M28 (docs/milestones/M28-areas-foundation.md, plan R11): every staff area is refused on the
server to anyone whose roles don't open it, not only hidden from their menu.

Each probe is one read endpoint of an area's pages, with the permission codes its guard accepts.
For every default role (core.staff_perms.DEFAULT_ROLES) a probe answers 200 when the role holds one
of those codes and 403 otherwise. The frontend's areas (frontend/src/lib/area-entry.ts) let a
person in on the same codes, so a page they can see never answers 403 and a page they can't see
never answers 200.
"""

from apps.catalog.models import Course
from apps.identity.models import StaffRole, StaffRoleAssignment, User
from core.staff_perms import DEFAULT_ROLES
from core.tenancy import tenant_context
from core.tests import factories as f
from core.tests.base import SchemaTransactionTestCase

API = "/api/v1/console"
STUDIO = "/api/v1/studio"
ROLES = {name: set(perms) for name, _, perms in DEFAULT_ROLES}

# (area, path, codes the guard accepts)
PROBES = [
    ("curriculum", "/programs", {"programs.build", "cohorts.manage"}),
    ("curriculum", "/courses", {"courses.manage"}),
    ("curriculum", "/seat-swaps", {"seats.approve_swap"}),
    # M30: Home is open to everyone who enters Curriculum; the hub to builders and cohort managers
    (
        "curriculum",
        "/curriculum/home",
        {"programs.build", "cohorts.manage", "courses.manage", "seats.approve_swap", "companies.manage"},
    ),
    ("curriculum", "/curriculum/catalogue", {"programs.build", "cohorts.manage", "courses.manage"}),
    # M31: the Delivery hub; learner names (placement) for cohort managers only
    (
        "curriculum",
        "/delivery/overview",
        {"programs.build", "cohorts.manage", "seats.approve_swap", "companies.manage"},
    ),
    ("curriculum", "/delivery/groups", {"programs.build", "cohorts.manage"}),
    ("curriculum", "/delivery/cohorts", {"programs.build", "cohorts.manage"}),
    ("curriculum", "/delivery/placement", {"cohorts.manage"}),
    # M33: the Library; the bank for builders of programmes or courses, week templates for programmes
    ("curriculum", "/library/overview", {"programs.build", "cohorts.manage", "courses.manage"}),
    ("curriculum", "/library/questions", {"programs.build", "courses.manage"}),
    ("curriculum", "/library/week-templates", {"programs.build"}),
    # M34: the Quality hub; reports for reports.view, published content as the catalogue
    (
        "curriculum",
        "/quality/overview",
        {"programs.build", "cohorts.manage", "courses.manage", "reports.view"},
    ),
    ("curriculum", "/quality/ksb-coverage", {"programs.build", "cohorts.manage"}),
    ("curriculum", "/quality/content", {"programs.build", "cohorts.manage", "courses.manage"}),
    ("curriculum", "/quality/reports/cohorts", {"reports.view"}),
    ("curriculum", "/quality/checks", {"programs.build", "cohorts.manage"}),
    # cohort managers may read the teaching list too; their menu shows Hours and Workshops in Curriculum
    ("teaching", "/program-teaching", {"groups.teach", "cohorts.manage"}),
    ("teaching", "/teaching/today", {"groups.teach"}),  # M32
    ("teaching", "/teaching/marking", {"groups.teach"}),
    ("people", "/instructors", {"people.view"}),
    ("people", "/companies", {"companies.manage"}),
    ("people", "/roles", {"roles.manage"}),
    ("people", "/people/staff", {"people.invite", "roles.manage"}),  # M29
    ("people", "/people/overview", {"people.view", "people.invite", "roles.manage", "companies.manage"}),
    ("finance", "/sales/overview", {"finance.view"}),
    ("finance", "/payouts/overview", {"payouts.manage"}),
    # M35: the Finance overview and company billing (also for company account staff), Support's home
    # and knowledge base. Admin › Integrations makes outside calls: tested with a mock in
    # apps/platform/tests/test_m35_finance_support.py
    ("finance", "/finance/overview", {"finance.view"}),
    ("finance", "/finance/monthly-plans", {"finance.view"}),
    ("finance", "/finance/company-billing", {"finance.view", "companies.manage"}),
    ("finance", "/finance/company-instalments", {"finance.view", "companies.manage"}),
    ("support", "/tickets/kpis", {"support.manage"}),
    ("support", "/support/overview", {"support.manage"}),
    ("support", "/help/articles", {"support.manage"}),
    ("admin", "/settings", {"settings.manage"}),
    ("admin", "/inclusion/results", {"inclusion.view"}),  # M29 (R13): was roles.manage
]


class StaffAreasTest(SchemaTransactionTestCase):
    def setUp(self):
        self.admin, *_ = f.users()
        f.money(self.admin)  # rates and tiers the money pages read

    def staff_with(self, role: str) -> User:
        user = User.objects.create_user(
            f"{role.lower().replace(' ', '-')}@learnhub.example.com", "x", is_staff=True
        )
        with tenant_context(staff=True):
            r, _ = StaffRole.objects.get_or_create(
                name=f"{role} (areas test)", defaults={"permissions": sorted(ROLES[role])}
            )
            StaffRoleAssignment.objects.create(user=user, role=r)
        return user

    def test_each_role_reaches_only_its_areas(self):
        for role, perms in ROLES.items():
            with self.subTest(role=role):
                self.client.force_login(self.staff_with(role))
                for area, path, codes in PROBES:
                    want = 200 if perms & codes else 403
                    self.assertEqual(self.client.get(API + path).status_code, want, f"{role} → {area} {path}")
                self.client.logout()

    def test_a_staff_account_without_a_role_reaches_no_area(self):
        self.client.force_login(User.objects.create_user("no-role@learnhub.example.com", "x", is_staff=True))
        for area, path, _ in PROBES:
            self.assertEqual(self.client.get(API + path).status_code, 403, f"{area} {path}")

    def test_a_learner_reaches_no_area(self):
        self.client.force_login(User.objects.create_user("learner-areas@learnhub.example.com", "x"))
        for area, path, _ in PROBES:
            self.assertIn(self.client.get(API + path).status_code, (401, 403), f"{area} {path}")

    def test_provider_courses_are_built_by_curriculum_roles_and_priced_by_finance(self):
        """The builder in Curriculum: courses.manage builds a provider course, programs.build a
        programme; anyone else gets 404 (the API never confirms the course exists). Its price
        needs finance.manage (a Curriculum designer can't change it)."""
        course = f.course(
            staff=self.admin, owner=self.admin, slug="ours", title="Our course", ownership="platform"
        )
        program = f.course(
            staff=self.admin, owner=self.admin, slug="our-prog", title="Our programme", ownership="platform"
        )
        with tenant_context(staff=True):  # catalog rows are RLS-protected
            Course.objects.filter(pk=program.pk).update(kind=Course.Kind.PROGRAM)
        for role, perms in ROLES.items():
            with self.subTest(role=role):
                self.client.force_login(self.staff_with(role))
                want = 200 if "courses.manage" in perms else 404
                self.assertEqual(self.client.get(f"{STUDIO}/courses/{course.id}").status_code, want, "course")
                want = 200 if "programs.build" in perms else 404
                self.assertEqual(
                    self.client.get(f"{STUDIO}/courses/{program.id}").status_code, want, "programme"
                )
                if "courses.manage" in perms:
                    r = self.client.put(
                        f"{STUDIO}/courses/{course.id}/price",
                        data={"free": True},
                        content_type="application/json",
                    )
                    self.assertEqual(r.status_code, 200 if "finance.manage" in perms else 403, "price")
                self.client.logout()
