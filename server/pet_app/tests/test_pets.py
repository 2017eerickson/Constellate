from datetime import timedelta

from django.test import TestCase
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from gamification_app.models import Stardust, StardustTransaction
from pet_app.models import OwnedPetItem, Pet
from pet_app.pet_options import DEFAULTS

from .helpers import create_active_partnership, create_user


def _make_pet(partnership, species='cat', name='Mochi'):
    """Create a pet with species defaults for testing."""
    defaults = DEFAULTS[species]
    return Pet.objects.create(
        partnership=partnership,
        species=species,
        name=name,
        fur=defaults['fur'],
        eyes=defaults['eyes'],
    )


# ---------------------------------------------------------------------------
# Creation — POST /api/v1/pets/<partnership_id>/
# ---------------------------------------------------------------------------
class PetCreationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.client.force_authenticate(user=self.alice)
        self.url = f'/api/v1/pets/{self.partnership.pk}/'

    def test_create_cat(self):
        """Cat created with tuxedo fur and green eyes (cat defaults)."""
        resp = self.client.post(self.url, {'species': 'cat', 'name': 'Luna'})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['species'], 'cat')
        self.assertEqual(resp.data['name'], 'Luna')
        self.assertEqual(resp.data['fur'], 'tuxedo')
        self.assertEqual(resp.data['eyes'], 'green')

    def test_create_dog_defaults(self):
        """Dog created with golden fur and green eyes (dog defaults)."""
        resp = self.client.post(self.url, {'species': 'dog'})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.assertEqual(resp.data['fur'], 'golden')
        self.assertEqual(resp.data['eyes'], 'green')

    def test_cannot_create_duplicate(self):
        """One pet per partnership — second create returns 409."""
        _make_pet(self.partnership)
        resp = self.client.post(self.url, {'species': 'dog'})
        self.assertEqual(resp.status_code, status.HTTP_409_CONFLICT)

    def test_invalid_species_rejected(self):
        """Only 'cat' and 'dog' are valid species."""
        resp = self.client.post(self.url, {'species': 'hamster'})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)


# ---------------------------------------------------------------------------
# Read — GET /api/v1/pets/<partnership_id>/
# ---------------------------------------------------------------------------
class PetReadTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.other = create_user(email='other@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.pet = _make_pet(self.partnership)
        self.url = f'/api/v1/pets/{self.partnership.pk}/'

    def test_owner_can_read(self):
        """Initiator of the partnership can view the pet."""
        self.client.force_authenticate(user=self.alice)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['name'], 'Mochi')

    def test_partner_can_read(self):
        """The other partner in the partnership can also view the pet."""
        self.client.force_authenticate(user=self.bob)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

    def test_other_user_gets_404(self):
        """A user not in the partnership cannot see the pet."""
        self.client.force_authenticate(user=self.other)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_no_pet_returns_404(self):
        """Partnership without a pet returns 404."""
        self.pet.delete()
        self.client.force_authenticate(user=self.alice)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)


