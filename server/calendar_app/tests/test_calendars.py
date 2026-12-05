from unittest.mock import patch

from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from calendar_app.google_client import CalendarConnectionError
from calendar_app.models import CalendarVisibility

from .helpers import (
    MOCK_CALENDARS,
    create_calendar_connection,
    create_calendar_visibility,
    create_user,
)


# ---------------------------------------------------------------------------
# GET /api/v1/calendar/my-calendars/
# ---------------------------------------------------------------------------
class ListCalendarsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse('my-calendars')
        self.user = create_user(email='alice@example.com')
        self.client.force_authenticate(user=self.user)

    @patch('calendar_app.views.list_user_calendars', return_value=MOCK_CALENDARS)
    def test_list_calendars(self, mock_list):
        """Returns the user's CalendarVisibility entries."""
        create_calendar_connection(self.user)
        create_calendar_visibility(self.user, 'alice@example.com', 'Primary', is_shared=True)
        create_calendar_visibility(self.user, 'work@group.calendar.google.com', 'Work', is_shared=False)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 2)

    @patch('calendar_app.views.list_user_calendars')
    def test_syncs_new_calendars(self, mock_list):
        """New calendars from Google are added as CalendarVisibility with is_shared=False."""
        create_calendar_connection(self.user)
        create_calendar_visibility(self.user, 'alice@example.com', 'Primary', is_shared=True)
        mock_list.return_value = MOCK_CALENDARS  # includes 'work' which isn't in DB yet
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        work = CalendarVisibility.objects.get(
            user=self.user, google_calendar_id='work@group.calendar.google.com',
        )
        self.assertFalse(work.is_shared)

    @patch('calendar_app.views.list_user_calendars')
    def test_list_without_connection(self, mock_list):
        """User with no calendar connection returns empty list."""
        mock_list.side_effect = CalendarConnectionError('Not connected')
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 0)

    def test_list_unauthenticated(self):
        """Unauthenticated request returns 401."""
        self.client.force_authenticate(user=None)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)


# ---------------------------------------------------------------------------
# PATCH /api/v1/calendar/my-calendars/
# ---------------------------------------------------------------------------
class ToggleCalendarVisibilityTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse('my-calendars')
        self.user = create_user(email='alice@example.com')
        self.client.force_authenticate(user=self.user)
        create_calendar_connection(self.user)
        self.cal = create_calendar_visibility(
            self.user, 'primary', 'Primary', is_shared=False,
        )

    def test_toggle_shared_on(self):
        """Setting is_shared=True updates the CalendarVisibility."""
        resp = self.client.patch(self.url, {
            'calendar_id': 'primary', 'is_shared': True,
        })
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(resp.data['is_shared'])
        self.cal.refresh_from_db()
        self.assertTrue(self.cal.is_shared)

    def test_toggle_shared_off(self):
        """Setting is_shared=False updates the CalendarVisibility."""
        self.cal.is_shared = True
        self.cal.save()
        resp = self.client.patch(self.url, {
            'calendar_id': 'primary', 'is_shared': False,
        })
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertFalse(resp.data['is_shared'])

    def test_toggle_nonexistent_calendar(self):
        """Toggling a calendar that doesn't exist returns 404."""
        resp = self.client.patch(self.url, {
            'calendar_id': 'nonexistent@google.com', 'is_shared': True,
        })
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_toggle_missing_fields(self):
        """Missing calendar_id or is_shared returns 400."""
        resp = self.client.patch(self.url, {'calendar_id': 'primary'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        resp = self.client.patch(self.url, {'is_shared': True}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_toggle_unauthenticated(self):
        """Unauthenticated request returns 401."""
        self.client.force_authenticate(user=None)
        resp = self.client.patch(self.url, {
            'calendar_id': 'primary', 'is_shared': True,
        })
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)
