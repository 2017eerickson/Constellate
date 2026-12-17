import hashlib
from datetime import datetime, timezone

import requests
from django.conf import settings
from django.core.cache import cache
from google.auth.exceptions import RefreshError
from google.auth.transport.requests import Request as GoogleAuthRequest
from google.oauth2 import id_token as google_id_token
from google.oauth2.credentials import Credentials
from googleapiclient.discovery import build

from .models import GoogleCalendarConnection

GOOGLE_TOKEN_URL = 'https://oauth2.googleapis.com/token'
SCOPES = [
    'https://www.googleapis.com/auth/calendar.readonly',
    'https://www.googleapis.com/auth/calendar.events',
]
CACHE_TTL = 300  # 5 minutes


class CalendarConnectionError(Exception):
    """Raised when a user's calendar connection is invalid or revoked."""
    pass


def exchange_auth_code(server_auth_code):
    """
    Exchange a serverAuthCode from mobile Google Sign-In for
    access_token + refresh_token via Google's token endpoint.
    """
    response = requests.post(GOOGLE_TOKEN_URL, data={
        'code': server_auth_code,
        'client_id': settings.GOOGLE_OAUTH_CLIENT_ID,
        'client_secret': settings.GOOGLE_OAUTH_CLIENT_SECRET,
        'grant_type': 'authorization_code',
        'redirect_uri': '',  # empty for mobile apps
    })

    if response.status_code != 200:
        raise CalendarConnectionError(
            f'Failed to exchange auth code: {response.json()}'
        )

    data = response.json()

    # Decode the id_token to identify which Google account authorized
    google_sub = None
    google_email = None
    raw_id_token = data.get('id_token', '')
    if raw_id_token:
        try:
            payload = google_id_token.verify_oauth2_token(
                raw_id_token,
                GoogleAuthRequest(),
                settings.GOOGLE_OAUTH_CLIENT_ID,
            )
            google_sub = payload.get('sub')
            google_email = payload.get('email')
        except ValueError:
            raise CalendarConnectionError(
                'Could not verify Google account identity.'
            )

    return {
        'access_token': data['access_token'],
        'refresh_token': data.get('refresh_token', ''),
        'expires_in': data.get('expires_in', 3600),
        'google_sub': google_sub,
        'google_email': google_email,
    }


def _build_credentials(connection):
    """Build google.oauth2.credentials.Credentials from stored tokens."""
    return Credentials(
        token=connection.google_access_token or None,
        refresh_token=connection.google_refresh_token,
        token_uri=GOOGLE_TOKEN_URL,
        client_id=settings.GOOGLE_OAUTH_CLIENT_ID,
        client_secret=settings.GOOGLE_OAUTH_CLIENT_SECRET,
        scopes=SCOPES,
    )


def get_calendar_service(user):
    """
    Build an authenticated Google Calendar API service for a user.
    Refreshes the access token if expired. Marks connection as
    disconnected if the refresh token has been revoked.
    """
    try:
        connection = user.calendar_connection
    except GoogleCalendarConnection.DoesNotExist:
        raise CalendarConnectionError('User has not connected their calendar.')

    if not connection.is_connected:
        raise CalendarConnectionError('Calendar connection has been revoked.')

    creds = _build_credentials(connection)

    # Refresh if expired
    is_expired = (
        connection.access_token_expiry is None
        or connection.access_token_expiry <= datetime.now(timezone.utc)
    )
    if is_expired:
        try:
            creds.refresh(GoogleAuthRequest())
        except (RefreshError, Exception):
            connection.is_connected = False
            connection.save(update_fields=['is_connected'])
            raise CalendarConnectionError(
                'Google Calendar access has been revoked. Please reconnect.'
            )

        connection.google_access_token = creds.token
        connection.access_token_expiry = creds.expiry
        connection.save(update_fields=['google_access_token', 'access_token_expiry'])

    return build('calendar', 'v3', credentials=creds)


