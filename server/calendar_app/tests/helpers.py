from datetime import datetime, timedelta, timezone

from connection_activities_app.tests.helpers import create_active_partnership, create_user  # noqa: F401
from calendar_app.models import CalendarVisibility, EventInvite, GoogleCalendarConnection, InviteStatus


def create_calendar_connection(user, **kwargs):
    defaults = {
        'google_refresh_token': 'fake-refresh-token',
        'google_access_token': 'fake-access-token',
        'access_token_expiry': datetime.now(timezone.utc) + timedelta(hours=1),
        'is_connected': True,
    }
    defaults.update(kwargs)
    return GoogleCalendarConnection.objects.create(user=user, **defaults)


def create_calendar_visibility(user, cal_id='primary', summary='Primary', is_shared=True):
    return CalendarVisibility.objects.create(
        user=user,
        google_calendar_id=cal_id,
        calendar_summary=summary,
        is_shared=is_shared,
    )


def create_event_invite(sender, recipient, partnership, **kwargs):
    defaults = {
        'title': 'Test Event',
        'description': 'A test event',
        'start_time': datetime(2026, 12, 15, 14, 0, tzinfo=timezone.utc),
        'end_time': datetime(2026, 12, 15, 16, 0, tzinfo=timezone.utc),
        'status': InviteStatus.PENDING,
    }
    defaults.update(kwargs)
    return EventInvite.objects.create(
        sender=sender,
        recipient=recipient,
        partnership=partnership,
        **defaults,
    )


MOCK_CALENDARS = [
    {'id': 'alice@example.com', 'summary': 'Primary'},
    {'id': 'work@group.calendar.google.com', 'summary': 'Work'},
]

MOCK_EVENTS = [
    {
        'id': 'evt1',
        'title': 'Brunch',
        'start': '2026-12-01T09:00:00Z',
        'end': '2026-12-01T11:00:00Z',
        'is_all_day': False,
        'calendar_name': 'primary',
    },
    {
        'id': 'evt2',
        'title': 'Yoga',
        'start': '2026-12-02T18:00:00Z',
        'end': '2026-12-02T19:00:00Z',
        'is_all_day': False,
        'calendar_name': 'primary',
    },
]
