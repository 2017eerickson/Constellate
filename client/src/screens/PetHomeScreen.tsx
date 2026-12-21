import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Dimensions, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '../components';
import {
  Canvas,
  LinearGradient,
  Rect,
  vec,
} from '@shopify/react-native-skia';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRoute, useNavigation } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import { getPet, interactWithPet } from '../services/pets';
import { getPartnerships } from '../services/partnerships';
import { colors } from '../styles/colors';
import { moderateScale } from '../styles/scale';
import { SpacePet } from '../components/pet';
import PetCustomizeOverlay from '../components/PetCustomizeOverlay';
import ActivityPopup from '../components/ActivityPopup';
import type { Pet, Partnership, PetInteractionType } from '../types';
import type { EyeId, FurId, HeadAccessoryId, NeckAccessoryId, PetAction } from '../data/petOptions';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const PET_SIZE = SCREEN_W * 0.75;

type PetHomeParams = {
  PetHome: { partnershipId: number };
};

const STATUS_CONFIG: Record<string, { icon: string; label: string; color: string }> = {
  happy: { icon: 'emoticon-happy-outline', label: 'Happy', color: '#7ED68A' },
  hungry: { icon: 'food-apple-outline', label: 'Hungry', color: '#E8B840' },
  sad: { icon: 'emoticon-sad-outline', label: 'Sad', color: '#E87040' },
};

