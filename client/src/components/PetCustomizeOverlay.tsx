import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Dimensions,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { default as Text } from './AppText';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { getPetCatalog, purchasePetItem, updatePet } from '../services/pets';
import { colors } from '../styles/colors';
import { moderateScale } from '../styles/scale';
import { SpacePet } from './pet';
import {
  type EyeId,
  type FurId,
  type HeadAccessoryId,
  type NeckAccessoryId,
  type Species,
  getFurOption,
  getEyeOption,
} from '../data/petOptions';
import type { Pet, PetCatalog, PetCatalogItem } from '../types';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const PREVIEW_SIZE = SCREEN_W * 0.55;

type ItemSlot = 'fur' | 'eyes' | 'head_accessory' | 'neck_accessory';

const SLOT_TABS: { key: ItemSlot; label: string }[] = [
  { key: 'fur', label: 'Fur' },
  { key: 'eyes', label: 'Eyes' },
  { key: 'head_accessory', label: 'Head' },
  { key: 'neck_accessory', label: 'Neck' },
];

const EMPTY_CATALOG: PetCatalog = {
  fur: [],
  eyes: [],
  head_accessory: [],
  neck_accessory: [],
};

interface PetCustomizeOverlayProps {
  visible: boolean;
  partnershipId: number;
  pet: Pet;
  currentStardust: number;
  onClose: () => void;
  onPetUpdate: (pet: Pet) => void;
  onStardustChange: (newBalance: number) => void;
}

