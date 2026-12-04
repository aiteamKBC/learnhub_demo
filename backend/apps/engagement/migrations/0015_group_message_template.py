"""Wording for a tutor's message to one group (M32). Insert only: an existing row with the same
code is left exactly as staff edited it. The url is passed by apps.platform.console.teaching."""

from django.db import migrations

TEMPLATES = [
    ("group_message", "{group}: {title}", "{tutor} wrote: {message}", True),
]


def insert(apps, schema_editor):
    Template = apps.get_model("engagement", "NotificationTemplate")
    db = schema_editor.connection.alias
    for code, title, body, email in TEMPLATES:
        Template.objects.using(db).get_or_create(
            code=code, defaults={"title": title, "body": body, "email_enabled": email}
        )


class Migration(migrations.Migration):
    dependencies = [("engagement", "0014_company_join_templates")]

    operations = [migrations.RunPython(insert, migrations.RunPython.noop)]
