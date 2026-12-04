"""Rename the original platform brand, preserving custom platform names."""

from django.db import migrations


def rename_platform(apps, schema_editor):
    Setting = apps.get_model("platform", "Setting")
    Setting.objects.using(schema_editor.connection.alias).filter(
        key="general.platform_name", value="LearnHub"
    ).update(value="Learnova")


def restore_platform(apps, schema_editor):
    Setting = apps.get_model("platform", "Setting")
    Setting.objects.using(schema_editor.connection.alias).filter(
        key="general.platform_name", value="Learnova"
    ).update(value="LearnHub")


class Migration(migrations.Migration):
    dependencies = [("platform", "0006_subscription_access_event")]

    operations = [migrations.RunPython(rename_platform, restore_platform)]
