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
import { Canvas, Circle, LinearGradient, vec } from '@shopify/react-native-skia';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import PlanetView from './PlanetView';
import { getSkinCatalog, purchaseSkin, equipSkin, unequipSkin } from '../services/shop';
import { colors } from '../styles/colors';
import { moderateScale } from '../styles/scale';
import type { SkinCatalog, SkinDefinition, SkinLoadout, SkinSlot } from '../types';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const PREVIEW_RADIUS = SCREEN_W * 0.28;

const SLOT_TABS: { key: SkinSlot; label: string }[] = [
  { key: 'base_color', label: 'Color' },
  { key: 'surface_texture', label: 'Surface' },
  { key: 'atmosphere', label: 'Atmo' },
  { key: 'celestial_accessory', label: 'Accessory' },
];

const EMPTY_CATALOG: SkinCatalog = {
  base_color: [],
  surface_texture: [],
  atmosphere: [],
  celestial_accessory: [],
};

interface SkinShopOverlayProps {
  visible: boolean;
  partnershipId: number;
  currentStardust: number;
  loadout: SkinLoadout;
  onClose: () => void;
  onLoadoutChange: (loadout: SkinLoadout) => void;
  onStardustChange: (newBalance: number) => void;
}

export default function SkinShopOverlay({
  visible,
  partnershipId,
  currentStardust,
  loadout,
  onClose,
  onLoadoutChange,
  onStardustChange,
}: SkinShopOverlayProps) {
  const [catalog, setCatalog] = useState<SkinCatalog>(EMPTY_CATALOG);
  const [selectedSlot, setSelectedSlot] = useState<SkinSlot>('base_color');
  const [previewSkin, setPreviewSkin] = useState<SkinDefinition | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (visible) {
      setPreviewSkin(null);
      getSkinCatalog(partnershipId)
        .then(setCatalog)
        .catch(() => {});
    }
  }, [visible, partnershipId]);

  // Build a preview loadout: the real loadout with the preview skin swapped in
  const previewLoadout = useMemo<SkinLoadout>(() => {
    if (!previewSkin) return loadout;
    return { ...loadout, [previewSkin.slot]: previewSkin };
  }, [loadout, previewSkin]);

  const handleSkinPress = useCallback((skin: SkinDefinition) => {
    if (skin.is_equipped) {
      // Unequip
      setLoading(true);
      unequipSkin(partnershipId, skin.slot)
        .then((newLoadout) => {
          onLoadoutChange(newLoadout);
          setPreviewSkin(null);
          refreshCatalog();
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } else if (skin.is_owned) {
      // Equip
      setLoading(true);
      equipSkin(partnershipId, skin.id)
        .then((newLoadout) => {
          onLoadoutChange(newLoadout);
          setPreviewSkin(null);
          refreshCatalog();
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } else {
      // Preview it, then prompt purchase
      setPreviewSkin(skin);
    }
  }, [partnershipId, onLoadoutChange]);

  const handlePurchase = useCallback(() => {
    if (!previewSkin) return;
    Alert.alert(
      'Purchase Skin',
      `Buy "${previewSkin.name}" for ${previewSkin.price} stardust?`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Buy',
          onPress: () => {
            setLoading(true);
            purchaseSkin(partnershipId, previewSkin.id)
              .then((res) => {
                onStardustChange(res.stardust_balance);
                return equipSkin(partnershipId, res.owned_skin.id);
              })
              .then((newLoadout) => {
                onLoadoutChange(newLoadout);
                setPreviewSkin(null);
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
  }, [previewSkin, partnershipId, onStardustChange]);

  const refreshCatalog = useCallback(() => {
    getSkinCatalog(partnershipId)
      .then(setCatalog)
      .catch(() => {});
  }, [partnershipId]);

  const currentSkins = catalog[selectedSlot] || [];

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
            <Text style={styles.title}>Planet Shop</Text>
            <View style={styles.balanceRow}>
              <MaterialCommunityIcons name="star-four-points" size={moderateScale(14)} color={colors.starGlow} />
              <Text style={styles.balanceText}>{currentStardust}</Text>
            </View>
          </View>
          <Pressable style={styles.closeBtn} onPress={onClose}>
            <MaterialCommunityIcons name="close" size={moderateScale(24)} color={colors.white} />
          </Pressable>
        </View>

        {/* Live planet preview */}
        <View style={styles.previewArea} pointerEvents="none">
          <PlanetView
            partnershipId={partnershipId}
            loadout={previewLoadout}
            radius={PREVIEW_RADIUS}
          />
        </View>

        {/* Slot tabs */}
        <View style={styles.tabRow}>
          {SLOT_TABS.map((tab) => (
            <Pressable
              key={tab.key}
              style={[styles.tab, selectedSlot === tab.key && styles.tabActive]}
              onPress={() => { setSelectedSlot(tab.key); setPreviewSkin(null); }}
            >
              <Text style={[styles.tabText, selectedSlot === tab.key && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {/* Skin grid */}
        <ScrollView
          style={styles.scrollArea}
          contentContainerStyle={styles.grid}
          showsVerticalScrollIndicator={false}
        >
          {currentSkins.map((skin) => (
            <SkinCard
              key={skin.id}
              skin={skin}
              isPreview={previewSkin?.id === skin.id}
              onPress={() => handleSkinPress(skin)}
              onLongPress={() => setPreviewSkin(skin)}
            />
          ))}
        </ScrollView>

        {/* Purchase button (shown when previewing an unowned skin) */}
        {previewSkin && !previewSkin.is_owned && (
          <View style={styles.purchaseBar}>
            <Pressable
              style={[styles.purchaseBtn, loading && styles.purchaseBtnDisabled]}
              onPress={handlePurchase}
              disabled={loading || currentStardust < previewSkin.price}
            >
              <MaterialCommunityIcons name="star-four-points" size={moderateScale(16)} color={colors.white} />
              <Text style={styles.purchaseBtnText}>
                {currentStardust < previewSkin.price
                  ? `Need ${previewSkin.price - currentStardust} more`
                  : `Buy for ${previewSkin.price}`}
              </Text>
            </Pressable>
          </View>
        )}
      </View>
    </Modal>
  );
}

// --- Skin Card ---

interface SkinCardProps {
  skin: SkinDefinition;
  isPreview: boolean;
  onPress: () => void;
  onLongPress: () => void;
}

function SkinCard({ skin, isPreview, onPress, onLongPress }: SkinCardProps) {
  const swatchSize = moderateScale(40);

  return (
    <Pressable
      style={[
        styles.card,
        skin.is_equipped && styles.cardEquipped,
        isPreview && styles.cardPreview,
      ]}
      onPress={onPress}
      onLongPress={onLongPress}
    >
      {/* Color swatch */}
      <View style={[styles.swatch, { width: swatchSize, height: swatchSize, borderRadius: swatchSize / 2 }]}>
        {skin.slot === 'base_color' && skin.visual_config?.gradient_colors ? (
          <Canvas style={{ width: swatchSize, height: swatchSize }}>
            <Circle cx={swatchSize / 2} cy={swatchSize / 2} r={swatchSize / 2}>
              <LinearGradient
                start={vec(0, 0)}
                end={vec(swatchSize, swatchSize)}
                colors={skin.visual_config.gradient_colors}
              />
            </Circle>
          </Canvas>
        ) : (
          <View style={[styles.swatchFallback, { borderRadius: swatchSize / 2 }]}>
            <MaterialCommunityIcons
              name={
                skin.slot === 'surface_texture' ? 'terrain' :
                skin.slot === 'atmosphere' ? 'weather-fog' :
                'orbit-variant'
              }
              size={moderateScale(20)}
              color={colors.starGlow}
            />
          </View>
        )}
      </View>

      <Text style={styles.cardName} numberOfLines={2}>{skin.name}</Text>

      {skin.is_equipped ? (
        <Text style={styles.cardBadgeEquipped}>Equipped</Text>
      ) : skin.is_owned ? (
        <Text style={styles.cardBadgeOwned}>Owned</Text>
      ) : (
        <View style={styles.priceRow}>
          <MaterialCommunityIcons name="star-four-points" size={moderateScale(10)} color={colors.starGlow} />
          <Text style={styles.priceText}>{skin.price}</Text>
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
    minHeight: SCREEN_H * 0.4,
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
  swatchFallback: {
    flex: 1,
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
