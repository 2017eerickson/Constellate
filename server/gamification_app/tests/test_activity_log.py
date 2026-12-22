from datetime import timedelta
from unittest.mock import patch

from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from gamification_app.models import ActivityLog, ActivityLogRead, SkinDefinition, SkinSlot, OwnedSkin
from pet_app.models import Pet
from pet_app.pet_options import DEFAULTS

from .helpers import create_active_partnership, create_user


def _make_log(partnership, user, **kwargs):
    """Helper to create an ActivityLog with sensible defaults."""
    defaults = {
        'activity_type': 'affection',
        'description': 'sent a kiss',
        'stardust_earned': 10,
    }
    defaults.update(kwargs)
    return ActivityLog.objects.create(
        partnership=partnership, user=user, **defaults,
    )


def _make_pet(partnership, species='cat', name='Mochi'):
    defaults = DEFAULTS[species]
    return Pet.objects.create(
        partnership=partnership,
        species=species,
        name=name,
        fur=defaults['fur'],
        eyes=defaults['eyes'],
    )


def _make_skin(slot=SkinSlot.BASE_COLOR, slug='test-skin', price=50, **kwargs):
    defaults = {
        'name': 'Test Skin',
        'description': 'A test skin',
        'visual_config': {'gradient_colors': ['#ff0000', '#00ff00', '#0000ff']},
        'sort_order': 0,
        'is_active': True,
    }
    defaults.update(kwargs)
    return SkinDefinition.objects.create(
        slot=slot, slug=slug, price=price, **defaults,
    )


# ---------------------------------------------------------------------------
# Model Tests
# ---------------------------------------------------------------------------
class ActivityLogModelTests(TestCase):
    def setUp(self):
        self.alice = create_user(email='alice@example.com', first_name='Alice')
        self.bob = create_user(email='bob@example.com', first_name='Bob')
        self.partnership = create_active_partnership(self.alice, self.bob)

    def test_activity_log_creation(self):
        """ActivityLog stores all fields correctly."""
        log = _make_log(
            self.partnership, self.alice,
            activity_type='affection',
            description='sent a kiss',
            stardust_earned=10,
        )
        self.assertEqual(log.partnership, self.partnership)
        self.assertEqual(log.user, self.alice)
        self.assertEqual(log.activity_type, 'affection')
        self.assertEqual(log.description, 'sent a kiss')
        self.assertEqual(log.stardust_earned, 10)
        self.assertIsNotNone(log.created_at)

    def test_ordering_newest_first(self):
        """Default ordering is -created_at (newest first)."""
        log1 = _make_log(self.partnership, self.alice, description='first')
        log2 = _make_log(self.partnership, self.alice, description='second')
        logs = list(ActivityLog.objects.all())
        self.assertEqual(logs[0].pk, log2.pk)
        self.assertEqual(logs[1].pk, log1.pk)


