"""RLS for private intake requests (M40): company only. The composite key makes the database
refuse a request that points at another company's seat order."""

from django.db import migrations

from core import rls


class Migration(migrations.Migration):
    dependencies = [("corporate", "0024_m40_intake_requests")]

    operations = [
        migrations.RunSQL(*rls.company_only("corporate", "intake_requests")),
        migrations.RunSQL(*rls.composite_fk("corporate", "intake_requests", ("org_id", "order_id"),
                                            "corporate", "program_seat_orders", ("org_id", "id"), "fk_ireq_order_org")),
    ]  # fmt: skip
