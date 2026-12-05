from unittest.mock import patch

from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from calendar_app.google_client import CalendarConnectionError
from calendar_app.models import CalendarVisibility, GoogleCalendarConnection

from .helpers import (
    MOCK_CALENDARS,
    create_calendar_connection,
    create_user,
)


# ---------------------------------------------------------------------------
# POST /api/v1/calendar/connect/
# ---------------------------------------------------------------------------
class ConnectCalendarTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse('calendar-connect')
        self.user = create_user(email='alice@example.com')
        self.client.force_authenticate(user=self.user)

    @patch('calendar_app.views.list_user_calendars', return_value=MOCK_CALENDARS)
    @patch('calendar_app.views.exchange_auth_code')
    def test_connect_success(self, mock_exchange, mock_list):
        """Valid auth code creates GoogleCalendarConnection and CalendarVisibility entries."""
        mock_exchange.return_value = {
            'access_token': 'at-123',
            'refresh_token': 'rt-456',
            'expires_in': 3600,
        }
        resp = self.client.post(self.url, {'server_auth_code': 'valid-code'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(GoogleCalendarConnection.objects.filter(user=self.user).exists())
        self.assertEqual(CalendarVisibility.objects.filter(user=self.user).count(), 2)

    @patch('calendar_app.views.list_user_calendars', return_value=MOCK_CALENDARS)
    @patch('calendar_app.views.exchange_auth_code')
    def test_connect_returns_calendars(self, mock_exchange, mock_list):
        """Response includes connected=True and calendars list."""
        mock_exchange.return_value = {
            'access_token': 'at', 'refresh_token': 'rt', 'expires_in': 3600,
        }
        resp = self.client.post(self.url, {'server_auth_code': 'code'})
        self.assertTrue(resp.data['connected'])
        self.assertEqual(len(resp.data['calendars']), 2)

    @patch('calendar_app.views.list_user_calendars', return_value=MOCK_CALENDARS)
    @patch('calendar_app.views.exchange_auth_code')
    def test_connect_primary_shared_by_default(self, mock_exchange, mock_list):
        """Primary calendar (matching user email) is auto-shared, others are not."""
        mock_exchange.return_value = {
            'access_token': 'at', 'refresh_token': 'rt', 'expires_in': 3600,
        }
        resp = self.client.post(self.url, {'server_auth_code': 'code'})
        primary = CalendarVisibility.objects.get(
            user=self.user, google_calendar_id='alice@example.com',
        )
        work = CalendarVisibility.objects.get(
            user=self.user, google_calendar_id='work@group.calendar.google.com',
        )
        self.assertTrue(primary.is_shared)
        self.assertFalse(work.is_shared)

    @patch('calendar_app.views.list_user_calendars', return_value=MOCK_CALENDARS)
    @patch('calendar_app.views.exchange_auth_code')
    def test_connect_updates_existing(self, mock_exchange, mock_list):
        """Re-connecting updates existing tokens, doesn't create duplicates."""
        create_calendar_connection(self.user, google_refresh_token='old-token')
        mock_exchange.return_value = {
            'access_token': 'new-at', 'refresh_token': 'new-rt', 'expires_in': 3600,
        }
        resp = self.client.post(self.url, {'server_auth_code': 'code'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(GoogleCalendarConnection.objects.filter(user=self.user).count(), 1)
        conn = GoogleCalendarConnection.objects.get(user=self.user)
        self.assertEqual(conn.google_refresh_token, 'new-rt')

    @patch('calendar_app.views.exchange_auth_code')
    def test_connect_invalid_code(self, mock_exchange):
        """Invalid auth code returns 400."""
        mock_exchange.side_effect = CalendarConnectionError('Bad code')
        resp = self.client.post(self.url, {'server_auth_code': 'bad-code'})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_connect_missing_field(self):
        """Missing server_auth_code returns 400."""
        resp = self.client.post(self.url, {})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_connect_unauthenticated(self):
        """Unauthenticated request returns 401."""
        self.client.force_authenticate(user=None)
        resp = self.client.post(self.url, {'server_auth_code': 'code'})
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)


# ---------------------------------------------------------------------------
# POST /api/v1/calendar/disconnect/
# ---------------------------------------------------------------------------
class DisconnectCalendarTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse('calendar-disconnect')
        self.user = create_user(email='alice@example.com')
        self.client.force_authenticate(user=self.user)

    def test_disconnect_success(self):
        """Disconnecting deletes GoogleCalendarConnection and CalendarVisibility."""
        create_calendar_connection(self.user)
        CalendarVisibility.objects.create(
            user=self.user, google_calendar_id='primary', calendar_summary='Primary',
        )
        resp = self.client.post(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertFalse(GoogleCalendarConnection.objects.filter(user=self.user).exists())
        self.assertFalse(CalendarVisibility.objects.filter(user=self.user).exists())

    def test_disconnect_returns_false(self):
        """Response is {"connected": false}."""
        create_calendar_connection(self.user)
        resp = self.client.post(self.url)
        self.assertFalse(resp.data['connected'])

    def test_disconnect_no_connection(self):
        """Disconnecting without a connection still returns 200 (idempotent)."""
        resp = self.client.post(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

    def test_disconnect_unauthenticated(self):
        """Unauthenticated request returns 401."""
        self.client.force_authenticate(user=None)
        resp = self.client.post(self.url)
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)


# ---------------------------------------------------------------------------
# GET /api/v1/calendar/status/
# ---------------------------------------------------------------------------
class CalendarStatusTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse('calendar-status')
        self.user = create_user(email='alice@example.com')
        self.client.force_authenticate(user=self.user)

    def test_status_connected(self):
        """User with an active connection returns connected=True."""
        create_calendar_connection(self.user)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(resp.data['connected'])

    def test_status_not_connected(self):
        """User with no connection returns connected=False."""
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertFalse(resp.data['connected'])

    def test_status_revoked(self):
        """Connection with is_connected=False returns connected=False."""
        create_calendar_connection(self.user, is_connected=False)
        resp = self.client.get(self.url)
        self.assertFalse(resp.data['connected'])

    def test_status_unauthenticated(self):
        """Unauthenticated request returns 401."""
        self.client.force_authenticate(user=None)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)
