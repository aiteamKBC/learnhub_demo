"""A course can't take a slug that a fixed learner page uses (/learn/<slug> would never open it)."""

from apps.catalog import services
from apps.catalog.models import Course
from core.errors import ServiceError
from core.tenancy import tenant_context

from .test_catalog import CatalogTestBase


class ReservedSlugTest(CatalogTestBase):
    def test_fixed_learner_pages_are_refused_any_other_slug_works(self):
        with tenant_context(user_id=self.staff.id, staff=True):
            for slug in ("inclusion", "Live", "certificates"):
                with self.assertRaises(ServiceError) as ctx:
                    services.create_course(
                        title="Fire", slug=slug, ownership="platform", created_by=self.staff
                    )
                self.assertEqual(ctx.exception.code, "slug_reserved")
            ok = services.create_course(
                title="Fire", slug="live-fire-drills", ownership="platform", created_by=self.staff
            )
            self.assertEqual(Course.objects.filter(slug__in=services.RESERVED_SLUGS).count(), 0)
        self.assertEqual(ok.slug, "live-fire-drills")
