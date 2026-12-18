from datetime import timedelta

import pytest
from django.utils import timezone
from rest_framework.test import APIClient

from pet_app.models import OwnedPetItem, Pet
from pet_app.pet_options import DEFAULTS
from relationship_app.models import Partnership, PartnershipStatus
from user_app.models import User


@pytest.fixture
def user(db):
    return User.objects.create_user(
        email='test@example.com',
        username='testuser',
        password='testpass123',
        first_name='Test',
    )


@pytest.fixture
def partner(db):
    return User.objects.create_user(
        email='partner@example.com',
        username='partneruser',
        password='testpass123',
        first_name='Partner',
    )


@pytest.fixture
def other_user(db):
    return User.objects.create_user(
        email='other@example.com',
        username='otheruser',
        password='testpass123',
        first_name='Other',
    )


@pytest.fixture
def partnership(user, partner):
    # The soulmate partnerships are auto-created by signals,
    # so create a non-soulmate partnership for testing.
    return Partnership.objects.create(
        initiator=user,
        partner=partner,
        status=PartnershipStatus.ACTIVE,
        relation='partner',
    )


@pytest.fixture
def soulmate_partnership(user):
    return Partnership.objects.get(
        initiator=user, partner=user,
    )


@pytest.fixture
def client(user):
    c = APIClient()
    c.force_authenticate(user=user)
    return c


@pytest.fixture
def partner_client(partner):
    c = APIClient()
    c.force_authenticate(user=partner)
    return c


@pytest.fixture
def other_client(other_user):
    c = APIClient()
    c.force_authenticate(user=other_user)
    return c


@pytest.fixture
def pet(partnership):
    defaults = DEFAULTS['cat']
    return Pet.objects.create(
        partnership=partnership,
        species='cat',
        name='Mochi',
        fur=defaults['fur'],
        eyes=defaults['eyes'],
    )


# --- Creation tests ---