# ---------------------------------------------------------------------------
# Update / Validation — PATCH /api/v1/pets/<partnership_id>/
# ---------------------------------------------------------------------------
class PetUpdateTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.pet = _make_pet(self.partnership)
        self.client.force_authenticate(user=self.alice)
        self.url = f'/api/v1/pets/{self.partnership.pk}/'

    def test_update_name(self):
        """Pet name can be changed via PATCH."""
        resp = self.client.patch(self.url, {'name': 'Whiskers'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['name'], 'Whiskers')

    def test_wrong_species_fur_rejected(self):
        """Cat cannot use dog-only fur (golden is dog-only)."""
        resp = self.client.patch(self.url, {'fur': 'golden'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_head_item_in_neck_slot_rejected(self):
        """Head accessories cannot be placed in the neck slot."""
        resp = self.client.patch(self.url, {'neck_accessory': 'top-hat'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_neck_item_in_head_slot_rejected(self):
        """Neck accessories cannot be placed in the head slot."""
        resp = self.client.patch(self.url, {'head_accessory': 'tie'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_unowned_fur_rejected(self):
        """Non-default fur must be purchased before equipping."""
        resp = self.client.patch(self.url, {'fur': 'lilac'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('purchase', str(resp.data['fur']).lower())

    def test_owned_fur_accepted(self):
        """Purchased fur can be equipped."""
        OwnedPetItem.objects.create(
            partnership=self.partnership, item_type='fur',
            item_id='lilac', purchased_by=self.alice,
        )
        resp = self.client.patch(self.url, {'fur': 'lilac'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['fur'], 'lilac')

    def test_default_fur_always_free(self):
        """Species default fur (tuxedo for cat) never requires purchase."""
        resp = self.client.patch(self.url, {'fur': 'tuxedo'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

    def test_remove_accessory(self):
        """Setting an accessory to null removes it."""
        resp = self.client.patch(self.url, {'head_accessory': None}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIsNone(resp.data['head_accessory'])

    def test_partner_can_customize(self):
        """Both partners can edit the shared pet — last edit wins."""
        self.client.force_authenticate(user=self.bob)
        resp = self.client.patch(self.url, {'name': 'Buddy'}, format='json')
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertEqual(resp.data['name'], 'Buddy')


# ---------------------------------------------------------------------------
# Interactions — POST /api/v1/pets/<partnership_id>/interact/
# ---------------------------------------------------------------------------
class PetInteractionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.pet = _make_pet(self.partnership)
        self.client.force_authenticate(user=self.alice)
        self.url = f'/api/v1/pets/{self.partnership.pk}/interact/'

    def test_feed_updates_timestamp(self):
        """Feeding sets last_fed_at to now."""
        resp = self.client.post(self.url, {'type': 'feed'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(resp.data['last_fed_at'])

    def test_play_updates_timestamp(self):
        """Playing sets last_played_at to now."""
        resp = self.client.post(self.url, {'type': 'play'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(resp.data['last_played_at'])

    def test_pet_updates_timestamp(self):
        """Petting sets last_petted_at to now."""
        resp = self.client.post(self.url, {'type': 'pet'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(resp.data['last_petted_at'])

    def test_invalid_interaction_rejected(self):
        """Only feed, play, and pet are valid interaction types."""
        resp = self.client.post(self.url, {'type': 'tickle'})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_partner_can_interact(self):
        """Both partners can interact with the shared pet."""
        self.client.force_authenticate(user=self.bob)
        resp = self.client.post(self.url, {'type': 'play'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)


# ---------------------------------------------------------------------------
# Status — computed property on Pet model
# ---------------------------------------------------------------------------
class PetStatusTests(TestCase):
    def setUp(self):
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.pet = _make_pet(self.partnership)

    def test_new_pet_is_sad(self):
        """Never fed or played with — both thresholds exceeded, sad wins."""
        self.assertEqual(self.pet.status, 'sad')

    def test_fed_and_played_is_happy(self):
        """Recently fed and played = happy."""
        now = timezone.now()
        self.pet.last_fed_at = now
        self.pet.last_played_at = now
        self.pet.save()
        self.assertEqual(self.pet.status, 'happy')

    def test_hungry_after_one_day(self):
        """No food for >24h but played recently = hungry."""
        now = timezone.now()
        self.pet.last_fed_at = now - timedelta(days=1, seconds=1)
        self.pet.last_played_at = now
        self.pet.save()
        self.assertEqual(self.pet.status, 'hungry')

    def test_sad_after_two_days_no_play(self):
        """No play for >48h, even if fed = sad."""
        now = timezone.now()
        self.pet.last_fed_at = now
        self.pet.last_played_at = now - timedelta(days=2, seconds=1)
        self.pet.save()
        self.assertEqual(self.pet.status, 'sad')

    def test_sad_overrides_hungry(self):
        """When both hungry and sad thresholds are exceeded, sad takes priority."""
        now = timezone.now()
        self.pet.last_fed_at = now - timedelta(days=1, seconds=1)
        self.pet.last_played_at = now - timedelta(days=2, seconds=1)
        self.pet.save()
        self.assertEqual(self.pet.status, 'sad')


# ---------------------------------------------------------------------------
# Permissions — only partnership members can access the pet
# ---------------------------------------------------------------------------
class PetPermissionTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.other = create_user(email='other@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.pet = _make_pet(self.partnership)
        # Authenticate as a user who is NOT in this partnership
        self.client.force_authenticate(user=self.other)

    def test_other_user_cannot_create(self):
        """Non-member cannot create a pet on someone else's partnership."""
        self.pet.delete()
        resp = self.client.post(
            f'/api/v1/pets/{self.partnership.pk}/',
            {'species': 'cat'},
        )
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_other_user_cannot_update(self):
        """Non-member cannot change the pet's name or appearance."""
        resp = self.client.patch(
            f'/api/v1/pets/{self.partnership.pk}/',
            {'name': 'Hacked'},
            format='json',
        )
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_other_user_cannot_interact(self):
        """Non-member cannot feed/play/pet someone else's pet."""
        resp = self.client.post(
            f'/api/v1/pets/{self.partnership.pk}/interact/',
            {'type': 'feed'},
        )
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)


# ---------------------------------------------------------------------------
# Purchase — POST /api/v1/pets/<partnership_id>/purchase/
# ---------------------------------------------------------------------------
class PetPurchaseTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.pet = _make_pet(self.partnership)
        self.stardust = Stardust.objects.get(partnership=self.partnership)
        self.stardust.total = 500
        self.stardust.save()
        self.client.force_authenticate(user=self.alice)
        self.url = f'/api/v1/pets/{self.partnership.pk}/purchase/'

    def test_successful_purchase(self):
        """Buying a fur deducts stardust and creates an OwnedPetItem."""
        resp = self.client.post(self.url, {'item_type': 'fur', 'item_id': 'lilac'})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.stardust.refresh_from_db()
        self.assertEqual(self.stardust.total, 450)
        self.assertTrue(
            OwnedPetItem.objects.filter(
                partnership=self.partnership, item_type='fur', item_id='lilac',
            ).exists()
        )

    def test_insufficient_stardust(self):
        """Purchase fails when balance is too low."""
        self.stardust.total = 10
        self.stardust.save()
        resp = self.client.post(self.url, {'item_type': 'fur', 'item_id': 'lilac'})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('insufficient', resp.data['error'].lower())

    def test_duplicate_purchase_rejected(self):
        """Cannot buy the same item twice — returns 409."""
        OwnedPetItem.objects.create(
            partnership=self.partnership, item_type='fur',
            item_id='lilac', purchased_by=self.alice,
        )
        resp = self.client.post(self.url, {'item_type': 'fur', 'item_id': 'lilac'})
        self.assertEqual(resp.status_code, status.HTTP_409_CONFLICT)

    def test_default_item_rejected(self):
        """Cannot purchase an item that is free by default."""
        resp = self.client.post(self.url, {'item_type': 'fur', 'item_id': 'tuxedo'})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('free', resp.data['error'].lower())

    def test_invalid_item_type_rejected(self):
        """Invalid item_type returns 400."""
        resp = self.client.post(self.url, {'item_type': 'wings', 'item_id': 'angel'})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_missing_item_id_rejected(self):
        """Missing item_id returns 400."""
        resp = self.client.post(self.url, {'item_type': 'fur'})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)

    def test_stardust_transaction_created(self):
        """A StardustTransaction record is logged on purchase."""
        self.client.post(self.url, {'item_type': 'eyes', 'item_id': 'blue'})
        txn = StardustTransaction.objects.filter(
            partnership=self.partnership, reason='pet_item_purchase',
        ).first()
        self.assertIsNotNone(txn)
        self.assertEqual(txn.amount, -50)


# ---------------------------------------------------------------------------
# Unauthenticated — all endpoints require login
# ---------------------------------------------------------------------------
class PetUnauthenticatedTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)

    def test_unauthenticated_returns_401(self):
        """All pet endpoints reject unauthenticated requests."""
        url = f'/api/v1/pets/{self.partnership.pk}/'
        self.assertEqual(self.client.get(url).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.post(url, {'species': 'cat'}).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.post(f'{url}interact/', {'type': 'feed'}).status_code, status.HTTP_401_UNAUTHORIZED)
        self.assertEqual(self.client.post(f'{url}purchase/', {'item_type': 'fur', 'item_id': 'lilac'}).status_code, status.HTTP_401_UNAUTHORIZED)
