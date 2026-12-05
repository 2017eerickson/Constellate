from unittest.mock import patch

from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from calendar_app.google_client import CalendarConnectionError

from .helpers import (
    MOCK_EVENTS,
    create_active_partnership,
    create_calendar_connection,
    create_calendar_visibility,
    create_user,
)


# ---------------------------------------------------------------------------
# GET /api/v1/calendar/events/?start=&end=
# ---------------------------------------------------------------------------
class SharedEventsTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse('shared-events')
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.client.force_authenticate(user=self.alice)
        self.params = {'start': '2026-12-01', 'end': '2026-12-07'}

    @patch('calendar_app.views.get_events', return_value=MOCK_EVENTS)
    def test_events_returns_own_events(self, mock_get):
        """Response includes the requesting user's own shared calendar events."""
        create_calendar_connection(self.alice)
        create_calendar_visibility(self.alice, 'primary', 'Primary', is_shared=True)
        resp = self.client.get(self.url, self.params)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        own = next(p for p in resp.data if p['partner_name'] == 'You')
        self.assertEqual(len(own['events']), 2)

    @patch('calendar_app.views.get_events', return_value=MOCK_EVENTS)
    def test_events_returns_partner_events(self, mock_get):
        """Response includes active partner's shared calendar events."""
        create_calendar_connection(self.alice)
        create_calendar_visibility(self.alice, 'primary', 'Primary', is_shared=True)
        create_calendar_connection(self.bob)
        create_calendar_visibility(self.bob, 'primary', 'Primary', is_shared=True)
        resp = self.client.get(self.url, self.params)
        bob_data = next(p for p in resp.data if p['partner_name'] == 'Test')
        self.assertEqual(len(bob_data['events']), 2)

    @patch('calendar_app.views.get_events', return_value=MOCK_EVENTS)
    def test_events_excludes_pending_partners(self, mock_get):
        """Partners with pending status are excluded."""
        from relationship_app.tests.helpers import create_partnership
        charlie = create_user(email='charlie@example.com', first_name='Charlie')
        create_partnership(self.alice, charlie)  # defaults to pending
        create_calendar_connection(charlie)
        create_calendar_visibility(charlie, 'primary', 'Primary', is_shared=True)
        resp = self.client.get(self.url, self.params)
        names = [p['partner_name'] for p in resp.data]
        self.assertNotIn(charlie.first_name, names)

    @patch('calendar_app.views.get_events', return_value=MOCK_EVENTS)
    def test_events_excludes_soulmate(self, mock_get):
        """Self-partnership (soulmate) is excluded from partner list."""
        create_calendar_connection(self.alice)
        create_calendar_visibility(self.alice, 'primary', 'Primary', is_shared=True)
        resp = self.client.get(self.url, self.params)
        # Should have 'You' (self) and bob, NOT a soulmate entry
        names = [p['partner_name'] for p in resp.data]
        self.assertEqual(names.count('You'), 1)

    @patch('calendar_app.views.get_events', return_value=MOCK_EVENTS)
    def test_events_partner_no_connection(self, mock_get):
        """Partner without calendar connection gets empty events array."""
        create_calendar_connection(self.alice)
        create_calendar_visibility(self.alice, 'primary', 'Primary', is_shared=True)
        # Bob has no connection
        resp = self.client.get(self.url, self.params)
        bob_data = next(p for p in resp.data if p['partner_name'] == 'Test')
        self.assertEqual(len(bob_data['events']), 0)

    @patch('calendar_app.views.get_events', return_value=MOCK_EVENTS)
    def test_events_partner_no_shared_calendars(self, mock_get):
        """Partner with connection but no shared calendars gets empty events."""
        create_calendar_connection(self.alice)
        create_calendar_visibility(self.alice, 'primary', 'Primary', is_shared=True)
        create_calendar_connection(self.bob)
        create_calendar_visibility(self.bob, 'primary', 'Primary', is_shared=False)
        resp = self.client.get(self.url, self.params)
        bob_data = next(p for p in resp.data if p['partner_name'] == 'Test')
        self.assertEqual(len(bob_data['events']), 0)

    @patch('calendar_app.views.get_events', return_value=MOCK_EVENTS)
    def test_events_assigns_colors(self, mock_get):
        """Each partner entry has a color field."""
        create_calendar_connection(self.alice)
        create_calendar_visibility(self.alice, 'primary', 'Primary', is_shared=True)
        resp = self.client.get(self.url, self.params)
        for partner in resp.data:
            self.assertIn('color', partner)
            self.assertTrue(partner['color'].startswith('#'))

    def test_events_missing_params(self):
        """Missing start or end query params returns 400."""
        resp = self.client.get(self.url, {'start': '2026-12-01'})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        resp = self.client.get(self.url, {'end': '2026-12-07'})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_events_unauthenticated(self):
        """Unauthenticated request returns 401."""
        self.client.force_authenticate(user=None)
        resp = self.client.get(self.url, self.params)
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)