export default function PetHomeScreen() {
  const route = useRoute<RouteProp<PetHomeParams, 'PetHome'>>();
  const navigation = useNavigation();
  const { partnershipId } = route.params;

  const [pet, setPet] = useState<Pet | null>(null);
  const [partnership, setPartnership] = useState<Partnership | null>(null);
  const [action, setAction] = useState<PetAction | null>(null);
  const [shopVisible, setShopVisible] = useState(false);
  const [stardustPopupVisible, setStardustPopupVisible] = useState(false);
  const stardustEarnedRef = useRef<number>(0);
  const pendingStardustRef = useRef<boolean>(false);

  useEffect(() => {
    getPet(partnershipId).then(setPet).catch(() => {});
    getPartnerships()
      .then((ps) => {
        const found = ps.find((p) => p.id === partnershipId);
        if (found) setPartnership(found);
      })
      .catch(() => {});
  }, [partnershipId]);

  useEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          style={{ padding: moderateScale(8) }}
          onPress={() => setShopVisible(true)}
          accessibilityLabel="Customize pet"
        >
          <MaterialCommunityIcons name="palette" size={moderateScale(22)} color={colors.starGlow} />
        </Pressable>
      ),
    });
  }, [navigation]);

  const handleInteract = useCallback(async (type: PetInteractionType) => {
    if (action) return;
    setAction(type as PetAction);
    try {
      const result = await interactWithPet(partnershipId, type);
      setPet(result.pet);
      setPartnership((prev) => prev ? { ...prev, stardust: result.stardust_balance } : prev);
      stardustEarnedRef.current = result.stardust_earned;
      pendingStardustRef.current = true;
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Something went wrong';
      Alert.alert('Oops', msg);
    }
  }, [action, partnershipId]);

  const handleActionEnd = useCallback(() => {
    setAction(null);
    if (pendingStardustRef.current) {
      pendingStardustRef.current = false;
      setStardustPopupVisible(true);
    }
  }, []);

  const handlePetUpdate = useCallback((updated: Pet) => {
    setPet(updated);
  }, []);

  const handleStardustChange = useCallback((newBalance: number) => {
    setPartnership((prev) => prev ? { ...prev, stardust: newBalance } : prev);
  }, []);

  if (!pet) {
    return (
      <View style={styles.container}>
        <Canvas style={StyleSheet.absoluteFill}>
          <Rect x={0} y={0} width={SCREEN_W} height={SCREEN_H}>
            <LinearGradient
              start={vec(SCREEN_W / 2, 0)}
              end={vec(SCREEN_W / 2, SCREEN_H)}
              colors={[colors.skyPurple, colors.skyDark]}
            />
          </Rect>
        </Canvas>
      </View>
    );
  }

  const status = STATUS_CONFIG[pet.status] || STATUS_CONFIG.happy;

  return (
    <View style={styles.container}>
      {/* Background gradient */}
      <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
        <Rect x={0} y={0} width={SCREEN_W} height={SCREEN_H}>
          <LinearGradient
            start={vec(SCREEN_W / 2, 0)}
            end={vec(SCREEN_W / 2, SCREEN_H)}
            colors={[colors.skyPurple, colors.skyDark]}
          />
        </Rect>
      </Canvas>

      {/* Header */}
      <View style={styles.header}>
        <View style={styles.balanceRow}>
          <MaterialCommunityIcons name="star-four-points" size={moderateScale(14)} color={colors.starGlow} />
          <Text style={styles.balanceText}>{partnership?.stardust ?? 0}</Text>
        </View>
      </View>

      {/* Pet name + status */}
      <View style={styles.nameArea}>
        <Text style={styles.petName}>{pet.name}</Text>
        <View style={[styles.statusBadge, { backgroundColor: status.color + '22' }]}>
          <MaterialCommunityIcons
            name={status.icon as any}
            size={moderateScale(14)}
            color={status.color}
          />
          <Text style={[styles.statusText, { color: status.color }]}>{status.label}</Text>
        </View>
      </View>

      {/* SpacePet */}
      <View style={styles.petArea}>
        <SpacePet
          species={pet.species}
          fur={pet.fur as FurId}
          eyes={pet.eyes as EyeId}
          head={pet.head_accessory as HeadAccessoryId | null}
          neck={pet.neck_accessory as NeckAccessoryId | null}
          inShip
          size={PET_SIZE}
          action={action}
          onActionEnd={handleActionEnd}
        />
      </View>

      {/* Action buttons */}
      <View style={styles.actionRow}>
        <Pressable
          style={[styles.actionBtn, action && styles.actionBtnDisabled]}
          onPress={() => handleInteract('feed')}
          disabled={!!action}
          accessibilityLabel="Feed pet"
        >
          <MaterialCommunityIcons name="food-drumstick" size={moderateScale(24)} color={colors.white} />
          <Text style={styles.actionLabel}>Feed</Text>
        </Pressable>
        <Pressable
          style={[styles.actionBtn, action && styles.actionBtnDisabled]}
          onPress={() => handleInteract('play')}
          disabled={!!action}
          accessibilityLabel="Play with pet"
        >
          <MaterialCommunityIcons name="tennis-ball" size={moderateScale(24)} color={colors.white} />
          <Text style={styles.actionLabel}>Play</Text>
        </Pressable>
        <Pressable
          style={[styles.actionBtn, action && styles.actionBtnDisabled]}
          onPress={() => handleInteract('pet')}
          disabled={!!action}
          accessibilityLabel="Pet your pet"
        >
          <MaterialCommunityIcons name="hand-heart-outline" size={moderateScale(24)} color={colors.white} />
          <Text style={styles.actionLabel}>Pet</Text>
        </Pressable>
      </View>

      <ActivityPopup
        visible={stardustPopupVisible}
        title={`+${stardustEarnedRef.current} Stardust`}
        subtitle="Keep caring for your pet!"
        onDismiss={() => setStardustPopupVisible(false)}
      />

      {/* Customize overlay */}
      <PetCustomizeOverlay
        visible={shopVisible}
        partnershipId={partnershipId}
        pet={pet}
        currentStardust={partnership?.stardust ?? 0}
        onClose={() => setShopVisible(false)}
        onPetUpdate={handlePetUpdate}
        onStardustChange={handleStardustChange}
      />
    </View>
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
    alignItems: 'center',
    paddingTop: SCREEN_H * 0.08,
    paddingHorizontal: moderateScale(20),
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
  nameArea: {
    alignItems: 'center',
    marginTop: moderateScale(8),
    gap: moderateScale(6),
  },
  petName: {
    color: colors.white,
    fontSize: moderateScale(24),
    fontWeight: '700',
  },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(4),
    paddingHorizontal: moderateScale(10),
    paddingVertical: moderateScale(4),
    borderRadius: moderateScale(12),
  },
  statusText: {
    fontSize: moderateScale(12),
    fontWeight: '600',
  },
  petArea: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: moderateScale(16),
    paddingBottom: SCREEN_H * 0.06,
    paddingHorizontal: moderateScale(20),
  },
  actionBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: moderateScale(4),
    paddingVertical: moderateScale(14),
    borderRadius: moderateScale(12),
    backgroundColor: 'rgba(179, 136, 255, 0.2)',
  },
  actionBtnDisabled: {
    opacity: 0.4,
  },
  actionLabel: {
    color: colors.white,
    fontSize: moderateScale(12),
    fontWeight: '600',
  },
});
