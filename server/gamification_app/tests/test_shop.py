from django.db import IntegrityError
from django.test import TestCase
from rest_framework import status
from rest_framework.test import APIClient

from gamification_app.models import (
    EquippedSkin,
    OwnedSkin,
    SkinDefinition,
    SkinSlot,
    StardustTransaction,
)

from .helpers import create_active_partnership, create_user


def _make_skin(slot=SkinSlot.BASE_COLOR, slug='test-skin', price=50, **kwargs):
    """Helper to create a SkinDefinition with sensible defaults."""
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
# Model Constraint Tests
# ---------------------------------------------------------------------------
class SkinDefinitionModelTests(TestCase):
    def test_skin_definition_creation(self):
        """SkinDefinition stores all fields including JSONField correctly."""
        skin = _make_skin()
        self.assertEqual(skin.slot, SkinSlot.BASE_COLOR)
        self.assertEqual(skin.slug, 'test-skin')
        self.assertEqual(skin.price, 50)
        self.assertEqual(
            skin.visual_config,
            {'gradient_colors': ['#ff0000', '#00ff00', '#0000ff']},
        )
        self.assertTrue(skin.is_active)


class OwnedSkinModelTests(TestCase):
    def setUp(self):
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.skin = _make_skin()

    def test_cannot_own_same_skin_twice(self):
        """unique_together(partnership, skin) prevents duplicate purchases."""
        OwnedSkin.objects.create(
            partnership=self.partnership, skin=self.skin,
            purchased_by=self.alice,
        )
        with self.assertRaises(IntegrityError):
            OwnedSkin.objects.create(
                partnership=self.partnership, skin=self.skin,
                purchased_by=self.bob,
            )


class EquippedSkinModelTests(TestCase):
    def setUp(self):
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.skin = _make_skin()

    def test_one_equipped_skin_per_slot(self):
        """unique_together(partnership, slot) enforces one skin per slot."""
        skin2 = _make_skin(slug='test-skin-2')
        EquippedSkin.objects.create(
            partnership=self.partnership, slot=SkinSlot.BASE_COLOR,
            skin=self.skin,
        )
        with self.assertRaises(IntegrityError):
            EquippedSkin.objects.create(
                partnership=self.partnership, slot=SkinSlot.BASE_COLOR,
                skin=skin2,
            )


class StardustTransactionModelTests(TestCase):
    def setUp(self):
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)

    def test_stardust_transaction_logging(self):
        """Transaction records store amount, reason, and reference correctly."""
        txn = StardustTransaction.objects.create(
            partnership=self.partnership, amount=-50,
            reason='skin_purchase', reference_id=1,
        )
        self.assertEqual(txn.amount, -50)
        self.assertEqual(txn.reason, 'skin_purchase')
        self.assertEqual(txn.reference_id, 1)
        self.assertIsNotNone(txn.created_at)


# ---------------------------------------------------------------------------
# GET /api/v1/shop/<partnership_id>/catalog/
# ---------------------------------------------------------------------------
class SkinCatalogTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.client.force_authenticate(user=self.alice)
        self.url = f'/api/v1/shop/{self.partnership.pk}/catalog/'
        # Clear seed data so tests control the catalog exactly
        SkinDefinition.objects.all().delete()
        # Create one skin per slot
        self.base_skin = _make_skin(
            SkinSlot.BASE_COLOR, 'test-base', 50,
        )
        self.surface_skin = _make_skin(
            SkinSlot.SURFACE_TEXTURE, 'test-surface', 50,
        )
        self.atmo_skin = _make_skin(
            SkinSlot.ATMOSPHERE, 'test-atmo', 75,
        )
        self.accessory_skin = _make_skin(
            SkinSlot.CELESTIAL_ACCESSORY, 'test-accessory', 75,
        )

    def test_catalog_returns_grouped_by_slot(self):
        """Response has 4 slot keys, each containing the right skins."""
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIn('base_color', resp.data)
        self.assertIn('surface_texture', resp.data)
        self.assertIn('atmosphere', resp.data)
        self.assertIn('celestial_accessory', resp.data)
        self.assertEqual(len(resp.data['base_color']), 1)
        self.assertEqual(len(resp.data['surface_texture']), 1)

    def test_catalog_excludes_inactive_skins(self):
        """Skins with is_active=False are hidden from the catalog."""
        self.base_skin.is_active = False
        self.base_skin.save()
        resp = self.client.get(self.url)
        self.assertEqual(len(resp.data['base_color']), 0)

    def test_catalog_shows_owned_status(self):
        """is_owned is True for skins the partnership has purchased."""
        OwnedSkin.objects.create(
            partnership=self.partnership, skin=self.base_skin,
            purchased_by=self.alice,
        )
        resp = self.client.get(self.url)
        skin_data = resp.data['base_color'][0]
        self.assertTrue(skin_data['is_owned'])

    def test_catalog_shows_equipped_status(self):
        """is_equipped is True for the active skin in that slot."""
        OwnedSkin.objects.create(
            partnership=self.partnership, skin=self.base_skin,
            purchased_by=self.alice,
        )
        EquippedSkin.objects.create(
            partnership=self.partnership, slot=SkinSlot.BASE_COLOR,
            skin=self.base_skin,
        )
        resp = self.client.get(self.url)
        skin_data = resp.data['base_color'][0]
        self.assertTrue(skin_data['is_equipped'])

    def test_catalog_empty_when_no_active_skins(self):
        """All skins deactivated returns 4 empty arrays without crashing."""
        SkinDefinition.objects.update(is_active=False)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        for slot in ('base_color', 'surface_texture', 'atmosphere', 'celestial_accessory'):
            self.assertEqual(resp.data[slot], [])

    def test_catalog_requires_auth(self):
        """Unauthenticated request returns 401."""
        self.client.force_authenticate(user=None)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_401_UNAUTHORIZED)

    def test_catalog_requires_partnership_membership(self):
        """Non-member of partnership gets 404."""
        charlie = create_user(email='charlie@example.com')
        self.client.force_authenticate(user=charlie)
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)


