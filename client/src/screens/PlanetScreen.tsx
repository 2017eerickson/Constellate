import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Dimensions, Pressable, StyleSheet, View } from 'react-native';
import { AppText as Text } from '../components';
import {
  Canvas,
  Circle,
  LinearGradient,

  Rect,
  vec,
  Blur,
} from '@shopify/react-native-skia';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import {
  useSharedValue,
  useDerivedValue,
  withRepeat,
  withTiming,
  Easing,
} from 'react-native-reanimated';
import { useRoute, useNavigation } from '@react-navigation/native';
import type { RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { getPartnerships } from '../services/partnerships';
import { useFocusEffect } from '@react-navigation/native';
import { getMoods, setMood, sendAffection, getAffectionCooldown, getAffections, readAffection, markMoodRead, getUnreadCounts, getActivityLogUnreadCount } from '../services/activities';
import { getLoadout } from '../services/shop';
import { getPet } from '../services/pets';
import { useAuth } from '../context/AuthContext';
import { colors } from '../styles/colors';
import { moderateScale } from '../styles/scale';
import MoodOverlay, { MOOD_COLORS } from '../components/MoodOverlay';
import AffectionOverlay from '../components/AffectionOverlay';
import AffectionReceivedPopup from '../components/AffectionReceivedPopup';
import ActivityPopup from '../components/ActivityPopup';
import { PlanetSkiaElements, PlanetSpinOverlay, PlanetAccessoryElements } from '../components/PlanetView';
import SkinShopOverlay from '../components/SkinShopOverlay';
import PetCreateModal from '../components/PetCreateModal';
import { SpacePet } from '../components/pet';
import type { Partnership, Pet, Affection, AffectionType, SkinLoadout } from '../types';
import type { EyeId, FurId, HeadAccessoryId, NeckAccessoryId } from '../data/petOptions';

const { width: SCREEN_W, height: SCREEN_H } = Dimensions.get('window');
const PLANET_RADIUS = SCREEN_W * 0.22;
const PLANET_CX = SCREEN_W / 2;
const PLANET_CY = SCREEN_H * 0.52;
const ORBIT_RADIUS = PLANET_RADIUS + moderateScale(40);
const ORBIT_DOT_SIZE = moderateScale(20);

// 45° orbit line endpoints
const COS45 = Math.cos(Math.PI / 4);
const SIN45 = Math.sin(Math.PI / 4);
const ORBIT_R_X = PLANET_CX + ORBIT_RADIUS * COS45;
const ORBIT_R_Y = PLANET_CY + ORBIT_RADIUS * SIN45;
const ORBIT_L_X = PLANET_CX - ORBIT_RADIUS * COS45;
const ORBIT_L_Y = PLANET_CY - ORBIT_RADIUS * SIN45;

// Pet orbit position: top-right of orbit circle
const PET_ORBIT_X = PLANET_CX + ORBIT_RADIUS * COS45;
const PET_ORBIT_Y = PLANET_CY - ORBIT_RADIUS * SIN45;
const PET_ORBIT_SIZE = moderateScale(56);

const PET_STATUS_CONFIG: Record<string, { label: string; color: string }> = {
  happy: { label: 'Happy', color: '#7ED68A' },
  hungry: { label: 'Hungry', color: '#E8B840' },
  sad: { label: 'Sad', color: '#E87040' },
};

type MainStackParamList = {
  Planet: { partnershipId: number };
  Journal: { partnershipId: number; partnerName: string; currentStreakCount: number; currentStardust: number };
  PetHome: { partnershipId: number };
  ActivityHistory: { partnershipId: number };
};

const EMPTY_LOADOUT: SkinLoadout = {
  base_color: null,
  surface_texture: null,
  atmosphere: null,
  celestial_accessory: null,
};

export default function PlanetScreen() {
  const route = useRoute<RouteProp<MainStackParamList, 'Planet'>>();
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();
  const { partnershipId } = route.params;
  const { user } = useAuth();
  const [partnership, setPartnership] = useState<Partnership | null>(null);
  const [myMood, setMyMood] = useState('happy');
  const [partnerMood, setPartnerMood] = useState('happy');
  const [moodOverlayVisible, setMoodOverlayVisible] = useState(false);
  const [affectionOverlayVisible, setAffectionOverlayVisible] = useState(false);
  const [affectionCooldown, setAffectionCooldown] = useState(0);
  const [unreadAffections, setUnreadAffections] = useState<Affection[]>([]);
  const [partnerTooltipVisible, setPartnerTooltipVisible] = useState(false);
  const [moodUnseen, setMoodUnseen] = useState(true); // TODO: revert hardcode
  const tooltipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPartnerTap = useRef<number>(0);
  const [streakPopupVisible, setStreakPopupVisible] = useState(false);
  const prevStreakRef = useRef<number>(0);
  const [stardustPopupVisible, setStardustPopupVisible] = useState(false);
  const stardustEarnedRef = useRef<number>(0);
  const pendingStreakRef = useRef<boolean>(false);
  const [loadout, setLoadout] = useState<SkinLoadout>(EMPTY_LOADOUT);
  const [shopVisible, setShopVisible] = useState(false);
  const [pet, setPet] = useState<Pet | null>(null);
  const [noPet, setNoPet] = useState(false);
  const [petCreateVisible, setPetCreateVisible] = useState(false);
  const [petTooltipVisible, setPetTooltipVisible] = useState(false);
  const petTooltipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastPetTap = useRef<number>(0);
  const [unreadCount, setUnreadCount] = useState(0);

  // Pulse animation for unseen mood glow
  const partnerPulse = useSharedValue(0);
  useEffect(() => {
    partnerPulse.value = withRepeat(
      withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
      -1,
      true,
    );
  }, [partnerPulse]);

  const partnerGlowOpacity = useDerivedValue(() => 0.3 + partnerPulse.value * 1.5);
  const partnerGlowRadius = useDerivedValue(() => ORBIT_DOT_SIZE / 2 + partnerPulse.value * 3);

  const showPartnerTooltip = useCallback(() => {
    if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
    setPartnerTooltipVisible(true);
    tooltipTimer.current = setTimeout(() => setPartnerTooltipVisible(false), 5000);

    // Mark mood as read when tooltip is shown
    if (moodUnseen) {
      setMoodUnseen(false);
      markMoodRead(partnershipId).catch(() => {});
    }
  }, [moodUnseen, partnershipId]);

  useEffect(() => {
    return () => {
      if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
      if (petTooltipTimer.current) clearTimeout(petTooltipTimer.current);
    };
  }, []);

  useFocusEffect(
    useCallback(() => {
      getActivityLogUnreadCount(partnershipId)
        .then(setUnreadCount)
        .catch(() => {});
      getPartnerships()
        .then((ps) => {
          const found = ps.find((p) => p.id === partnershipId);
          if (found) setPartnership(found);
        })
        .catch(() => {});
    }, [partnershipId]),
  );

  useEffect(() => {
    getPartnerships()
      .then((ps) => {
        const found = ps.find((p) => p.id === partnershipId);
        if (found) setPartnership(found);
      })
      .catch(() => {});

    getMoods(partnershipId)
      .then((data) => {
        if (!user) return;
        const isInitiator = data.initiator.user === user.id;
        setMyMood(isInitiator ? data.initiator.mood : data.partner.mood);
        setPartnerMood(isInitiator ? data.partner.mood : data.initiator.mood);
      })
      .catch(() => {});

    getAffections(partnershipId)
      .then((affections) => setUnreadAffections(affections))
      .catch(() => {});

    getUnreadCounts()
      .then((counts) => {
        const c = counts[String(partnershipId)];
        if (c && c.moods > 0) setMoodUnseen(true);
      })
      .catch(() => {});

    getLoadout(partnershipId)
      .then(setLoadout)
      .catch(() => {});

    getPet(partnershipId)
      .then(setPet)
      .catch((err) => {
        if (err?.response?.status === 404) {
          setNoPet(true);
          setPetCreateVisible(true);
        }
      });
  }, [partnershipId, user]);

  const DOUBLE_TAP_DELAY = 300;

  const handlePartnerStarPress = useCallback(() => {
    const now = Date.now();
    if (now - lastPartnerTap.current < DOUBLE_TAP_DELAY) {
      // Double tap — fetch cooldown then open affection overlay
      setPartnerTooltipVisible(false);
      if (tooltipTimer.current) clearTimeout(tooltipTimer.current);
      getAffectionCooldown(partnershipId)
        .then((seconds) => setAffectionCooldown(seconds))
        .catch(() => setAffectionCooldown(0))
        .finally(() => setAffectionOverlayVisible(true));
    } else {
      // Single tap — show tooltip
      showPartnerTooltip();
    }
    lastPartnerTap.current = now;
  }, [showPartnerTooltip, partnershipId]);

  const handlePetCreated = useCallback((newPet: Pet) => {
    setPet(newPet);
    setNoPet(false);
    setPetCreateVisible(false);
  }, []);

  const handlePetPress = useCallback(() => {
    const now = Date.now();
    if (now - lastPetTap.current < DOUBLE_TAP_DELAY) {
      // Double tap — navigate to PetHome
      setPetTooltipVisible(false);
      if (petTooltipTimer.current) clearTimeout(petTooltipTimer.current);
      navigation.navigate('PetHome', { partnershipId });
    } else {
      // Single tap — show pet status tooltip
      if (petTooltipTimer.current) clearTimeout(petTooltipTimer.current);
      setPetTooltipVisible(true);
      petTooltipTimer.current = setTimeout(() => setPetTooltipVisible(false), 3000);
    }
    lastPetTap.current = now;
  }, [partnershipId, navigation]);

  const handleAffectionSend = useCallback(async (type: AffectionType) => {
    try {
      const res = await sendAffection(partnershipId, type);
      // 1h 11m = 4260 seconds
      setAffectionCooldown(4260);
      setAffectionOverlayVisible(false);
      const earned = res.stardust - (partnership?.stardust ?? 0);
      setPartnership((prev) =>
        prev ? { ...prev, stardust: res.stardust, streak: res.streak } : prev
      );
      if (res.streak_incremented) {
        prevStreakRef.current = res.streak.current_count;
        pendingStreakRef.current = true;
      }
      stardustEarnedRef.current = earned;
      setStardustPopupVisible(true);
    } catch (err: any) {
      const remaining = err?.response?.data?.remaining_seconds;
      if (remaining) {
        setAffectionCooldown(remaining);
      }
    }
  }, [partnershipId, partnership]);

  const handleMoodSelect = async (mood: string) => {
    setMyMood(mood);
    try {
      const res = await setMood(partnershipId, mood);
      setMoodOverlayVisible(false);
      const earned = res.stardust - (partnership?.stardust ?? 0);
      setPartnership((prev) =>
        prev ? { ...prev, stardust: res.stardust, streak: res.streak } : prev
      );
      if (res.streak_incremented) {
        prevStreakRef.current = res.streak.current_count;
        pendingStreakRef.current = true;
      }
      stardustEarnedRef.current = earned;
      setStardustPopupVisible(true);
    } catch {
      // revert on failure
    }
  };
  const handleStardustDismiss = useCallback(() => {
    setStardustPopupVisible(false);
    if (pendingStreakRef.current) {
      pendingStreakRef.current = false;
      setStreakPopupVisible(true);
    }
  }, []);

  const handleDismissAffection = useCallback(async () => {
    const current = unreadAffections[0];
    if (!current) return;
    try {
      await readAffection(partnershipId, current.id);
    } catch {}
    setUnreadAffections((prev) => prev.slice(1));
  }, [unreadAffections, partnershipId]);

  const handleLoadoutChange = useCallback((newLoadout: SkinLoadout) => {
    setLoadout(newLoadout);
  }, []);

  const handleStardustChange = useCallback((newBalance: number) => {
    setPartnership((prev) => prev ? { ...prev, stardust: newBalance } : prev);
  }, []);

  const isSoulmate = partnership?.relation === 'soulmate';

  const [partnerA, partnerB] = (() => {
    if (!partnership || !user) return ['', ''];
    if (isSoulmate) return [user.first_name, user.first_name];
    const isInitiator = partnership.initiator.id === user.id;
    return isInitiator
      ? [user.first_name, partnership.partner.first_name]
      : [user.first_name, partnership.initiator.first_name];
  })();

  const daysInOrbit = (() => {
    let startDate: string | null = null;
    if (isSoulmate) {
      startDate = user?.birthday || user?.created_at || null;
    } else {
      startDate = partnership?.anniversary || partnership?.started_at || null;
    }
    if (!startDate) return 0;
    const start = new Date(startDate);
    const now = new Date();
    return Math.floor((now.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  })();

  return (
    <View style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <View style={styles.statsColumn}>
          <View style={styles.statRow}>
            <MaterialCommunityIcons name="star-four-points" size={moderateScale(14)} color={colors.starGlow} />
            <Text style={styles.statValue}>{partnership?.stardust ?? 0}</Text>
          </View>
          <View style={styles.statRow}>
            <MaterialCommunityIcons name="star-shooting" size={moderateScale(14)} color={colors.starGlow} />
            <Text style={styles.statValue}>{partnership?.streak?.current_count ?? 0}</Text>
          </View>
          <Pressable style={styles.statRow} onPress={() => navigation.navigate('ActivityHistory', { partnershipId })}>
            <MaterialCommunityIcons name="satellite-variant" size={moderateScale(14)} color={colors.starGlow} />
            <Text style={styles.statValue}>{unreadCount}</Text>
          </Pressable>
        </View>

        <View style={styles.titleCenter}>
          <Text style={styles.name}>{isSoulmate ? partnerA : `${partnerA} & ${partnerB}`}</Text>
          <Text style={styles.daysText}>{daysInOrbit} days in orbit</Text>
        </View>

        <View style={styles.headerRight}>
          <Pressable
            style={styles.headerButton}
            onPress={() => setShopVisible(true)}
          >
            <MaterialCommunityIcons name="palette" size={moderateScale(22)} color={colors.starGlow} />
          </Pressable>
          <Pressable
            testID="journal-button"
            style={styles.headerButton}
            onPress={() => navigation.navigate('Journal', { partnershipId, partnerName: isSoulmate ? 'You' : partnerB, currentStreakCount: partnership?.streak?.current_count ?? 0, currentStardust: partnership?.stardust ?? 0 })}
          >
            <MaterialCommunityIcons name="book-open-variant" size={moderateScale(22)} color={colors.starGlow} />
          </Pressable>
        </View>
      </View>

      {/* Background Canvas (gradient + orbit line) */}
      <Canvas style={styles.canvas}>
        <Rect x={0} y={0} width={SCREEN_W} height={SCREEN_H}>
          <LinearGradient
            start={vec(SCREEN_W / 2, 0)}
            end={vec(SCREEN_W / 2, SCREEN_H)}
            colors={[colors.skyPurple, colors.skyDark]}
          />
        </Rect>

        {/* Planet drawn directly in this Canvas — no separate opaque Canvas */}
        <PlanetSkiaElements
          cx={PLANET_CX}
          cy={PLANET_CY}
          radius={PLANET_RADIUS}
          partnershipId={partnershipId}
          loadout={loadout}
        />
      </Canvas>

      {/* Spinning surface texture (View-based overlay) */}
      <PlanetSpinOverlay
        cx={PLANET_CX}
        cy={PLANET_CY}
        radius={PLANET_RADIUS}
        partnershipId={partnershipId}
        loadout={loadout}
      />

      {/* Accessories on top of spin overlay */}
      {loadout.celestial_accessory && (
        <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
          <PlanetAccessoryElements
            cx={PLANET_CX}
            cy={PLANET_CY}
            radius={PLANET_RADIUS}
            partnershipId={partnershipId}
            loadout={loadout}
          />
        </Canvas>
      )}

      {/* My star (tappable) */}
      <Pressable
        testID="my-mood-dot"
        style={[
          styles.orbitDot,
          styles.orbitDotA,
          { backgroundColor: MOOD_COLORS[myMood] || MOOD_COLORS.happy },
        ]}
        onPress={() => setMoodOverlayVisible(true)}
      />

      {/* Partner star unseen glow */}
      {moodUnseen && (
        <View testID="partner-mood-glow" style={styles.partnerGlowWrap} pointerEvents="none">
          <Canvas style={styles.partnerGlowCanvas}>
            <Circle
              cx={ORBIT_DOT_SIZE * 2}
              cy={ORBIT_DOT_SIZE * 2}
              r={partnerGlowRadius}
              color={colors.unreadGlow}
              opacity={partnerGlowOpacity}
            >
              <Blur blur={16} />
            </Circle>
          </Canvas>
        </View>
      )}

      {/* Partner star */}
      <Pressable
        testID="partner-mood-dot"
        style={[
          styles.orbitDot,
          styles.orbitDotB,
          { backgroundColor: MOOD_COLORS[partnerMood] || MOOD_COLORS.happy },
        ]}
        onPress={handlePartnerStarPress}
      />

      {/* Partner mood tooltip */}
      {partnerTooltipVisible && (
        <View testID="partner-mood-tooltip" style={styles.tooltip}>
          <Text style={styles.tooltipText}>{partnerMood}</Text>
        </View>
      )}

      {/* Orbit pet */}
      {pet && (
        <Pressable
          testID="orbit-pet"
          style={styles.orbitPet}
          onPress={handlePetPress}
          accessibilityLabel={`${pet.name}, ${pet.status}. Double tap to open.`}
        >
          <SpacePet
            species={pet.species}
            fur={pet.fur as FurId}
            eyes={pet.eyes as EyeId}
            head={pet.head_accessory as HeadAccessoryId | null}
            neck={pet.neck_accessory as NeckAccessoryId | null}
            inShip
            size={PET_ORBIT_SIZE}
          />
        </Pressable>
      )}

      {/* Pet status tooltip */}
      {petTooltipVisible && pet && (
        <View testID="pet-tooltip" style={styles.petTooltip}>
          <Text style={styles.petTooltipName}>{pet.name}</Text>
          <Text style={[styles.petTooltipStatus, { color: PET_STATUS_CONFIG[pet.status]?.color ?? '#7ED68A' }]}>
            {PET_STATUS_CONFIG[pet.status]?.label ?? 'Happy'}
          </Text>
        </View>
      )}

      <MoodOverlay
        visible={moodOverlayVisible}
        currentMood={myMood}
        onSelect={handleMoodSelect}
        onClose={() => setMoodOverlayVisible(false)}
      />

      <AffectionOverlay
        visible={affectionOverlayVisible}
        cooldownSeconds={affectionCooldown}
        onSend={handleAffectionSend}
        onClose={() => setAffectionOverlayVisible(false)}
      />

      {unreadAffections.length > 0 && (
        <AffectionReceivedPopup
          affection={unreadAffections[0]}
          partnerName={partnerB}
          onDismiss={handleDismissAffection}
        />
      )}

      <ActivityPopup
        visible={stardustPopupVisible}
        title={`✨ +${stardustEarnedRef.current} Stardust`}
        subtitle="Keep connecting to earn more"
        onDismiss={handleStardustDismiss}
      />

      <ActivityPopup
        visible={streakPopupVisible}
        title={`🔥 ${prevStreakRef.current}-Day Streak ⭐`}
        subtitle="Your stars are aligning"
        onDismiss={() => setStreakPopupVisible(false)}
      />

      <SkinShopOverlay
        visible={shopVisible}
        partnershipId={partnershipId}
        currentStardust={partnership?.stardust ?? 0}
        loadout={loadout}
        onClose={() => setShopVisible(false)}
        onLoadoutChange={handleLoadoutChange}
        onStardustChange={handleStardustChange}
      />

      <PetCreateModal
        visible={petCreateVisible}
        partnershipId={partnershipId}
        onCreated={handlePetCreated}
        onClose={() => setPetCreateVisible(false)}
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
    position: 'absolute',
    top: SCREEN_H * 0.15,
    width: '100%',
    zIndex: 10,
  },
  statsColumn: {
    position: 'absolute',
    left: moderateScale(16),
    top: 0,
    gap: moderateScale(6),
    zIndex: 11,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(4),
  },
  statValue: {
    color: colors.starGlow,
    fontSize: moderateScale(12),
    fontWeight: '600',
  },
  headerRight: {
    position: 'absolute',
    right: moderateScale(16),
    top: 0,
    zIndex: 11,
    flexDirection: 'row',
    gap: moderateScale(12),
  },
  headerButton: {
    padding: moderateScale(4),
  },
  titleCenter: {
    alignItems: 'center',
    width: '100%',
  },
  name: {
    color: colors.white,
    fontSize: moderateScale(22),
    fontWeight: '700',
  },
  daysText: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: moderateScale(13),
    marginTop: moderateScale(2),
  },
  canvas: {
    flex: 1,
  },
  partnerGlowWrap: {
    position: 'absolute',
    left: ORBIT_L_X - ORBIT_DOT_SIZE * 2,
    top: ORBIT_L_Y - ORBIT_DOT_SIZE * 2,
    width: ORBIT_DOT_SIZE * 4,
    height: ORBIT_DOT_SIZE * 4,
  },
  partnerGlowCanvas: {
    width: ORBIT_DOT_SIZE * 4,
    height: ORBIT_DOT_SIZE * 4,
  },
  orbitDot: {
    position: 'absolute',
    width: ORBIT_DOT_SIZE,
    height: ORBIT_DOT_SIZE,
    borderRadius: ORBIT_DOT_SIZE / 2,
  },
  orbitDotA: {
    left: ORBIT_R_X - ORBIT_DOT_SIZE / 2,
    top: ORBIT_R_Y - ORBIT_DOT_SIZE / 2,
  },
  orbitDotB: {
    left: ORBIT_L_X - ORBIT_DOT_SIZE / 2,
    top: ORBIT_L_Y - ORBIT_DOT_SIZE / 2,
  },
  tooltip: {
    position: 'absolute',
    left: ORBIT_L_X - moderateScale(30),
    top: ORBIT_L_Y - ORBIT_DOT_SIZE - moderateScale(30),
    backgroundColor: colors.tooltipBg,
    paddingHorizontal: moderateScale(12),
    paddingVertical: moderateScale(6),
    borderRadius: moderateScale(8),
  },
  tooltipText: {
    color: colors.white,
    fontSize: moderateScale(13),
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  orbitPet: {
    position: 'absolute',
    left: PET_ORBIT_X - PET_ORBIT_SIZE / 2,
    top: PET_ORBIT_Y - PET_ORBIT_SIZE / 2,
  },
  petTooltip: {
    position: 'absolute',
    left: PET_ORBIT_X - moderateScale(60),
    top: PET_ORBIT_Y + PET_ORBIT_SIZE / 2 + moderateScale(4),
    backgroundColor: colors.tooltipBg,
    paddingHorizontal: moderateScale(12),
    paddingVertical: moderateScale(6),
    borderRadius: moderateScale(8),
    alignItems: 'center',
  },
  petTooltipName: {
    color: colors.white,
    fontSize: moderateScale(12),
    fontWeight: '600',
  },
  petTooltipStatus: {
    fontSize: moderateScale(11),
    fontWeight: '600',
  },
});
