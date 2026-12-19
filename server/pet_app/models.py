from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone


class Pet(models.Model):
    partnership = models.OneToOneField(
        'relationship_app.Partnership',
        on_delete=models.CASCADE,
        related_name='pet',
    )
    species = models.CharField(
        max_length=8,
        choices=[('cat', 'Cat'), ('dog', 'Dog')],
    )
    name = models.CharField(max_length=40, blank=True)
    fur = models.CharField(max_length=32)
    eyes = models.CharField(max_length=16, default='green')
    head_accessory = models.CharField(max_length=32, blank=True, null=True)
    neck_accessory = models.CharField(max_length=32, blank=True, null=True)
    last_fed_at = models.DateTimeField(null=True, blank=True)
    last_played_at = models.DateTimeField(null=True, blank=True)
    last_petted_at = models.DateTimeField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    @property
    def status(self):
        now = timezone.now()
        hungry = (
            self.last_fed_at is None
            or now - self.last_fed_at > timedelta(days=1)
        )
        sad = (
            self.last_played_at is None
            or now - self.last_played_at > timedelta(days=2)
        )
        if sad:
            return 'sad'
        if hungry:
            return 'hungry'
        return 'happy'

    def __str__(self):
        return f'{self.name or self.species} (pet #{self.pk})'


class OwnedPetItem(models.Model):
    partnership = models.ForeignKey(
        'relationship_app.Partnership',
        on_delete=models.CASCADE,
        related_name='owned_pet_items',
    )
    item_type = models.CharField(
        max_length=20,
        choices=[
            ('fur', 'Fur'),
            ('eyes', 'Eyes'),
            ('head_accessory', 'Head accessory'),
            ('neck_accessory', 'Neck accessory'),
        ],
    )
    item_id = models.CharField(max_length=32)
    purchased_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
    )
    purchased_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('partnership', 'item_type', 'item_id')
