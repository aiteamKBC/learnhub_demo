"""Update the original slogan, preserving custom platform taglines."""

from django.db import migrations


def update_tagline(apps, schema_editor):
    Setting = apps.get_model("platform", "Setting")
    Setting.objects.using(schema_editor.connection.alias).filter(
        key="general.tagline", value="Learn. Practise. Grow."
    ).update(value="Learn. Innovate. Advance.")


def restore_tagline(apps, schema_editor):
    Setting = apps.get_model("platform", "Setting")
    Setting.objects.using(schema_editor.connection.alias).filter(
        key="general.tagline", value="Learn. Innovate. Advance."
    ).update(value="Learn. Practise. Grow.")


class Migration(migrations.Migration):
    dependencies = [("platform", "0007_learnova_platform_name")]

    operations = [migrations.RunPython(update_tagline, restore_tagline)]
