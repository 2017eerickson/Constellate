from django.conf import settings
from django.db import models


class GoogleCalendarConnection(models.Model):
    user = models.OneToOneField(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='calendar_connection',
    )
    google_refresh_token = models.TextField()
    google_access_token = models.TextField(blank=True, default='')
    access_token_expiry = models.DateTimeField(null=True, blank=True)
    google_sub = models.CharField(max_length=255, unique=True, null=True, blank=True)
    google_email = models.EmailField(null=True, blank=True)
    is_connected = models.BooleanField(default=True)
    connected_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)


class CalendarVisibility(models.Model):
    user = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='calendar_visibilities',
    )
    google_calendar_id = models.CharField(max_length=500)
    calendar_summary = models.CharField(max_length=255)
    is_shared = models.BooleanField(default=False)

    class Meta:
        unique_together = ('user', 'google_calendar_id')


class InviteStatus(models.TextChoices):
    PENDING = 'pending'
    ACCEPTED = 'accepted'
    DECLINED = 'declined'


class EventInvite(models.Model):
    sender = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='sent_invites',
    )
    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        on_delete=models.CASCADE,
        related_name='received_invites',
    )
    partnership = models.ForeignKey(
        'relationship_app.Partnership',
        on_delete=models.CASCADE,
        related_name='event_invites',
    )
    title = models.CharField(max_length=255)
    description = models.TextField(blank=True, default='')
    start_time = models.DateTimeField()
    end_time = models.DateTimeField()
    status = models.CharField(
        max_length=20,
        choices=InviteStatus.choices,
        default=InviteStatus.PENDING,
    )
    created_at = models.DateTimeField(auto_now_add=True)
