"""RLS for join requests (M24, W7): the company's admins see their company's requests, a person
sees their own. Only the company context or staff write (a request is created in a narrow
elevated write by apps.org.joins, after its checks)."""

from django.db import migrations

from core import rls


class Migration(migrations.Migration):
    dependencies = [("org", "0004_setup_wizard")]

    operations = [migrations.RunSQL(*rls.membership("org", "join_requests"))]
