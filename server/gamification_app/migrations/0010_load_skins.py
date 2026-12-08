import json
import os

from django.db import migrations


def load_skins(apps, schema_editor):
    SkinDefinition = apps.get_model('gamification_app', 'SkinDefinition')
    fixture_path = os.path.join(
        os.path.dirname(os.path.dirname(__file__)),
        'fixtures',
        'skins.json',
    )
    with open(fixture_path) as f:
        skins = json.load(f)
    for skin in skins:
        slug = skin.pop('slug')
        SkinDefinition.objects.update_or_create(slug=slug, defaults=skin)
        skin['slug'] = slug  # restore for idempotency


def remove_skins(apps, schema_editor):
    SkinDefinition = apps.get_model('gamification_app', 'SkinDefinition')
    SkinDefinition.objects.all().delete()


class Migration(migrations.Migration):

    dependencies = [
        ('gamification_app', '0009_skindefinition_stardusttransaction_ownedskin_and_more'),
    ]

    operations = [
        migrations.RunPython(load_skins, remove_skins),
    ]
