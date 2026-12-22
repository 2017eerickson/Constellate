import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Dimensions, Pressable, StyleSheet, TextInput, View } from 'react-native';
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
import { getPet, getPetCooldowns, interactWithPet, updatePet } from '../services/pets';
import type { PetCooldowns } from '../services/pets';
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
const PET_COOLDOWN_SECONDS = 4 * 60 * 60; // 4 hours

function formatCountdown(totalSeconds: number): string {
  const h = Math.floor(totalSeconds / 3600);
  const m = Math.floor((totalSeconds % 3600) / 60);
  const s = totalSeconds % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return h > 0 ? `${pad(h)}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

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
  const [cooldowns, setCooldowns] = useState<PetCooldowns>({ feed: 0, play: 0, pet: 0 });
  const [editingName, setEditingName] = useState(false);
  const [draftName, setDraftName] = useState('');

  useEffect(() => {
    getPet(partnershipId).then(setPet).catch(() => {});
    getPartnerships()
      .then((ps) => {
        const found = ps.find((p) => p.id === partnershipId);
        if (found) setPartnership(found);
      })
      .catch(() => {});
    getPetCooldowns(partnershipId).then(setCooldowns).catch(() => {});
  }, [partnershipId]);

  useEffect(() => {
    const hasAnyCooldown = cooldowns.feed > 0 || cooldowns.play > 0 || cooldowns.pet > 0;
    if (!hasAnyCooldown) return;
    const interval = setInterval(() => {
      setCooldowns((prev) => {
        const next = {
          feed: Math.max(0, prev.feed - 1),
          play: Math.max(0, prev.play - 1),
          pet: Math.max(0, prev.pet - 1),
        };
        if (next.feed === 0 && next.play === 0 && next.pet === 0) clearInterval(interval);
        return next;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [cooldowns.feed > 0, cooldowns.play > 0, cooldowns.pet > 0]);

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
    if (action || cooldowns[type as keyof PetCooldowns] > 0) return;
    setAction(type as PetAction);
    try {
      const result = await interactWithPet(partnershipId, type);
      setPet(result.pet);
      setPartnership((prev) => prev ? { ...prev, stardust: result.stardust_balance } : prev);
      stardustEarnedRef.current = result.stardust_earned;
      pendingStardustRef.current = true;
      setCooldowns((prev) => ({ ...prev, [type]: PET_COOLDOWN_SECONDS }));
    } catch (err: any) {
      const remaining = err?.response?.data?.remaining_seconds;
      if (remaining) {
        setCooldowns((prev) => ({ ...prev, [type]: remaining }));
      } else {
        const msg = err?.response?.data?.error || 'Something went wrong';
        Alert.alert('Oops', msg);
      }
    }
  }, [action, partnershipId, cooldowns]);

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

  const handleSaveName = useCallback(async () => {
    if (!pet) return;
    const trimmed = draftName.trim();
    if (!trimmed || trimmed === pet.name) {
      setEditingName(false);
      return;
    }
    try {
      const updated = await updatePet(partnershipId, { name: trimmed });
      setPet(updated);
    } catch (err: any) {
      Alert.alert('Error', err?.response?.data?.name?.[0] || 'Failed to rename pet');
    }
    setEditingName(false);
  }, [pet, draftName, partnershipId]);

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
        {editingName ? (
          <View style={styles.nameEditRow}>
            <TextInput
              style={styles.nameInput}
              value={draftName}
              onChangeText={setDraftName}
              maxLength={40}
              autoFocus
              selectTextOnFocus
              returnKeyType="done"
              onSubmitEditing={handleSaveName}
            />
            <Pressable style={styles.nameIconBtn} onPress={handleSaveName}>
              <MaterialCommunityIcons name="check" size={moderateScale(20)} color={colors.white} />
            </Pressable>
            <Pressable style={styles.nameIconBtnCancel} onPress={() => setEditingName(false)}>
              <MaterialCommunityIcons name="close" size={moderateScale(20)} color={colors.white} />
            </Pressable>
          </View>
        ) : (
          <Pressable
            style={styles.nameRow}
            onPress={() => { setDraftName(pet.name); setEditingName(true); }}
          >
            <Text style={styles.petName}>{pet.name}</Text>
            <MaterialCommunityIcons name="pencil-outline" size={moderateScale(16)} color="rgba(255,255,255,0.5)" />
          </Pressable>
        )}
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
        {([
          { type: 'feed' as const, icon: 'food-drumstick' as const, label: 'Feed' },
          { type: 'play' as const, icon: 'tennis-ball' as const, label: 'Play' },
          { type: 'pet' as const, icon: 'hand-heart-outline' as const, label: 'Pet' },
        ]).map(({ type, icon, label }) => {
          const onCooldown = cooldowns[type] > 0;
          const isDisabled = !!action || onCooldown;
          return (
            <Pressable
              key={type}
              style={[styles.actionBtn, isDisabled && styles.actionBtnDisabled]}
              onPress={() => handleInteract(type)}
              disabled={isDisabled}
              accessibilityLabel={`${label} pet`}
            >
              <MaterialCommunityIcons name={icon} size={moderateScale(24)} color={colors.white} />
              <Text style={styles.actionLabel}>{label}</Text>
              {onCooldown && (
                <Text style={styles.cooldownText}>{formatCountdown(cooldowns[type])}</Text>
              )}
            </Pressable>
          );
        })}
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
    marginTop: SCREEN_H * 0.10,
    gap: moderateScale(6),
    paddingHorizontal: moderateScale(15),
  },
  petName: {
    color: colors.white,
    fontSize: moderateScale(24),
    fontWeight: '700',
    textAlign: 'center',
  },
  nameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(6),
    flexShrink: 1,
  },
  nameEditRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(6),
  },
  nameInput: {
    color: colors.white,
    fontSize: moderateScale(20),
    fontWeight: '700',
    backgroundColor: 'rgba(255,255,255,0.1)',
    borderRadius: moderateScale(8),
    paddingHorizontal: moderateScale(12),
    paddingVertical: moderateScale(6),
    minWidth: moderateScale(120),
    flex: 1,
    textAlign: 'center',
  },
  nameIconBtn: {
    backgroundColor: 'rgba(126,214,138,0.3)',
    borderRadius: moderateScale(6),
    padding: moderateScale(6),
  },
  nameIconBtnCancel: {
    backgroundColor: 'rgba(232,112,64,0.3)',
    borderRadius: moderateScale(6),
    padding: moderateScale(6),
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
  cooldownText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: moderateScale(10),
    fontWeight: '500',
  },
});
