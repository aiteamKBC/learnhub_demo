"""M37: the interest list holds personal data (emails), so it is staff-only: no request but a
console one (or a platform job) reads or writes it. The public sign-up and unsubscribe go
through apps.delivery.services, which run their one write under the staff key. Additive."""

from django.db import migrations

from core import rls


class Migration(migrations.Migration):
    dependencies = [("delivery", "0009_live_intakes")]

    operations = [migrations.RunSQL(*rls.staff_only("delivery", "intake_interests"))]
