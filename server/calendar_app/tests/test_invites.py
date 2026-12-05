from unittest.mock import patch

from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from calendar_app.models import EventInvite, InviteStatus

from .helpers import (
    create_active_partnership,
    create_calendar_connection,
    create_event_invite,
    create_user,
)


# ---------------------------------------------------------------------------
# GET /api/v1/calendar/invites/
# ---------------------------------------------------------------------------
class ListInvitesTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse('event-invites')
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.client.force_authenticate(user=self.bob)

    def test_list_pending_invites(self):
        """Returns invites where user is recipient and status=pending."""
        create_event_invite(self.alice, self.bob, self.partnership)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]['sender_name'], self.alice.first_name)

    def test_excludes_accepted_invites(self):
        """Accepted invites are not returned."""
        create_event_invite(
            self.alice, self.bob, self.partnership, status=InviteStatus.ACCEPTED,
        )
        resp = self.client.get(self.url)
        self.assertEqual(len(resp.data), 0)

    def test_excludes_sent_invites(self):
        """Invites sent BY the user are not returned."""
        create_event_invite(self.bob, self.alice, self.partnership)
        resp = self.client.get(self.url)
        self.assertEqual(len(resp.data), 0)

    def test_empty_list(self):
        """No invites returns empty array."""
        resp = self.client.get(self.url)
        self.assertEqual(resp.data, [])

    def test_list_unauthenticated(self):
        """Unauthenticated request returns 401."""
        self.client.force_authenticate(user=None)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)


# ---------------------------------------------------------------------------
# POST /api/v1/calendar/invites/
# ---------------------------------------------------------------------------
class SendInviteTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.url = reverse('event-invites')
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.client.force_authenticate(user=self.alice)
        self.payload = {
            'partnership_id': self.partnership.pk,
            'title': 'Dinner Date',
            'description': 'At the Italian place',
            'start_time': '2026-12-15T19:00:00Z',
            'end_time': '2026-12-15T21:00:00Z',
        }

    def test_send_invite_success(self):
        """Valid POST creates an EventInvite and returns 201."""
        resp = self.client.post(self.url, self.payload)
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertTrue(EventInvite.objects.filter(title='Dinner Date').exists())

    def test_send_invite_sets_recipient(self):
        """Recipient is automatically set to the other user in the partnership."""
        resp = self.client.post(self.url, self.payload)
        invite = EventInvite.objects.get(pk=resp.data['id'])
        self.assertEqual(invite.recipient, self.bob)

    def test_send_invite_pending_partnership(self):
        """Sending to a pending partnership returns 400."""
        from relationship_app.tests.helpers import create_partnership
        charlie = create_user(email='charlie@example.com')
        pending = create_partnership(self.alice, charlie)  # defaults to pending
        payload = {**self.payload, 'partnership_id': pending.pk}
        resp = self.client.post(self.url, payload)
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_send_invite_nonexistent_partnership(self):
        """Non-existent partnership_id returns 404."""
        payload = {**self.payload, 'partnership_id': 99999}
        resp = self.client.post(self.url, payload)
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_send_invite_not_member(self):
        """User not in the partnership returns 404."""
        charlie = create_user(email='charlie@example.com')
        self.client.force_authenticate(user=charlie)
        resp = self.client.post(self.url, self.payload)
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_send_invite_missing_fields(self):
        """Missing required fields returns 400."""
        for field in ('title', 'start_time', 'end_time', 'partnership_id'):
            payload = {**self.payload}
            del payload[field]
            resp = self.client.post(self.url, payload)
            self.assertEqual(
                resp.status_code, status.HTTP_400_BAD_REQUEST,
                f'Missing {field} should return 400',
            )

    def test_send_invite_unauthenticated(self):
        """Unauthenticated request returns 401."""
        self.client.force_authenticate(user=None)
        resp = self.client.post(self.url, self.payload)
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)


# ---------------------------------------------------------------------------
# PATCH /api/v1/calendar/invites/<pk>/
# ---------------------------------------------------------------------------
class RespondInviteTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.invite = create_event_invite(self.alice, self.bob, self.partnership)
        self.url = reverse('respond-invite', args=[self.invite.pk])
        self.client.force_authenticate(user=self.bob)

    def test_accept_invite(self):
        """Accepting changes invite status to 'accepted'."""
        resp = self.client.patch(self.url, {'status': 'accepted'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.invite.refresh_from_db()
        self.assertEqual(self.invite.status, InviteStatus.ACCEPTED)

    @patch('calendar_app.views.create_event_with_attendee')
    def test_accept_creates_google_event(self, mock_create):
        """Accepting calls create_event_with_attendee when recipient has calendar."""
        create_calendar_connection(self.bob)
        resp = self.client.patch(self.url, {'status': 'accepted'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        mock_create.assert_called_once()
        call_kwargs = mock_create.call_args
        self.assertEqual(call_kwargs.kwargs['attendee_email'], self.alice.email)

    @patch('calendar_app.views.create_event_with_attendee')
    def test_accept_without_calendar(self, mock_create):
        """Accepting without calendar connection still succeeds, no Google call."""
        resp = self.client.patch(self.url, {'status': 'accepted'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.invite.refresh_from_db()
        self.assertEqual(self.invite.status, InviteStatus.ACCEPTED)
        mock_create.assert_not_called()

    def test_decline_invite(self):
        """Declining changes invite status to 'declined'."""
        resp = self.client.patch(self.url, {'status': 'declined'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.invite.refresh_from_db()
        self.assertEqual(self.invite.status, InviteStatus.DECLINED)

    @patch('calendar_app.views.create_event_with_attendee')
    def test_decline_no_google_event(self, mock_create):
        """Declining does NOT create a Google Calendar event."""
        create_calendar_connection(self.bob)
        resp = self.client.patch(self.url, {'status': 'declined'})
        mock_create.assert_not_called()

    def test_respond_nonexistent(self):
        """Non-existent invite pk returns 404."""
        url = reverse('respond-invite', args=[99999])
        resp = self.client.patch(url, {'status': 'accepted'})
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_respond_not_recipient(self):
        """Sender cannot respond to their own invite."""
        self.client.force_authenticate(user=self.alice)
        resp = self.client.patch(self.url, {'status': 'accepted'})
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_respond_already_responded(self):
        """Responding to an already-accepted invite returns 404."""
        self.invite.status = InviteStatus.ACCEPTED
        self.invite.save()
        resp = self.client.patch(self.url, {'status': 'declined'})
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_respond_invalid_status(self):
        """Invalid status value returns 400."""
        resp = self.client.patch(self.url, {'status': 'maybe'})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_respond_unauthenticated(self):
        """Unauthenticated request returns 401."""
        self.client.force_authenticate(user=None)
        resp = self.client.patch(self.url, {'status': 'accepted'})
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)
