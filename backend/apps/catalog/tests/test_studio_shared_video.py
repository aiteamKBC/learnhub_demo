"""Studio video endpoints when one video is shared by several courses (the program seed
reuses finished Bunny videos). Seeing it needs edit rights on any course that uses it;
changing it needs edit rights on all of them."""

from unittest import mock

from apps.catalog.models import Lecture
from core.tenancy import tenant_context
from core.tests import factories as f
from core.tests.base import SchemaTransactionTestCase

API = "/api/v1/studio/media"


class SharedVideoTest(SchemaTransactionTestCase):
    def setUp(self):
        self.staff, self.tom, _, self.other = f.users()
        cat = f.money(self.staff)
        tom_course = f.course(
            staff=self.staff, owner=self.tom, slug="toms", title="Tom's course", category=cat
        )
        platform = f.course(staff=self.staff, owner=self.staff, slug="ours", title="Platform course",
                            category=cat, ownership="platform")  # fmt: skip
        with tenant_context(staff=True):
            self.video_id = Lecture.objects.get(version__course=tom_course, kind="video").video_id
            # the platform course now uses Tom's video too (as the program seed does)
            Lecture.objects.filter(version__course=platform, kind="video").update(video_id=self.video_id)

    def status(self, user):
        self.client.force_login(user)
        with mock.patch("apps.catalog.studio.media.sync_from_bunny", side_effect=lambda a: a), \
             mock.patch("apps.catalog.studio.media.playback", return_value=None):  # fmt: skip
            return self.client.get(f"{API}/{self.video_id}")

    def test_editor_of_any_course_using_it_can_see_it(self):
        self.assertEqual(self.status(self.staff).status_code, 200)  # edits the platform course only
        self.assertEqual(self.status(self.tom).status_code, 200)  # the uploader
        self.assertEqual(self.status(self.other).status_code, 404)

    def test_changes_need_every_course_that_uses_it(self):
        self.client.force_login(self.staff)
        r = self.client.put(
            f"{API}/{self.video_id}/thumbnail", data={"choice": "x"}, content_type="application/json"
        )
        self.assertEqual((r.status_code, r.json()["error"]["code"]), (403, "video_shared"))
