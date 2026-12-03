"""Wording for adding a live seat (M39). Insert only: an existing row with the same code is left
exactly as staff edited it. The url is passed by apps.commerce.programs:
    upgrade_paid_without_access  staff with finance.manage (/finance/sales?order=<id>)"""

from django.db import migrations

TEMPLATES = [
    (
        "upgrade_paid_without_access",
        "{program}: a live seat was paid for without the recorded access",
        "{who} paid the upgrade price for a live seat on {program}, but no longer has the recorded access it "
        "adds to. Nothing was given. Refund the payment.",
        False,
    ),
]


def insert(apps, schema_editor):
    Template = apps.get_model("engagement", "NotificationTemplate")
    db = schema_editor.connection.alias
    for code, title, body, email in TEMPLATES:
        Template.objects.using(db).get_or_create(
            code=code, defaults={"title": title, "body": body, "email_enabled": email}
        )


class Migration(migrations.Migration):
    dependencies = [("engagement", "0019_m38_intake_templates")]

    operations = [migrations.RunPython(insert, migrations.RunPython.noop)]
