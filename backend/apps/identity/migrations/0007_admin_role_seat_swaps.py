"""Give the built-in Admin role the seat-swap permission (user decision 2026-11-28).

0006 froze the Admin role's codes before `seats.approve_swap` existed, so on a migrated
database only superusers could open Seat swaps. This adds the one missing code to the
built-in (is_system) Admin role, and only when it's missing; nothing is ever removed, and
every other role stays exactly as the provider shaped it.

staff_roles has FORCE RLS (reference data: only staff write), so the update runs with the
staff key switched on for this transaction only.
"""

from django.db import migrations

CODE = "seats.approve_swap"


def add_code(apps, schema_editor):
    db = schema_editor.connection.alias
    StaffRole = apps.get_model("identity", "StaffRole")
    with schema_editor.connection.cursor() as cur:
        cur.execute("SELECT set_config('app.platform_staff', 'on', true)")
    for role in StaffRole.objects.using(db).filter(name="Admin", is_system=True):
        if CODE not in role.permissions:
            role.permissions = [*role.permissions, CODE]
            # using=db: the project router sends every write to `default` (lms_app),
            # which has no staff key in this transaction
            role.save(using=db, update_fields=["permissions", "updated_at"])
    with schema_editor.connection.cursor() as cur:
        cur.execute("SELECT set_config('app.platform_staff', '', true)")


class Migration(migrations.Migration):
    dependencies = [("identity", "0006_staff_roles_seed_and_security")]

    operations = [migrations.RunPython(add_code, migrations.RunPython.noop)]
