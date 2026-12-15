import React, { useMemo, useState } from 'react';
import { Dimensions, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { AppText as Text } from '../components';
import { Canvas, vec } from '@shopify/react-native-skia';
import PlanetView from '../components/PlanetView';
import { colors } from '../styles/colors';
import { moderateScale } from '../styles/scale';
import type { SkinDefinition, SkinLoadout, SkinSlot } from '../types';
import rawSkins from '../data/skins_drop01.json';

const { width: SCREEN_W } = Dimensions.get('window');
const PREVIEW_RADIUS = SCREEN_W * 0.2;
const ORBIT_RADIUS = PREVIEW_RADIUS + moderateScale(40);
const ORBIT_DOT_SIZE = moderateScale(14);
const COS45 = Math.cos(Math.PI / 4);
const SIN45 = Math.sin(Math.PI / 4);

const SLOT_TABS: { key: SkinSlot; label: string }[] = [
  { key: 'base_color', label: 'Color' },
  { key: 'surface_texture', label: 'Surface' },
  { key: 'atmosphere', label: 'Atmo' },
  { key: 'celestial_accessory', label: 'Accessory' },
];

const EMPTY_LOADOUT: SkinLoadout = {
  base_color: null,
  surface_texture: null,
  atmosphere: null,
  celestial_accessory: null,
};

const skinsBySlot = (rawSkins as SkinDefinition[]).reduce<Record<SkinSlot, SkinDefinition[]>>(
  (acc, skin) => {
    acc[skin.slot].push(skin);
    return acc;
  },
  { base_color: [], surface_texture: [], atmosphere: [], celestial_accessory: [] },
);

export default function SkinPreviewScreen() {
  const [selectedSlot, setSelectedSlot] = useState<SkinSlot>('base_color');
  const [loadout, setLoadout] = useState<SkinLoadout>(EMPTY_LOADOUT);

  const currentSkins = skinsBySlot[selectedSlot];

  const toggleSkin = (skin: SkinDefinition) => {
    setLoadout((prev) => ({
      ...prev,
      [skin.slot]: prev[skin.slot]?.id === skin.id ? null : skin,
    }));
  };

  return (
    <View style={styles.container}>
      {/* Planet preview */}
      <View style={styles.previewArea} pointerEvents="none">
        <View style={styles.previewContainer}>
          <PlanetView partnershipId={0} loadout={loadout} radius={PREVIEW_RADIUS} />
          {/* Stars */}
          <View
            style={[
              styles.orbitDot,
              {
                left: SCREEN_W * 0.5 - ORBIT_RADIUS * COS45 - ORBIT_DOT_SIZE / 2,
                top: SCREEN_W * 0.275 - ORBIT_RADIUS * SIN45 - ORBIT_DOT_SIZE / 2,
              },
            ]}
          />
          <View
            style={[
              styles.orbitDot,
              {
                left: SCREEN_W * 0.5 + ORBIT_RADIUS * COS45 - ORBIT_DOT_SIZE / 2,
                top: SCREEN_W * 0.275 + ORBIT_RADIUS * SIN45 - ORBIT_DOT_SIZE / 2,
              },
            ]}
          />
        </View>
      </View>

      {/* Slot tabs */}
      <View style={styles.tabRow}>
        {SLOT_TABS.map((tab) => (
          <Pressable
            key={tab.key}
            style={[styles.tab, selectedSlot === tab.key && styles.tabActive]}
            onPress={() => setSelectedSlot(tab.key)}
          >
            <Text style={[styles.tabText, selectedSlot === tab.key && styles.tabTextActive]}>
              {tab.label}
            </Text>
          </Pressable>
        ))}
      </View>

      {/* Skin list */}
      <ScrollView style={styles.scrollArea} contentContainerStyle={styles.list}>
        {currentSkins.map((skin) => {
          const isSelected = loadout[skin.slot]?.id === skin.id;
          return (
            <Pressable
              key={skin.id}
              style={[styles.skinRow, isSelected && styles.skinRowSelected]}
              onPress={() => toggleSkin(skin)}
            >
              <View style={styles.skinInfo}>
                <Text style={styles.skinName}>{skin.name}</Text>
                <Text style={styles.skinDesc}>{skin.description}</Text>
              </View>
              <Text style={styles.skinPrice}>{skin.price}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.skyDark,
  },
  previewArea: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: moderateScale(80),
    paddingBottom: moderateScale(8),
    minHeight: SCREEN_W * 0.55,
  },
  previewContainer: {
    width: SCREEN_W,
    height: SCREEN_W * 0.55,
    alignItems: 'center',
    justifyContent: 'center',
  },
  orbitDot: {
    position: 'absolute',
    width: ORBIT_DOT_SIZE,
    height: ORBIT_DOT_SIZE,
    borderRadius: ORBIT_DOT_SIZE / 2,
    backgroundColor: '#FFD700',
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
  list: {
    gap: moderateScale(8),
    paddingBottom: moderateScale(40),
  },
  skinRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
    borderRadius: moderateScale(10),
    padding: moderateScale(12),
    borderWidth: 2,
    borderColor: 'transparent',
  },
  skinRowSelected: {
    borderColor: colors.starGlow,
  },
  skinInfo: {
    flex: 1,
    gap: moderateScale(2),
  },
  skinName: {
    color: colors.white,
    fontSize: moderateScale(14),
    fontWeight: '600',
  },
  skinDesc: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: moderateScale(11),
  },
  skinPrice: {
    color: colors.starGlow,
    fontSize: moderateScale(13),
    fontWeight: '600',
    marginLeft: moderateScale(12),
  },
});