export default function PetCustomizeOverlay({
  visible,
  partnershipId,
  pet,
  currentStardust,
  onClose,
  onPetUpdate,
  onStardustChange,
}: PetCustomizeOverlayProps) {
  const [catalog, setCatalog] = useState<PetCatalog>(EMPTY_CATALOG);
  const [selectedSlot, setSelectedSlot] = useState<ItemSlot>('fur');
  const [previewItem, setPreviewItem] = useState<PetCatalogItem | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      setPreviewItem(null);
      getPetCatalog(partnershipId)
        .then(setCatalog)
        .catch(() => {});
    }
  }, [visible, partnershipId]);

  const refreshCatalog = useCallback(() => {
    getPetCatalog(partnershipId)
      .then(setCatalog)
      .catch(() => {});
  }, [partnershipId]);

  // Build preview pet state with the previewed item swapped in
  const previewPet = useMemo(() => {
    if (!previewItem) return pet;
    return { ...pet, [previewItem.item_type]: previewItem.id };
  }, [pet, previewItem]);

  const isEquipped = useCallback((item: PetCatalogItem): boolean => {
    const currentValue = pet[item.item_type as keyof Pet];
    return currentValue === item.id;
  }, [pet]);

  const handleItemPress = useCallback((item: PetCatalogItem) => {
    if (isEquipped(item)) {
      // Already equipped — unequip for accessories, ignore for fur/eyes
      if (item.item_type === 'head_accessory' || item.item_type === 'neck_accessory') {
        setLoading(true);
        updatePet(partnershipId, { [item.item_type]: null })
          .then((updated) => {
            onPetUpdate(updated);
            setPreviewItem(null);
          })
          .catch(() => {})
          .finally(() => setLoading(false));
      }
      return;
    }

    if (item.is_owned) {
      // Equip it
      setLoading(true);
      updatePet(partnershipId, { [item.item_type]: item.id })
        .then((updated) => {
          onPetUpdate(updated);
          setPreviewItem(null);
          refreshCatalog();
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      // Preview unowned item
      setPreviewItem(item);
    }
  }, [partnershipId, isEquipped, onPetUpdate, refreshCatalog]);

  const handlePurchase = useCallback(() => {
    if (!previewItem) return;
    Alert.alert(
      'Purchase Item',
      `Buy "${previewItem.label}" for ${previewItem.price} stardust?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Buy',
          onPress: () => {
            setLoading(true);
            purchasePetItem(partnershipId, previewItem.item_type, previewItem.id)
              .then((res) => {
                onStardustChange(res.stardust_balance);
                // Equip after purchase
                return updatePet(partnershipId, { [previewItem.item_type]: previewItem.id });
              })
              .then((updated) => {
                onPetUpdate(updated);
                setPreviewItem(null);
                refreshCatalog();
              })
              .catch((err) => {
                const msg = err?.response?.data?.error || 'Purchase failed';
                Alert.alert('Error', msg);
              })
              .finally(() => setLoading(false));
          },
        },
      ],
    );
  }, [previewItem, partnershipId, onStardustChange, onPetUpdate, refreshCatalog]);

  const currentItems = catalog[selectedSlot] || [];

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Text style={styles.title}>Pet Shop</Text>
            <View style={styles.balanceRow}>
              <MaterialCommunityIcons name="star-four-points" size={moderateScale(14)} color={colors.starGlow} />
              <Text style={styles.balanceText}>{currentStardust}</Text>
            </View>
          </View>
          <Pressable style={styles.closeBtn} onPress={onClose}>
            <MaterialCommunityIcons name="close" size={moderateScale(24)} color={colors.white} />
          </Pressable>
        </View>

        {/* Live pet preview */}
        <View style={styles.previewArea}>
          <SpacePet
            species={previewPet.species as Species}
            fur={previewPet.fur as FurId}
            eyes={previewPet.eyes as EyeId}
            head={previewPet.head_accessory as HeadAccessoryId | null}
            neck={previewPet.neck_accessory as NeckAccessoryId | null}
            inShip
            size={PREVIEW_SIZE}
          />
        </View>

        {/* Slot tabs */}
        <View style={styles.tabRow}>
          {SLOT_TABS.map((tab) => (
            <Pressable
              key={tab.key}
              style={[styles.tab, selectedSlot === tab.key && styles.tabActive]}
              onPress={() => { setSelectedSlot(tab.key); setPreviewItem(null); }}
            >
              <Text style={[styles.tabText, selectedSlot === tab.key && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Item grid */}
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.grid}
          showsVerticalScrollIndicator={false}
        >
          {currentItems.map((item) => (
            <ItemCard
              key={item.id}
              item={item}
              species={pet.species}
              equipped={isEquipped(item)}
              isPreview={previewItem?.id === item.id}
              onPress={() => handleItemPress(item)}
            />
          ))}
        </ScrollView>

        {/* Purchase button */}
        {previewItem && !previewItem.is_owned && (
          <View style={styles.purchaseBar}>
            <Pressable
              style={[styles.purchaseBtn, loading && styles.purchaseBtnDisabled]}
              onPress={handlePurchase}
              disabled={loading || currentStardust < previewItem.price}
            >
              <MaterialCommunityIcons name="star-four-points" size={moderateScale(16)} color={colors.white} />
              <Text style={styles.purchaseBtnText}>
                {currentStardust < previewItem.price
                  ? `Need ${previewItem.price - currentStardust} more`
                  : `Buy for ${previewItem.price}`}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </Modal>
  );
}

// --- Item Card ---

interface ItemCardProps {
  item: PetCatalogItem;
  species: 'cat' | 'dog';
  equipped: boolean;
  isPreview: boolean;
  onPress: () => void;
}

function ItemCard({ item, species, equipped, isPreview, onPress }: ItemCardProps) {
  const swatchSize = moderateScale(36);

  // Resolve swatch color for fur/eyes
  const swatchColor = useMemo(() => {
    if (item.item_type === 'fur' && item.colors) {
      return item.colors.furMain || '#888';
    }
    if (item.item_type === 'eyes' && item.colors) {
      return item.colors.iris || '#888';
    }
    return null;
  }, [item]);

  return (
    <Pressable
      style={[
        styles.card,
        equipped && styles.cardEquipped,
        isPreview && styles.cardPreview,
      ]}
      onPress={onPress}
    >
      {/* Swatch or icon */}
      {swatchColor ? (
        <View
          style={[
            styles.swatch,
            {
              width: swatchSize,
              height: swatchSize,
              borderRadius: swatchSize / 2,
              backgroundColor: swatchColor,
            },
          ]}
        />
      ) : (
        <View
          style={[
            styles.swatch,
            styles.swatchIcon,
            {
              width: swatchSize,
              height: swatchSize,
              borderRadius: swatchSize / 2,
            },
          ]}
        >
          <MaterialCommunityIcons
            name={item.item_type === 'head_accessory' ? 'hat-fedora' : 'tshirt-crew-outline'}
            size={moderateScale(18)}
            color={colors.starGlow}
          />
        </View>
      )}

      <Text style={styles.cardName} numberOfLines={2}>{item.label}</Text>

      {equipped ? (
        <Text style={styles.cardBadgeEquipped}>Equipped</Text>
      ) : item.is_owned ? (
        <Text style={styles.cardBadgeOwned}>Owned</Text>
      ) : (
        <View style={styles.priceRow}>
          <MaterialCommunityIcons name="star-four-points" size={moderateScale(10)} color={colors.starGlow} />
          <Text style={styles.priceText}>{item.price}</Text>
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.skyDark,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingTop: moderateScale(60),
    paddingHorizontal: moderateScale(20),
  },
  headerLeft: {
    gap: moderateScale(4),
  },
  title: {
    color: colors.white,
    fontSize: moderateScale(20),
    fontWeight: '700',
  },
  balanceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(4),
  },
  balanceText: {
    color: colors.starGlow,
    fontSize: moderateScale(14),
    fontWeight: '600',
  },
  closeBtn: {
    padding: moderateScale(8),
  },
  previewArea: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: SCREEN_H * 0.3,
    paddingVertical: moderateScale(8),
  },
  tabRow: {
    flexDirection: 'row',
    paddingHorizontal: moderateScale(16),
    gap: moderateScale(8),
    marginBottom: moderateScale(12),
  },
  tab: {
    flex: 1,
    paddingVertical: moderateScale(8),
    borderRadius: moderateScale(8),
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  tabActive: {
    backgroundColor: 'rgba(179, 136, 255, 0.25)',
  },
  tabText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: moderateScale(12),
    fontWeight: '600',
  },
  tabTextActive: {
    color: colors.starGlow,
  },
  scrollArea: {
    flex: 1,
    paddingHorizontal: moderateScale(16),
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: moderateScale(10),
    paddingBottom: moderateScale(100),
  },
  card: {
    width: (SCREEN_W - moderateScale(16) * 2 - moderateScale(10)) / 2,
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: moderateScale(12),
    padding: moderateScale(10),
    alignItems: 'center',
    gap: moderateScale(6),
    borderWidth: 2,
    borderColor: 'transparent',
  },
  cardEquipped: {
    borderColor: colors.soulmateGlow,
  },
  cardPreview: {
    borderColor: colors.starGlow,
  },
  swatch: {
    overflow: 'hidden',
  },
  swatchIcon: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardName: {
    color: colors.white,
    fontSize: moderateScale(11),
    fontWeight: '600',
    textAlign: 'center',
  },
  cardBadgeEquipped: {
    color: colors.soulmateGlow,
    fontSize: moderateScale(10),
    fontWeight: '700',
  },
  cardBadgeOwned: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: moderateScale(10),
    fontWeight: '600',
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(3),
  },
  priceText: {
    color: colors.starGlow,
    fontSize: moderateScale(11),
    fontWeight: '600',
  },
  purchaseBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    paddingHorizontal: moderateScale(20),
    paddingBottom: moderateScale(40),
    paddingTop: moderateScale(16),
    backgroundColor: colors.skyDark,
  },
  purchaseBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: moderateScale(6),
    backgroundColor: colors.soulmateGlow,
    paddingVertical: moderateScale(14),
    borderRadius: moderateScale(12),
  },
  purchaseBtnDisabled: {
    opacity: 0.4,
  },
  purchaseBtnText: {
    color: colors.white,
    fontSize: moderateScale(16),
    fontWeight: '700',
  },
});
