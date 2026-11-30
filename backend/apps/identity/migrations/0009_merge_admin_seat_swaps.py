"""Joins the two branches that both followed 0006 (main's navigation work and the company
sign-up work). No operations: 0007_admin_role_seat_swaps and 0007_console_area_permissions
only ever ADD codes to roles, each checks first, so either order gives the same roles."""

from django.db import migrations


class Migration(migrations.Migration):
    dependencies = [
        ("identity", "0007_admin_role_seat_swaps"),
        ("identity", "0008_account_kind"),
    ]

    operations = []
