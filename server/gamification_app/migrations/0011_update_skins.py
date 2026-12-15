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

    # Collect slugs from the new fixture
    new_slugs = {skin['slug'] for skin in skins}

    # Upsert skins from fixture
    for skin in skins:
        slug = skin.pop('slug')
        SkinDefinition.objects.update_or_create(slug=slug, defaults=skin)
        skin['slug'] = slug  # restore for idempotency

    # Deactivate old skins that are no longer in the fixture
    SkinDefinition.objects.exclude(slug__in=new_slugs).update(is_active=False)


def reverse_deactivation(apps, schema_editor):
    SkinDefinition = apps.get_model('gamification_app', 'SkinDefinition')
    SkinDefinition.objects.update(is_active=True)


class Migration(migrations.Migration):

    dependencies = [
        ('gamification_app', '0010_load_skins'),
    ]

    operations = [
        migrations.RunPython(load_skins, reverse_deactivation),
    ]
