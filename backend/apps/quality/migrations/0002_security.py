"""M34: quality checks are the provider's own records. Staff only (console), FORCE RLS."""

from django.db import migrations

from core import rls

TABLES = ("check_templates", "checks", "actions")


class Migration(migrations.Migration):
    dependencies = [("quality", "0001_initial")]

    operations = [migrations.RunSQL(*rls.staff_only("quality", t)) for t in TABLES]