# ---------------------------------------------------------------------------
# POST /api/v1/shop/<partnership_id>/purchase/
# ---------------------------------------------------------------------------
class PurchaseSkinTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.client.force_authenticate(user=self.alice)
        self.url = f'/api/v1/shop/{self.partnership.pk}/purchase/'
        self.skin = _make_skin(price=50)
        # Give the partnership enough stardust
        self.partnership.stardust.total = 200
        self.partnership.stardust.save()

    def test_purchase_success(self):
        """Successful purchase creates OwnedSkin, deducts stardust, logs transaction."""
        resp = self.client.post(self.url, {'skin_id': self.skin.pk})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        # Skin is now owned
        self.assertTrue(
            OwnedSkin.objects.filter(
                partnership=self.partnership, skin=self.skin,
            ).exists()
        )
        # Stardust deducted
        self.partnership.stardust.refresh_from_db()
        self.assertEqual(self.partnership.stardust.total, 150)
        # Transaction logged
        self.assertTrue(
            StardustTransaction.objects.filter(
                partnership=self.partnership, amount=-50,
                reason='skin_purchase',
            ).exists()
        )
        # Response includes new balance
        self.assertEqual(resp.data['stardust_balance'], 150)

    def test_purchase_exact_balance(self):
        """Balance equals price: succeeds and leaves 0 stardust."""
        self.partnership.stardust.total = 50
        self.partnership.stardust.save()
        resp = self.client.post(self.url, {'skin_id': self.skin.pk})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        self.partnership.stardust.refresh_from_db()
        self.assertEqual(self.partnership.stardust.total, 0)

    def test_purchase_one_short(self):
        """Balance is price-1: returns 400 and stardust unchanged."""
        self.partnership.stardust.total = 49
        self.partnership.stardust.save()
        resp = self.client.post(self.url, {'skin_id': self.skin.pk})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.partnership.stardust.refresh_from_db()
        self.assertEqual(self.partnership.stardust.total, 49)

    def test_purchase_insufficient_stardust(self):
        """Zero stardust returns 400 with error message."""
        self.partnership.stardust.total = 0
        self.partnership.stardust.save()
        resp = self.client.post(self.url, {'skin_id': self.skin.pk})
        self.assertEqual(resp.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn('error', resp.data)

    def test_purchase_already_owned(self):
        """Double-purchasing returns 409 Conflict."""
        OwnedSkin.objects.create(
            partnership=self.partnership, skin=self.skin,
            purchased_by=self.alice,
        )
        resp = self.client.post(self.url, {'skin_id': self.skin.pk})
        self.assertEqual(resp.status_code, status.HTTP_409_CONFLICT)

    def test_purchase_inactive_skin(self):
        """Inactive skin returns 404."""
        self.skin.is_active = False
        self.skin.save()
        resp = self.client.post(self.url, {'skin_id': self.skin.pk})
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_purchase_nonexistent_skin(self):
        """Invalid skin_id returns 404."""
        resp = self.client.post(self.url, {'skin_id': 99999})
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_purchase_records_buyer(self):
        """purchased_by tracks which partner bought the skin."""
        resp = self.client.post(self.url, {'skin_id': self.skin.pk})
        self.assertEqual(resp.status_code, status.HTTP_201_CREATED)
        owned = OwnedSkin.objects.get(
            partnership=self.partnership, skin=self.skin,
        )
        self.assertEqual(owned.purchased_by, self.alice)


# ---------------------------------------------------------------------------
# POST /api/v1/shop/<partnership_id>/equip/
# ---------------------------------------------------------------------------
class EquipSkinTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.client.force_authenticate(user=self.alice)
        self.url = f'/api/v1/shop/{self.partnership.pk}/equip/'
        self.skin = _make_skin()
        OwnedSkin.objects.create(
            partnership=self.partnership, skin=self.skin,
            purchased_by=self.alice,
        )

    def test_equip_owned_skin(self):
        """Equipping an owned skin creates EquippedSkin and returns loadout."""
        resp = self.client.post(self.url, {'skin_id': self.skin.pk})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertTrue(
            EquippedSkin.objects.filter(
                partnership=self.partnership, slot=SkinSlot.BASE_COLOR,
                skin=self.skin,
            ).exists()
        )
        self.assertIn('base_color', resp.data)
        self.assertIsNotNone(resp.data['base_color'])

    def test_equip_replaces_same_slot(self):
        """Equipping a new skin in an occupied slot swaps it; old stays owned."""
        skin2 = _make_skin(slug='skin-2')
        OwnedSkin.objects.create(
            partnership=self.partnership, skin=skin2,
            purchased_by=self.alice,
        )
        # Equip first skin
        self.client.post(self.url, {'skin_id': self.skin.pk})
        # Equip second skin in same slot
        resp = self.client.post(self.url, {'skin_id': skin2.pk})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        # Only skin2 is equipped
        equipped = EquippedSkin.objects.get(
            partnership=self.partnership, slot=SkinSlot.BASE_COLOR,
        )
        self.assertEqual(equipped.skin, skin2)
        # First skin still owned
        self.assertTrue(
            OwnedSkin.objects.filter(
                partnership=self.partnership, skin=self.skin,
            ).exists()
        )

    def test_equip_unowned_skin_fails(self):
        """Cannot equip a skin the partnership doesn't own (403)."""
        unowned = _make_skin(slug='unowned')
        resp = self.client.post(self.url, {'skin_id': unowned.pk})
        self.assertEqual(resp.status_code, status.HTTP_403_FORBIDDEN)

    def test_equip_different_slots_independently(self):
        """Equipping one slot doesn't affect other slots."""
        atmo_skin = _make_skin(
            SkinSlot.ATMOSPHERE, 'nebula', 75,
        )
        OwnedSkin.objects.create(
            partnership=self.partnership, skin=atmo_skin,
            purchased_by=self.alice,
        )
        # Equip base color
        self.client.post(self.url, {'skin_id': self.skin.pk})
        # Equip atmosphere
        resp = self.client.post(self.url, {'skin_id': atmo_skin.pk})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        # Both slots occupied
        self.assertEqual(
            EquippedSkin.objects.filter(partnership=self.partnership).count(), 2,
        )
        self.assertIsNotNone(resp.data['base_color'])
        self.assertIsNotNone(resp.data['atmosphere'])

    def test_equip_swap_between_owned_skins_same_slot(self):
        """Buy 2 base colors, swap back and forth without issues."""
        skin2 = _make_skin(slug='skin-swap')
        OwnedSkin.objects.create(
            partnership=self.partnership, skin=skin2,
            purchased_by=self.alice,
        )
        # Equip first
        self.client.post(self.url, {'skin_id': self.skin.pk})
        # Swap to second
        self.client.post(self.url, {'skin_id': skin2.pk})
        # Swap back to first
        resp = self.client.post(self.url, {'skin_id': self.skin.pk})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        equipped = EquippedSkin.objects.get(
            partnership=self.partnership, slot=SkinSlot.BASE_COLOR,
        )
        self.assertEqual(equipped.skin, self.skin)


# ---------------------------------------------------------------------------
# POST /api/v1/shop/<partnership_id>/unequip/
# ---------------------------------------------------------------------------
class UnequipSkinTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.client.force_authenticate(user=self.alice)
        self.url = f'/api/v1/shop/{self.partnership.pk}/unequip/'
        self.skin = _make_skin()
        OwnedSkin.objects.create(
            partnership=self.partnership, skin=self.skin,
            purchased_by=self.alice,
        )
        EquippedSkin.objects.create(
            partnership=self.partnership, slot=SkinSlot.BASE_COLOR,
            skin=self.skin,
        )

    def test_unequip_removes_from_slot(self):
        """Unequipping deletes EquippedSkin and returns null for that slot."""
        resp = self.client.post(self.url, {'slot': 'base_color'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertFalse(
            EquippedSkin.objects.filter(
                partnership=self.partnership, slot=SkinSlot.BASE_COLOR,
            ).exists()
        )
        self.assertIsNone(resp.data['base_color'])

    def test_unequip_empty_slot(self):
        """Unequipping an empty slot is idempotent (200)."""
        resp = self.client.post(self.url, {'slot': 'atmosphere'})
        self.assertEqual(resp.status_code, status.HTTP_200_OK)

    def test_unequip_keeps_ownership(self):
        """Skin remains in OwnedSkin after unequipping."""
        self.client.post(self.url, {'slot': 'base_color'})
        self.assertTrue(
            OwnedSkin.objects.filter(
                partnership=self.partnership, skin=self.skin,
            ).exists()
        )


# ---------------------------------------------------------------------------
# GET /api/v1/shop/<partnership_id>/loadout/
# ---------------------------------------------------------------------------
class LoadoutTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.client.force_authenticate(user=self.alice)
        self.url = f'/api/v1/shop/{self.partnership.pk}/loadout/'

    def test_loadout_empty_by_default(self):
        """All 4 slots return null for a new partnership."""
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        for slot in ('base_color', 'surface_texture', 'atmosphere', 'celestial_accessory'):
            self.assertIsNone(resp.data[slot])

    def test_loadout_shows_equipped_skins(self):
        """Each slot returns the correct skin data."""
        skin = _make_skin()
        OwnedSkin.objects.create(
            partnership=self.partnership, skin=skin,
            purchased_by=self.alice,
        )
        EquippedSkin.objects.create(
            partnership=self.partnership, slot=SkinSlot.BASE_COLOR,
            skin=skin,
        )
        resp = self.client.get(self.url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(resp.data['base_color'])
        self.assertEqual(resp.data['base_color']['slug'], 'test-skin')

    def test_loadout_includes_visual_config(self):
        """JSON rendering params come through in the response."""
        skin = _make_skin()
        OwnedSkin.objects.create(
            partnership=self.partnership, skin=skin,
            purchased_by=self.alice,
        )
        EquippedSkin.objects.create(
            partnership=self.partnership, slot=SkinSlot.BASE_COLOR,
            skin=skin,
        )
        resp = self.client.get(self.url)
        self.assertIn('visual_config', resp.data['base_color'])
        self.assertEqual(
            resp.data['base_color']['visual_config']['gradient_colors'],
            ['#ff0000', '#00ff00', '#0000ff'],
        )


# ---------------------------------------------------------------------------
# Authorization across endpoints
# ---------------------------------------------------------------------------
class ShopAuthorizationTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.charlie = create_user(email='charlie@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.skin = _make_skin()
        self.client.force_authenticate(user=self.charlie)

    def test_non_member_cannot_view_catalog(self):
        """Non-member gets 404 on catalog."""
        url = f'/api/v1/shop/{self.partnership.pk}/catalog/'
        resp = self.client.get(url)
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_non_member_cannot_purchase(self):
        """Non-member gets 404 on purchase."""
        url = f'/api/v1/shop/{self.partnership.pk}/purchase/'
        resp = self.client.post(url, {'skin_id': self.skin.pk})
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)

    def test_non_member_cannot_equip(self):
        """Non-member gets 404 on equip."""
        url = f'/api/v1/shop/{self.partnership.pk}/equip/'
        resp = self.client.post(url, {'skin_id': self.skin.pk})
        self.assertEqual(resp.status_code, status.HTTP_404_NOT_FOUND)


# ---------------------------------------------------------------------------
# Edge case: deactivated skin in loadout
# ---------------------------------------------------------------------------
class DeactivatedSkinEdgeCaseTests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.alice = create_user(email='alice@example.com')
        self.bob = create_user(email='bob@example.com')
        self.partnership = create_active_partnership(self.alice, self.bob)
        self.client.force_authenticate(user=self.alice)
        SkinDefinition.objects.all().delete()
        self.skin = _make_skin()
        OwnedSkin.objects.create(
            partnership=self.partnership, skin=self.skin,
            purchased_by=self.alice,
        )
        EquippedSkin.objects.create(
            partnership=self.partnership, slot=SkinSlot.BASE_COLOR,
            skin=self.skin,
        )

    def test_equipped_skin_still_in_loadout_after_deactivation(self):
        """Loadout returns deactivated skin; catalog hides it."""
        self.skin.is_active = False
        self.skin.save()
        # Loadout still returns the equipped skin
        loadout_url = f'/api/v1/shop/{self.partnership.pk}/loadout/'
        resp = self.client.get(loadout_url)
        self.assertEqual(resp.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(resp.data['base_color'])
        # Catalog no longer shows it
        catalog_url = f'/api/v1/shop/{self.partnership.pk}/catalog/'
        resp = self.client.get(catalog_url)
        self.assertEqual(len(resp.data['base_color']), 0)
