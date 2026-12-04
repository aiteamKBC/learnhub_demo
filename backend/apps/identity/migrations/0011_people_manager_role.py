"""M29 roles (docs/milestones/M29-people-and-staff-invites.md). Adds; renames one row with the
user's OK (2026-12-02, plan R14); never removes a code, a role or an assignment.

* Every role that can manage staff roles (the provider's admin role, whatever it is called)
  gains the new codes people.invite and inclusion.view. The inclusion pages used to need
  roles.manage, so nobody who could open them loses access.
* New built-in role "People manager", unless a role with that name already exists.
* The built-in "Admin" role is renamed "Super admin", unless a role called "Super admin"
  already exists (then nothing is renamed).
The lists are FROZEN here (not imported from core.staff_perms).
"""

from django.db import migrations

NEW = ["people.invite", "inclusion.view"]
PEOPLE_MANAGER = (
    "People manager",
    "Invites staff and gives roles; learners, instructors and companies.",
    ["people.view", "people.manage", "people.invite", "roles.manage", "companies.manage"],
)


def forward(apps, schema_editor):
    db = schema_editor.connection.alias
    # staff_roles has FORCE RLS (writes need the staff key, even for the owner): this transaction only
    schema_editor.execute("SELECT set_config('app.platform_staff', 'on', true)")
    StaffRole = apps.get_model("identity", "StaffRole")
    for role in StaffRole.objects.using(db).filter(permissions__contains=["roles.manage"]):
        missing = [c for c in NEW if c not in role.permissions]
        if missing:
            # a queryset update stays on this connection (save() could be routed elsewhere)
            StaffRole.objects.using(db).filter(pk=role.pk).update(
                permissions=list(role.permissions) + missing
            )
    name, description, perms = PEOPLE_MANAGER
    StaffRole.objects.using(db).get_or_create(
        name=name, defaults={"description": description, "permissions": perms, "is_system": True}
    )
    if not StaffRole.objects.using(db).filter(name="Super admin").exists():
        StaffRole.objects.using(db).filter(name="Admin", is_system=True).update(name="Super admin")
    schema_editor.execute("SELECT set_config('app.platform_staff', '', true)")


class Migration(migrations.Migration):
    dependencies = [("identity", "0010_staff_invites")]

    operations = [migrations.RunPython(forward, migrations.RunPython.noop)]