# ---------------------------------------------------------------------------
# GET /api/v1/shop/<partnership_id>/activity-log/
# ---------------------------------------------------------------------------
class ActivityLogAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com', first_name='Alice')
        self.bob = create_user(email='bob@example.com', first_name='Bob')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.client.force_authenticate(user=self.alice)
        self.url = f'/api/v1/shop/{self.partnership.pk}/activity-log/'

    def test_list_returns_200(self):
        """GET returns 200 for authenticated partnership member."""
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

    def test_list_returns_logs_for_partnership(self):
        """GET returns partner's logs belonging to the requested partnership."""
        _make_log(self.partnership, self.bob)
        _make_log(self.partnership, self.bob)
        resp = self.client.get(self.url)
        self.assertEqual(len(resp.data), 2)

    def test_list_excludes_other_partnerships(self):
        """Logs from other partnerships are not returned."""
        charlie = create_user(email='charlie@example.com')
        other_partnership = create_active_partnership(self.alice, charlie)
        _make_log(self.partnership, self.bob)
        _make_log(other_partnership, charlie)
        resp = self.client.get(self.url)
        self.assertEqual(len(resp.data), 1)

    def test_list_ordered_newest_first(self):
        """Results are ordered by most recent first."""
        log1 = _make_log(self.partnership, self.bob, description='first')
        log2 = _make_log(self.partnership, self.bob, description='second')
        resp = self.client.get(self.url)
        self.assertEqual(resp.data[0]['id'], log2.pk)
        self.assertEqual(resp.data[1]['id'], log1.pk)

    def test_list_limited_to_50(self):
        """Returns max 50 entries even if more exist."""
        for i in range(55):
            _make_log(self.partnership, self.bob, description=f'log {i}')
        resp = self.client.get(self.url)
        self.assertEqual(len(resp.data), 50)

    def test_response_fields(self):
        """Each entry has the expected fields."""
        _make_log(self.partnership, self.bob)
        resp = self.client.get(self.url)
        entry = resp.data[0]
        for field in ('id', 'user', 'user_name', 'activity_type',
                      'description', 'stardust_earned', 'created_at'):
            self.assertIn(field, entry)

    def test_user_name_populated(self):
        """user_name matches the partner's first_name."""
        _make_log(self.partnership, self.bob)
        resp = self.client.get(self.url)
        self.assertEqual(resp.data[0]['user_name'], 'Bob')

    def test_requires_auth(self):
        """Unauthenticated request returns 401."""
        self.client.force_authenticate(user=None)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_requires_membership(self):
        """Non-member of partnership gets 404."""
        charlie = create_user(email='charlie@example.com')
        self.client.force_authenticate(user=charlie)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_nonexistent_partnership(self):
        """Non-existent partnership_id returns 404."""
        resp = self.client.get('/api/v1/shop/99999/activity-log/')
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_shows_only_partner_logs(self):
        """Only the other partner's logs are shown, not the requesting user's."""
        _make_log(self.partnership, self.alice, description='alice action')
        _make_log(self.partnership, self.bob, description='bob action')
        resp = self.client.get(self.url)
        descriptions = {entry['description'] for entry in resp.data}
        self.assertNotIn('alice action', descriptions)
        self.assertIn('bob action', descriptions)
        self.assertEqual(len(resp.data), 1)

    def test_list_excludes_own_activities(self):
        """User's own logs do not appear in their activity list."""
        _make_log(self.partnership, self.alice, description='my action')
        resp = self.client.get(self.url)
        self.assertEqual(len(resp.data), 0)

    def test_list_shows_partner_activities(self):
        """Partner's logs appear in the user's activity list."""
        _make_log(self.partnership, self.bob, description='partner action')
        resp = self.client.get(self.url)
        self.assertEqual(len(resp.data), 1)
        self.assertEqual(resp.data[0]['description'], 'partner action')


