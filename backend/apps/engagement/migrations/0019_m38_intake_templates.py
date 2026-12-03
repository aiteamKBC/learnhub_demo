"""Wordings for live intakes, part 2 (M38). Insert only: an existing row with the same code is
left exactly as staff edited it. The urls are passed by apps.commerce.intakes:
    intake_choose_slot          booked learners when the groups are ready (/courses/<slug>)
    intake_choose_slot_company  company admins with people waiting for a slot (/business/program-seats)
    intake_slot_given           a learner placed at the slot deadline (/courses/<slug>)
    intake_moved                learners moved from a below-minimum intake (/courses/<slug>)
    intake_cancelled            learners of a cancelled intake (/courses/<slug>)
    intake_below_minimum        staff who manage cohorts (/curriculum/cohorts/<id>)
    intake_paid_after_cancel    staff: a payment for a place came in after the intake was cancelled
{action} and {refund} are whole sentences."""

from django.db import migrations

TEMPLATES = [
    (
        "intake_choose_slot",
        "Choose your weekly slot: {program}",
        "The groups for the {intake} intake of {program} are ready. Choose the weekly slot that suits you by "
        "{deadline}. If you don't, we'll give you the one with the most room.",
        True,
    ),
    (
        "intake_choose_slot_company",
        "Choose weekly slots for your team: {program}",
        "The groups for the {intake} intake of {program} are ready. Choose a weekly slot for each person by "
        "{deadline}. Anyone without one by then gets the slot with the most room.",
        True,
    ),
    (
        "intake_slot_given",
        "Your weekly slot: {program}",
        "You're in the {slot} group of the {intake} intake of {program}.",
        True,
    ),
    (
        "intake_moved",
        "{program}: your place has moved to {intake}",
        "The {old} intake of {program} didn't reach the number of learners it needs, so your place has moved "
        "to the {intake} intake, which starts on {start}. {action}",
        True,
    ),
    (
        "intake_cancelled",
        "{program}: the {intake} intake won't run",
        "The {intake} intake of {program} didn't reach the number of learners it needs, so it won't run. "
        "{refund}",
        True,
    ),
    (
        "intake_below_minimum",
        "{program}: {intake} is below its minimum",
        "Booking for {intake} has closed with {count} of the {minimum} learners it needs. Decide whether to "
        "run it, move everyone to another intake, or cancel and refund.",
        False,
    ),
    (
        "intake_paid_after_cancel",
        "{program}: a payment came in for {intake}",
        "{who} paid for a place on {intake} after it was cancelled. Refund it from the intake page.",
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
    dependencies = [("engagement", "0018_intake_templates")]

    operations = [migrations.RunPython(insert, migrations.RunPython.noop)]
