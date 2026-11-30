"""NEEDS-USER #4, option A (user decision 2026-11-29): a learner's company courses show on My
learning and open in the player from any workspace, not only after choosing that company
under "Learning as". Adds one read-only policy per content table (core.rls.member_read);
nothing is dropped or rewritten, and writes are unchanged."""

from django.db import migrations

from core import rls

CONTENT = (
    "course_versions", "sections", "lectures", "lecture_resources", "media_assets", "quizzes",
    "quiz_questions", "quiz_options", "assignments", "certificate_templates", "modules",
)  # fmt: skip


class Migration(migrations.Migration):
    dependencies = [
        ("catalog", "0014_ksb_security"),
        ("learning", "0016_seat_counts_access"),
        ("org", "0003_onboarding_state"),
    ]

    operations = [
        migrations.RunSQL(*rls.member_read("catalog", "courses", enrolled=True)),
        *(migrations.RunSQL(*rls.member_read("catalog", t)) for t in CONTENT),
    ]
