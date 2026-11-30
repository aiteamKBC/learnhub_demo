"""Console area permissions (user decision 2026-11-28): only ever ADDS codes and roles.

* Admin gains every new console code, so everyone who holds Admin keeps full access.
* Curriculum designer gains courses.manage (programs AND courses, user decision);
  Cohort manager gains seats.approve_swap.
* New roles Finance, Support and Company accounts, unless a role with that name exists.
* Any role that can manage staff roles (the provider's admin role, whatever it is called)
  also gains every new code.
* A staff member with no role at all gets "Console (legacy access)": the console areas they
  could open until now, and NOT staff roles or programs (which they never had). Later staff
  get roles in Console > Staff roles.
No code is ever removed from a role, and no role or assignment is deleted. The lists are
FROZEN here (not imported from core.staff_perms).
"""

from django.db import migrations

NEW = [
    "courses.manage", "people.view", "people.manage", "finance.view", "finance.manage",
    "payouts.manage", "support.manage", "companies.manage", "settings.manage",
]  # fmt: skip
ADD = {
    "Admin": NEW + ["seats.approve_swap"],
    "Curriculum designer": ["courses.manage"],
    "Cohort manager": ["seats.approve_swap"],
}
NEW_ROLES = [
    ("Finance", "Sales, subscriptions, reports, prices and payouts.",
     ["finance.view", "finance.manage", "payouts.manage"]),
    ("Support", "Support tickets, reviews, and students and instructors (view only).",
     ["support.manage", "people.view"]),
    ("Company accounts", "Companies and everything sold to them.", ["companies.manage"]),
]  # fmt: skip


def forward(apps, schema_editor):
    db = schema_editor.connection.alias
    # both tables have FORCE RLS (writes need the staff key, even for the owner): set it for
    # this migration's transaction only
    schema_editor.execute("SELECT set_config('app.platform_staff', 'on', true)")
    StaffRole = apps.get_model("identity", "StaffRole")
    Assignment = apps.get_model("identity", "StaffRoleAssignment")
    User = apps.get_model("identity", "User")
    for name, codes in ADD.items():
        role = StaffRole.objects.using(db).filter(name=name).first()
        if role is not None:
            missing = [c for c in codes if c not in role.permissions]
            if missing:
                # a queryset update stays on this connection (save() could be routed elsewhere)
                StaffRole.objects.using(db).filter(pk=role.pk).update(
                    permissions=list(role.permissions) + missing
                )
    for role in StaffRole.objects.using(db).filter(permissions__contains=["roles.manage"]):
        missing = [c for c in NEW if c not in role.permissions]
        if missing:
            StaffRole.objects.using(db).filter(pk=role.pk).update(
                permissions=list(role.permissions) + missing
            )
    for name, description, perms in NEW_ROLES:
        StaffRole.objects.using(db).get_or_create(
            name=name, defaults={"description": description, "permissions": perms, "is_system": True}
        )
    with_role = set(Assignment.objects.using(db).values_list("user_id", flat=True))
    roleless = [u for u in User.objects.using(db).filter(is_staff=True).values_list("id", flat=True)
                if u not in with_role]  # fmt: skip
    if roleless:
        legacy, _ = StaffRole.objects.using(db).get_or_create(
            name="Console (legacy access)",
            defaults={"description": "The console areas staff without a role could open before roles covered "
                      "them. Replace it with a proper role.", "permissions": NEW, "is_system": False},
        )  # fmt: skip
        Assignment.objects.using(db).bulk_create(Assignment(user_id=u, role=legacy) for u in roleless)


class Migration(migrations.Migration):
    dependencies = [("identity", "0006_staff_roles_seed_and_security")]

    operations = [
        migrations.RunPython(forward, migrations.RunPython.noop),
        # bulk-created assignments queue deferred FK checks (see 0006): flush them now
        migrations.RunSQL("SET CONSTRAINTS ALL IMMEDIATE;", migrations.RunSQL.noop),
    ]
