"""RLS for seats held by open invites (M24, W6): company only. The composite key makes the
database refuse a hold on another company's seats."""

from django.db import migrations

from core import rls


class Migration(migrations.Migration):
    dependencies = [("corporate", "0019_program_seat_holds")]

    operations = [
        migrations.RunSQL(*rls.company_only("corporate", "program_seat_holds")),
        migrations.RunSQL(*rls.composite_fk("corporate", "program_seat_holds", ("org_id", "line_id"),
                                            "corporate", "program_seat_lines", ("org_id", "id"), "fk_psh_line_org")),
    ]  # fmt: skip