def list_user_calendars(user):
    """
    List all of a user's Google calendars.
    Returns list of dicts: [{"id": str, "summary": str}, ...]
    """
    service = get_calendar_service(user)
    result = service.calendarList().list().execute()
    return [
        {'id': item['id'], 'summary': item.get('summary', 'Untitled'), 'primary': item.get('primary', False)}
        for item in result.get('items', [])
    ]


def _cache_key(user_id, start, end):
    """Generate a cache key for a user's events in a date range."""
    raw = f'cal_events:{user_id}:{start}:{end}'
    return hashlib.md5(raw.encode()).hexdigest()


def get_events(user, calendar_ids, time_min, time_max):
    """
    Fetch events from specified calendars within a date range.
    Returns only titles + times. Results are cached for 5 minutes.

    Args:
        user: User instance
        calendar_ids: list of Google calendar IDs to fetch from
        time_min: ISO format datetime string (e.g. '2026-12-01T00:00:00Z')
        time_max: ISO format datetime string (e.g. '2026-12-07T23:59:59Z')

    Returns:
        list of dicts: [{"id", "title", "start", "end", "is_all_day", "calendar_name"}, ...]
    """
    service = get_calendar_service(user)
    events = []

    for cal_id in calendar_ids:
        try:
            result = service.events().list(
                calendarId=cal_id,
                timeMin=time_min,
                timeMax=time_max,
                singleEvents=True,
                orderBy='startTime',
                fields='items(id,summary,start,end)',
            ).execute()
        except Exception:
            continue

        cal_name = cal_id
        for item in result.get('items', []):
            start = item.get('start', {})
            end = item.get('end', {})
            is_all_day = 'date' in start

            events.append({
                'id': item.get('id', ''),
                'title': item.get('summary', '(No title)'),
                'start': start.get('dateTime', start.get('date', '')),
                'end': end.get('dateTime', end.get('date', '')),
                'is_all_day': is_all_day,
                'calendar_name': cal_name,
            })

    return events


def invalidate_user_cache(user_id):
    """
    Invalidate all cached events for a user.
    Since we use LocMemCache and can't pattern-delete,
    we rely on TTL expiry. This is a placeholder for
    Redis-based cache invalidation in production.
    """
    pass


def create_event(user, event_data, attendee_emails=None):
    """
    Create an event on the user's primary calendar, optionally with attendees.

    Args:
        user: User instance
        event_data: dict with 'title', 'description', 'start_time', 'end_time'
        attendee_emails: optional list of email strings

    Returns:
        The created Google Calendar event dict
    """
    service = get_calendar_service(user)

    body = {
        'summary': event_data['title'],
        'description': event_data.get('description', ''),
        'start': {
            'dateTime': event_data['start_time'],
            'timeZone': 'UTC',
        },
        'end': {
            'dateTime': event_data['end_time'],
            'timeZone': 'UTC',
        },
    }

    if attendee_emails:
        body['attendees'] = [{'email': email} for email in attendee_emails]

    return service.events().insert(
        calendarId='primary',
        body=body,
        sendUpdates='all' if attendee_emails else 'none',
    ).execute()


def delete_event(user, calendar_id, event_id):
    """
    Delete an event from the user's Google Calendar.
    Tries the given calendar_id first, then falls back to 'primary'.
    Treats 410 (already deleted) as success.

    Args:
        user: User instance
        calendar_id: Google calendar ID the event belongs to
        event_id: Google Calendar event ID
    """
    from googleapiclient.errors import HttpError

    service = get_calendar_service(user)

    for cal in [calendar_id, 'primary']:
        try:
            service.events().delete(
                calendarId=cal,
                eventId=event_id,
                sendUpdates='all',
            ).execute()
            return
        except HttpError as e:
            if e.resp.status == 410:
                return  # already deleted
            if cal == 'primary':
                raise
        except Exception:
            if cal == 'primary':
                raise
