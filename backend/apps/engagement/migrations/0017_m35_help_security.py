"""M35: help articles are reference data. Everyone reads (the public /help page filters to
published ones), only staff and platform jobs write."""

from django.db import migrations

from core import rls


class Migration(migrations.Migration):
    dependencies = [("engagement", "0016_m35_help_articles")]

    operations = [migrations.RunSQL(*rls.reference("engagement", "help_articles"))]
