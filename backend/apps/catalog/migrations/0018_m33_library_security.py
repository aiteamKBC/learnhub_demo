"""M33: the question bank and week templates are the provider's own tools. Staff only (console)."""

from django.db import migrations

from core import rls

TABLES = ("bank_questions", "week_templates")


class Migration(migrations.Migration):
    dependencies = [("catalog", "0017_m33_library")]

    operations = [migrations.RunSQL(*rls.staff_only("catalog", t)) for t in TABLES]
