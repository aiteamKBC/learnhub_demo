"""Wordings for live intakes (M37). Insert only: an existing row with the same code is left
exactly as staff edited it. The urls are passed by apps.delivery.services:
    intake_announced      learners, the interest list and company admins (/courses/<slug>, /business)
    intake_dates_changed  people already booked on the intake (/learn/<slug>)
{booking} is a whole sentence ("Booking closes on 15 December.") or empty; {action} says what
to do next, worded for a learner or a company admin."""

from django.db import migrations

TEMPLATES = [
    (
        "intake_announced",
        "New live intake: {program}",
        "The {intake} intake of {program} starts on {start}. {booking} {action}",
        True,
    ),
    (
        "intake_dates_changed",
        "{program}: the {intake} dates have changed",
        "The {intake} intake of {program} now starts on {start}. {booking} You have a place on it, so we "
        "wanted you to know.",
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
    dependencies = [("engagement", "0017_m35_help_security")]

    operations = [migrations.RunPython(insert, migrations.RunPython.noop)]