# ---------------------------------------------------------------------------
# Integration: activities create ActivityLog entries
# ---------------------------------------------------------------------------
class ActivityLogIntegrationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com', first_name='Alice')
        self.bob = create_user(email='bob@example.com', first_name='Bob')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.client.force_authenticate(user=self.alice)

    def test_affection_creates_log(self):
        """Sending affection creates an ActivityLog with type='affection' and stardust=10."""
        url = f'/api/v1/activities/{self.partnership.pk}/affection/send/'
        resp = self.client.post(url, {'type': 'kiss'})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        log = ActivityLog.objects.filter(
            partnership=self.partnership,
            activity_type='affection',
        ).first()
        self.assertIsNotNone(log)
        self.assertEqual(log.user, self.alice)
        self.assertEqual(log.stardust_earned, 10)
        self.assertIn('kiss', log.description)

    def test_mood_creates_log(self):
        """Setting mood creates an ActivityLog with type='mood' and stardust=5."""
        url = f'/api/v1/activities/{self.partnership.pk}/mood/'
        resp = self.client.post(url, {'mood': 'happy'})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        log = ActivityLog.objects.filter(
            partnership=self.partnership,
            activity_type='mood',
        ).first()
        self.assertIsNotNone(log)
        self.assertEqual(log.user, self.alice)
        self.assertEqual(log.stardust_earned, 5)
        self.assertIn('happy', log.description)

    def test_pet_interaction_creates_log(self):
        """Pet interaction creates an ActivityLog with type='pet_interaction' and stardust=5."""
        _make_pet(self.partnership)
        url = f'/api/v1/pets/{self.partnership.pk}/interact/'
        resp = self.client.post(url, {'type': 'feed'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        log = ActivityLog.objects.filter(
            partnership=self.partnership,
            activity_type='pet_interaction',
        ).first()
        self.assertIsNotNone(log)
        self.assertEqual(log.user, self.alice)
        self.assertEqual(log.stardust_earned, 5)
        self.assertIn('fed', log.description)

    def test_skin_purchase_creates_log(self):
        """Purchasing a skin creates an ActivityLog with type='skin_purchase' and negative stardust."""
        skin = _make_skin(price=50)
        self.partnership.stardust.total = 200
        self.partnership.stardust.save()
        url = f'/api/v1/shop/{self.partnership.pk}/purchase/'
        resp = self.client.post(url, {'skin_id': skin.pk})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        log = ActivityLog.objects.filter(
            partnership=self.partnership,
            activity_type='skin_purchase',
        ).first()
        self.assertIsNotNone(log)
        self.assertEqual(log.user, self.alice)
        self.assertEqual(log.stardust_earned, -50)


# ---------------------------------------------------------------------------
# GET /api/v1/shop/<partnership_id>/activity-log/unread-count/
# ---------------------------------------------------------------------------
class ActivityLogUnreadCountTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com', first_name='Alice')
        self.bob = create_user(email='bob@example.com', first_name='Bob')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.client.force_authenticate(user=self.alice)
        self.url = f'/api/v1/shop/{self.partnership.pk}/activity-log/unread-count/'
        self.list_url = f'/api/v1/shop/{self.partnership.pk}/activity-log/'

    def test_unread_count_all_when_never_viewed(self):
        """Returns count of partner's logs when user has never viewed the history."""
        _make_log(self.partnership, self.alice)  # own — excluded
        _make_log(self.partnership, self.bob)    # partner — counted
        _make_log(self.partnership, self.bob)    # partner — counted
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['unread_count'], 2)

    def test_unread_count_zero_after_viewing(self):
        """Returns 0 after user views the activity log."""
        _make_log(self.partnership, self.bob)
        _make_log(self.partnership, self.bob)
        # View the log (marks as read)
        self.client.get(self.list_url)
        # Now check unread count
        resp = self.client.get(self.url)
        self.assertEqual(resp.data['unread_count'], 0)

    def test_unread_count_increments_after_new_activity(self):
        """New partner logs after viewing increase the unread count."""
        _make_log(self.partnership, self.bob)
        # View the log
        self.client.get(self.list_url)
        # Create new activity by partner after viewing
        _make_log(self.partnership, self.bob, description='new action')
        resp = self.client.get(self.url)
        self.assertEqual(resp.data['unread_count'], 1)

    def test_viewing_log_marks_as_read(self):
        """GET activity-log creates/updates ActivityLogRead for the user."""
        self.assertFalse(
            ActivityLogRead.objects.filter(
                partnership=self.partnership, user=self.alice,
            ).exists()
        )
        self.client.get(self.list_url)
        self.assertTrue(
            ActivityLogRead.objects.filter(
                partnership=self.partnership, user=self.alice,
            ).exists()
        )

    def test_unread_count_per_user(self):
        """Each partner has an independent unread count (only partner's logs count)."""
        _make_log(self.partnership, self.alice)  # Alice's log — Bob sees it, Alice doesn't
        _make_log(self.partnership, self.bob)    # Bob's log — Alice sees it, Bob doesn't
        # Alice views the log (sees only Bob's 1 log, marks as read)
        self.client.get(self.list_url)
        # Alice's unread is 0
        resp = self.client.get(self.url)
        self.assertEqual(resp.data['unread_count'], 0)
        # Bob hasn't viewed — sees Alice's 1 log as unread
        self.client.force_authenticate(user=self.bob)
        bob_url = f'/api/v1/shop/{self.partnership.pk}/activity-log/unread-count/'
        resp = self.client.get(bob_url)
        self.assertEqual(resp.data['unread_count'], 1)

    def test_unread_count_requires_auth(self):
        """Unauthenticated request returns 401."""
        self.client.force_authenticate(user=None)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_unread_count_requires_membership(self):
        """Non-member gets 404."""
        charlie = create_user(email='charlie@example.com')
        self.client.force_authenticate(user=charlie)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_unread_count_excludes_own_activities(self):
        """User's own logs do not increase their unread count."""
        _make_log(self.partnership, self.alice)  # own log
        resp = self.client.get(self.url)
        self.assertEqual(resp.data['unread_count'], 0)

    def test_unread_count_includes_partner_activities(self):
        """Partner's logs increase the user's unread count."""
        _make_log(self.partnership, self.bob)  # partner log
        resp = self.client.get(self.url)
        self.assertEqual(resp.data['unread_count'], 1)