@pytest.mark.django_db
class TestPetCreation:
    def test_create_cat(self, client, partnership):
        resp = client.post(
            f'/api/v1/pets/{partnership.pk}/',
            {'species': 'cat', 'name': 'Luna'},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data['species'] == 'cat'
        assert data['name'] == 'Luna'
        assert data['fur'] == 'tuxedo'
        assert data['eyes'] == 'green'

    def test_create_dog_defaults(self, client, partnership):
        resp = client.post(
            f'/api/v1/pets/{partnership.pk}/',
            {'species': 'dog'},
        )
        assert resp.status_code == 201
        data = resp.json()
        assert data['fur'] == 'golden'
        assert data['eyes'] == 'green'

    def test_cannot_create_duplicate(self, client, partnership, pet):
        resp = client.post(
            f'/api/v1/pets/{partnership.pk}/',
            {'species': 'dog'},
        )
        assert resp.status_code == 409

    def test_invalid_species_rejected(self, client, partnership):
        resp = client.post(
            f'/api/v1/pets/{partnership.pk}/',
            {'species': 'hamster'},
        )
        assert resp.status_code == 400


# --- Read tests ---

@pytest.mark.django_db
class TestPetRead:
    def test_owner_can_read(self, client, partnership, pet):
        resp = client.get(f'/api/v1/pets/{partnership.pk}/')
        assert resp.status_code == 200
        assert resp.json()['name'] == 'Mochi'

    def test_partner_can_read(self, partner_client, partnership, pet):
        resp = partner_client.get(f'/api/v1/pets/{partnership.pk}/')
        assert resp.status_code == 200

    def test_other_user_gets_404(self, other_client, partnership, pet):
        resp = other_client.get(f'/api/v1/pets/{partnership.pk}/')
        assert resp.status_code == 404

    def test_no_pet_returns_404(self, client, partnership):
        resp = client.get(f'/api/v1/pets/{partnership.pk}/')
        assert resp.status_code == 404


# --- Update tests ---

@pytest.mark.django_db
class TestPetUpdate:
    def test_update_name(self, client, partnership, pet):
        resp = client.patch(
            f'/api/v1/pets/{partnership.pk}/',
            {'name': 'Whiskers'},
            format='json',
        )
        assert resp.status_code == 200
        assert resp.json()['name'] == 'Whiskers'

    def test_wrong_species_fur_rejected(self, client, partnership, pet):
        # cat with dog fur
        resp = client.patch(
            f'/api/v1/pets/{partnership.pk}/',
            {'fur': 'golden'},
            format='json',
        )
        assert resp.status_code == 400

    def test_head_item_in_neck_slot_rejected(self, client, partnership, pet):
        resp = client.patch(
            f'/api/v1/pets/{partnership.pk}/',
            {'neck_accessory': 'top-hat'},
            format='json',
        )
        assert resp.status_code == 400

    def test_neck_item_in_head_slot_rejected(self, client, partnership, pet):
        resp = client.patch(
            f'/api/v1/pets/{partnership.pk}/',
            {'head_accessory': 'tie'},
            format='json',
        )
        assert resp.status_code == 400

    def test_unowned_fur_rejected(self, client, partnership, pet):
        resp = client.patch(
            f'/api/v1/pets/{partnership.pk}/',
            {'fur': 'lilac'},
            format='json',
        )
        assert resp.status_code == 400
        assert 'purchase' in resp.json()['fur'][0].lower()

    def test_owned_fur_accepted(self, client, partnership, pet):
        OwnedPetItem.objects.create(
            partnership=partnership,
            item_type='fur',
            item_id='lilac',
            purchased_by=partnership.initiator,
        )
        resp = client.patch(
            f'/api/v1/pets/{partnership.pk}/',
            {'fur': 'lilac'},
            format='json',
        )
        assert resp.status_code == 200
        assert resp.json()['fur'] == 'lilac'

    def test_default_fur_always_free(self, client, partnership, pet):
        # Change to lilac first (owned), then back to default tuxedo (free)
        OwnedPetItem.objects.create(
            partnership=partnership,
            item_type='fur',
            item_id='lilac',
            purchased_by=partnership.initiator,
        )
        client.patch(
            f'/api/v1/pets/{partnership.pk}/',
            {'fur': 'lilac'},
            format='json',
        )
        resp = client.patch(
            f'/api/v1/pets/{partnership.pk}/',
            {'fur': 'tuxedo'},
            format='json',
        )
        assert resp.status_code == 200

    def test_remove_accessory(self, client, partnership, pet):
        resp = client.patch(
            f'/api/v1/pets/{partnership.pk}/',
            {'head_accessory': None},
            format='json',
        )
        assert resp.status_code == 200
        assert resp.json()['head_accessory'] is None


# --- Interaction tests ---

@pytest.mark.django_db
class TestPetInteractions:
    def test_feed_updates_timestamp(self, client, partnership, pet):
        resp = client.post(
            f'/api/v1/pets/{partnership.pk}/interact/',
            {'type': 'feed'},
        )
        assert resp.status_code == 200
        assert resp.json()['last_fed_at'] is not None

    def test_play_updates_timestamp(self, client, partnership, pet):
        resp = client.post(
            f'/api/v1/pets/{partnership.pk}/interact/',
            {'type': 'play'},
        )
        assert resp.status_code == 200
        assert resp.json()['last_played_at'] is not None

    def test_pet_updates_timestamp(self, client, partnership, pet):
        resp = client.post(
            f'/api/v1/pets/{partnership.pk}/interact/',
            {'type': 'pet'},
        )
        assert resp.status_code == 200
        assert resp.json()['last_petted_at'] is not None

    def test_invalid_interaction_rejected(self, client, partnership, pet):
        resp = client.post(
            f'/api/v1/pets/{partnership.pk}/interact/',
            {'type': 'tickle'},
        )
        assert resp.status_code == 400


# --- Status tests ---

@pytest.mark.django_db
class TestPetStatus:
    def test_new_pet_is_hungry(self, pet):
        # Never fed → hungry (but not sad since never played could also be sad)
        # Actually, never played > 2 days is also true, so sad overrides
        assert pet.status == 'sad'

    def test_fed_and_played_is_happy(self, pet):
        now = timezone.now()
        pet.last_fed_at = now
        pet.last_played_at = now
        pet.save()
        assert pet.status == 'happy'

    def test_hungry_after_one_day(self, pet):
        now = timezone.now()
        pet.last_fed_at = now - timedelta(days=1, seconds=1)
        pet.last_played_at = now
        pet.save()
        assert pet.status == 'hungry'

    def test_sad_after_two_days_no_play(self, pet):
        now = timezone.now()
        pet.last_fed_at = now
        pet.last_played_at = now - timedelta(days=2, seconds=1)
        pet.save()
        assert pet.status == 'sad'

    def test_sad_overrides_hungry(self, pet):
        now = timezone.now()
        pet.last_fed_at = now - timedelta(days=1, seconds=1)
        pet.last_played_at = now - timedelta(days=2, seconds=1)
        pet.save()
        assert pet.status == 'sad'


# --- Permission tests ---

@pytest.mark.django_db
class TestPetPermissions:
    def test_other_user_cannot_create(self, other_client, partnership):
        resp = other_client.post(
            f'/api/v1/pets/{partnership.pk}/',
            {'species': 'cat'},
        )
        assert resp.status_code == 404

    def test_other_user_cannot_update(self, other_client, partnership, pet):
        resp = other_client.patch(
            f'/api/v1/pets/{partnership.pk}/',
            {'name': 'Hacked'},
            format='json',
        )
        assert resp.status_code == 404

    def test_other_user_cannot_interact(self, other_client, partnership, pet):
        resp = other_client.post(
            f'/api/v1/pets/{partnership.pk}/interact/',
            {'type': 'feed'},
        )
        assert resp.status_code == 404

    def test_partner_can_customize(self, partner_client, partnership, pet):
        resp = partner_client.patch(
            f'/api/v1/pets/{partnership.pk}/',
            {'name': 'Buddy'},
            format='json',
        )
        assert resp.status_code == 200
        assert resp.json()['name'] == 'Buddy'

    def test_partner_can_interact(self, partner_client, partnership, pet):
        resp = partner_client.post(
            f'/api/v1/pets/{partnership.pk}/interact/',
            {'type': 'play'},
        )
        assert resp.status_code == 200
