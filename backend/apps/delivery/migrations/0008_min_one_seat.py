# 2026-12-02 (user decision): one seat is the minimum for programmes and modules. The default
# becomes 1, and programmes saved with the old default (2 or more) move to 1. Only this column
# changes; no row is added or removed. Plans (the Team plan's minimum) are left as they are.

from django.db import migrations, models


def one_seat(apps, schema_editor):
    ProgramSetting = apps.get_model("delivery", "ProgramSetting")
    ProgramSetting.objects.using(schema_editor.connection.alias).filter(min_seats_per_line__gt=1).update(
        min_seats_per_line=1
    )


class Migration(migrations.Migration):
    dependencies = [
        ("delivery", "0007_seat_settings"),
    ]

    operations = [
        migrations.AlterField(
            model_name="programsetting",
            name="min_seats_per_line",
            field=models.PositiveSmallIntegerField(db_default=1, default=1),
        ),
        migrations.RunPython(one_seat, migrations.RunPython.noop),
    ]
