"""Wordings for asking to join a company by email domain (M24, W7). Insert only: an existing row
with the same code is left exactly as staff edited it. The urls are passed by apps.org.joins."""

from django.db import migrations

TEMPLATES = [
    (
        "company_join_request",
        "{name} asked to join {company}",
        "{name} ({email}) signed up with your company's email domain and asked to join {company}. Approve or decline it.",
        True,
    ),
    (
        "company_join_decided",
        "Your request to join {company} was {decision}",
        "Your request to join {company} on LearnHub was {decision}.",
        True,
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
    dependencies = [("engagement", "0013_member_qa")]

    operations = [migrations.RunPython(insert, migrations.RunPython.noop)]
