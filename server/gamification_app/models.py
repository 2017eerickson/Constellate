from django.conf import settings
from django.db import models


class Stardust(models.Model):
    partnership = models.OneToOneField(
        'relationship_app.Partnership',
        on_delete=models.CASCADE,
        related_name='stardust',
    )
    total = models.PositiveIntegerField(default=0)


class Streak(models.Model):
    partnership = models.OneToOneField(
        'relationship_app.Partnership',
        on_delete=models.CASCADE,
        related_name='streak',
    )
    current_count = models.PositiveIntegerField(default=0)
    longest_count = models.PositiveIntegerField(default=0)
    last_completed_at = models.DateTimeField(null=True, blank=True)


class StreakActivity(models.Model):
    streak = models.ForeignKey(
        Streak,
        on_delete=models.CASCADE,
        related_name='activities',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
    )
    last_activity_at = models.DateTimeField()

    class Meta:
        unique_together = ('streak', 'user')


class SkinSlot(models.TextChoices):
    BASE_COLOR = 'base_color'
    SURFACE_TEXTURE = 'surface_texture'
    ATMOSPHERE = 'atmosphere'
    CELESTIAL_ACCESSORY = 'celestial_accessory'


class SkinDefinition(models.Model):
    slot = models.CharField(max_length=30, choices=SkinSlot.choices)
    slug = models.SlugField(unique=True)
    name = models.CharField(max_length=60)
    description = models.TextField(blank=True)
    price = models.PositiveIntegerField()
    visual_config = models.JSONField()
    sort_order = models.PositiveIntegerField(default=0)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ['slot', 'sort_order']

    def __str__(self):
        return f'{self.name} ({self.slot})'


class OwnedSkin(models.Model):
    partnership = models.ForeignKey(
        'relationship_app.Partnership',
        on_delete=models.CASCADE,
        related_name='owned_skins',
    )
    skin = models.ForeignKey(
        SkinDefinition,
        on_delete=models.CASCADE,
        related_name='owners',
    )
    purchased_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
    )
    purchased_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        unique_together = ('partnership', 'skin')


class EquippedSkin(models.Model):
    partnership = models.ForeignKey(
        'relationship_app.Partnership',
        on_delete=models.CASCADE,
        related_name='equipped_skins',
    )
    slot = models.CharField(max_length=30, choices=SkinSlot.choices)
    skin = models.ForeignKey(
        SkinDefinition,
        on_delete=models.CASCADE,
        related_name='equipped_on',
    )
    equipped_at = models.DateTimeField(auto_now=True)

    class Meta:
        unique_together = ('partnership', 'slot')


class StardustTransaction(models.Model):
    partnership = models.ForeignKey(
        'relationship_app.Partnership',
        on_delete=models.CASCADE,
        related_name='stardust_transactions',
    )
    amount = models.IntegerField()
    reason = models.CharField(max_length=50)
    reference_id = models.PositiveIntegerField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True)


class ActivityLog(models.Model):
    partnership = models.ForeignKey(
        'relationship_app.Partnership',
        on_delete=models.CASCADE,
        related_name='activity_logs',
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
    )
    activity_type = models.CharField(max_length=30)
    description = models.CharField(max_length=100)
    stardust_earned = models.IntegerField(default=0)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ['-created_at']


class ActivityLogRead(models.Model):
    partnership = models.ForeignKey(
        'relationship_app.Partnership',
        on_delete=models.CASCADE,
    )
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
    )
    last_viewed_at = models.DateTimeField()

    class Meta:
        unique_together = ('partnership', 'user')
