"""Wording for private intakes (M40). Insert only: an existing row with the same code is left
exactly as staff edited it. The urls are passed by apps.corporate.private_intakes:
    intake_requested, intake_quote_answered  staff with companies.manage (/curriculum/intake-requests)
    intake_quoted, intake_request_refused    company owners and admins (/business/intake-requests)"""

from django.db import migrations

TEMPLATES = [
    (
        "intake_requested",
        "{company} asked for its own intake of {program}",
        "{seats} seats, starting from {start}. Build the private intake and send a quote.",
        False,
    ),
    (
        "intake_quote_answered",
        "{company} {answer} the quote for {program}",
        "The quote for {intake} was {answer}.",
        False,
    ),
    (
        "intake_quoted",
        "Your quote for {program}",
        "{intake} starts on {start}: {seats} seats for {total}. Accept it by {valid_until}.",
        True,
    ),
    ("intake_request_refused", "{program}: we can't run your own intake", "{note}", True),
]


def insert(apps, schema_editor):
    Template = apps.get_model("engagement", "NotificationTemplate")
    db = schema_editor.connection.alias
    for code, title, body, email in TEMPLATES:
        Template.objects.using(db).get_or_create(
            code=code, defaults={"title": title, "body": body, "email_enabled": email}
        )


class Migration(migrations.Migration):
    dependencies = [("engagement", "0020_m39_upgrade_template")]

    operations = [migrations.RunPython(insert, migrations.RunPython.noop)]
