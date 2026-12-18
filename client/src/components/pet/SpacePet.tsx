import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Polygon } from 'react-native-svg';
import Animated, {
  Easing,
  interpolateColor,
  runOnJS,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  cancelAnimation,
} from 'react-native-reanimated';

import {
  type EyeId,
  type FurId,
  type HeadAccessoryId,
  type NeckAccessoryId,
  type PetAction,
  type Species,
  getFurOption,
  getEyeOption,
} from '../../data/petOptions';
import { ACCESSORIES } from './accessories';
import { ShipBack, ShipFront } from './Ship';
import LottieEffect, { type EffectName } from './LottieEffect';

// --- Animated SVG primitives ---
const AnimatedG = Animated.createAnimatedComponent(G);

// --- Constants ---
const OUTLINE = '#1E1A2E';
const VIEW_BOX = '50 80 700 680';
const ASPECT = 700 / 680;

// Pivot points from PLAN.md
const PIVOTS = {
  cat: { tail: { x: 462, y: 530 }, earL: { x: 368, y: 336 }, earR: { x: 432, y: 336 } },
  dog: { tail: { x: 458, y: 527 }, earL: { x: 346, y: 334 }, earR: { x: 454, y: 334 } },
  head: { x: 400, y: 428 },
  catEyeL: { x: 376, y: 362 }, catEyeR: { x: 424, y: 362 },
  dogEyeL: { x: 380, y: 356 }, dogEyeR: { x: 420, y: 356 },
};

// --- Props ---
export interface SpacePetProps {
  species: Species;
  fur: FurId;
  eyes: EyeId;
  head?: HeadAccessoryId | null;
  neck?: NeckAccessoryId | null;
  inShip?: boolean;
  size?: number;
  action?: PetAction | null;
  onActionEnd?: () => void;
}

export default function SpacePet({
  species,
  fur,
  eyes,
  head = null,
  neck = null,
  inShip = true,
  size = 300,
  action = null,
  onActionEnd,
}: SpacePetProps) {
  // --- Resolve colors ---
  const furOption = getFurOption(species, fur);
  const eyeOption = getEyeOption(eyes);
  const furMain = furOption?.furMain ?? '#888';
  const furLight = furOption?.furLight ?? '#ccc';
  const furDark = furOption?.furDark ?? furMain;
  const eyeIris = eyeOption?.iris ?? '#5CC36E';

  // --- Resolve accessories ---
  const HeadAccessory = head ? ACCESSORIES[head]?.Component : null;
  const NeckAccessory = neck ? ACCESSORIES[neck]?.Component : null;

  // --- Reduce motion ---
  const [reduceMotion, setReduceMotion] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduceMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduceMotion);
    return () => sub.remove();
  }, []);

  // --- Lottie effect state ---
  const [activeEffect, setActiveEffect] = useState<EffectName | null>(null);

  // --- Shared animation values (idle) ---
  const shipBob = useSharedValue(0);
  const tailAngle = useSharedValue(0);
  const bodyScaleY = useSharedValue(1);
  const blinkScaleY = useSharedValue(1);
  const antennaProgress = useSharedValue(0);
  const blinkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // --- Shared animation values (actions) ---
  const headRotation = useSharedValue(0);
  const petTranslateY = useSharedValue(0);

  // --- Idle animation loops ---
  const scheduleBlink = useCallback(() => {
    const delay = 3000 + Math.random() * 3000;
    blinkScaleY.value = withDelay(
      delay,
      withSequence(
        withTiming(0.1, { duration: 80 }),
        withTiming(1, { duration: 120 }),
      ),
    );
    blinkTimer.current = setTimeout(scheduleBlink, delay + 200);
  }, []);

  const startIdle = useCallback(() => {
    // Ship bob: ±8px over 4s
    shipBob.value = withRepeat(
      withSequence(
        withTiming(8, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
        withTiming(-8, { duration: 2000, easing: Easing.inOut(Easing.ease) }),
      ),
      -1, true,
    );

    // Tail sway: ±8° (cat 2.5s, dog 1.2s)
    const tailDuration = species === 'cat' ? 1250 : 600;
    tailAngle.value = withRepeat(
      withSequence(
        withTiming(8, { duration: tailDuration, easing: Easing.inOut(Easing.ease) }),
        withTiming(-8, { duration: tailDuration, easing: Easing.inOut(Easing.ease) }),
      ),
      -1, true,
    );

    // Body breathe: scaleY 1→1.02 over 3s
    bodyScaleY.value = withRepeat(
      withSequence(
        withTiming(1.02, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
      ),
      -1, true,
    );

    // Antenna pulse between #7ED68A and #D9FFB0
    antennaProgress.value = withRepeat(
      withSequence(
        withTiming(1, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
        withTiming(0, { duration: 1500, easing: Easing.inOut(Easing.ease) }),
      ),
      -1, true,
    );

    // Random blink every 3-6s
    scheduleBlink();
  }, [species, scheduleBlink]);

  // --- Action animations ---
  const playFeedAction = useCallback(() => {
    // Show food effect
    setActiveEffect('food-bowl');

    // Head dips 10° toward food, 3 quick chews, eyes squint
    headRotation.value = withSequence(
      withTiming(10, { duration: 300 }),
      // 3 chews — small head nods
      withTiming(8, { duration: 150 }),
      withTiming(12, { duration: 150 }),
      withTiming(8, { duration: 150 }),
      withTiming(12, { duration: 150 }),
      withTiming(8, { duration: 150 }),
      withTiming(12, { duration: 150 }),
      // Eyes squint happily
      withDelay(100, withTiming(0, { duration: 400 })),
    );
    blinkScaleY.value = withSequence(
      withTiming(0.3, { duration: 200 }),
      withDelay(1200, withTiming(1, { duration: 200 })),
    );
    // Show crumbs after eating
    setTimeout(() => setActiveEffect('crumbs'), 1200);
  }, []);

  const playPlayAction = useCallback(() => {
    // Show ball bouncing
    setActiveEffect('ball');

    // Pet hops: translateY -24px with squash on landing
    petTranslateY.value = withSequence(
      withTiming(-24, { duration: 250, easing: Easing.out(Easing.ease) }),
      withTiming(4, { duration: 150, easing: Easing.in(Easing.ease) }),
      withTiming(0, { duration: 100 }),
      // Second hop
      withTiming(-16, { duration: 200, easing: Easing.out(Easing.ease) }),
      withTiming(3, { duration: 120, easing: Easing.in(Easing.ease) }),
      withTiming(0, { duration: 80 }),
    );

    // Tail wags fast: ±20° at 0.25s
    tailAngle.value = withSequence(
      ...Array.from({ length: 8 }, () => [
        withTiming(20, { duration: 125 }),
        withTiming(-20, { duration: 125 }),
      ]).flat(),
      withTiming(0, { duration: 200 }),
    );

    // Show sparkles after hop
    setTimeout(() => setActiveEffect('sparkles'), 1200);
  }, []);

  const playPetAction = useCallback(() => {
    // Show hearts
    setActiveEffect('hearts');

    // Head tilts 8°, eyes close (held), tail slow and happy
    headRotation.value = withSequence(
      withTiming(8, { duration: 400, easing: Easing.inOut(Easing.ease) }),
      withDelay(1600, withTiming(0, { duration: 400 })),
    );

    // Eyes close and hold
    blinkScaleY.value = withSequence(
      withTiming(0.1, { duration: 200 }),
      withDelay(1800, withTiming(1, { duration: 200 })),
    );

    // Tail goes slow and happy: ±12° at 1s period
    tailAngle.value = withSequence(
      ...Array.from({ length: 3 }, () => [
        withTiming(12, { duration: 500, easing: Easing.inOut(Easing.ease) }),
        withTiming(-12, { duration: 500, easing: Easing.inOut(Easing.ease) }),
      ]).flat(),
      withTiming(0, { duration: 300 }),
    );
  }, []);

  // --- Handle action prop changes ---
  const actionTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (!action || reduceMotion) return;

    // Stop blink timer during action
    if (blinkTimer.current) clearTimeout(blinkTimer.current);

    const durations: Record<PetAction, number> = { feed: 2000, play: 2000, pet: 2500 };
    const players: Record<PetAction, () => void> = {
      feed: playFeedAction,
      play: playPlayAction,
      pet: playPetAction,
    };

    players[action]();

    // Return to idle after action duration
    actionTimer.current = setTimeout(() => {
      setActiveEffect(null);
      headRotation.value = 0;
      petTranslateY.value = 0;
      startIdle();
      onActionEnd?.();
    }, durations[action]);

    return () => {
      if (actionTimer.current) clearTimeout(actionTimer.current);
    };
  }, [action]);

  // --- Start/stop idle based on reduce motion ---
  useEffect(() => {
    if (reduceMotion) {
      shipBob.value = 0;
      tailAngle.value = 0;
      bodyScaleY.value = 1;
      blinkScaleY.value = 1;
      antennaProgress.value = 0;
      headRotation.value = 0;
      petTranslateY.value = 0;
    } else if (!action) {
      startIdle();
    }
    return () => {
      cancelAnimation(shipBob);
      cancelAnimation(tailAngle);
      cancelAnimation(bodyScaleY);
      cancelAnimation(blinkScaleY);
      cancelAnimation(antennaProgress);
      cancelAnimation(headRotation);
      cancelAnimation(petTranslateY);
      if (blinkTimer.current) clearTimeout(blinkTimer.current);
    };
  }, [reduceMotion, startIdle]);

  // --- Animated props ---
  const shipProps = useAnimatedProps(() => ({
    y: shipBob.value,
  }));

  const tailPivot = PIVOTS[species].tail;
  const tailProps = useAnimatedProps(() => ({
    rotation: tailAngle.value,
    originX: tailPivot.x,
    originY: tailPivot.y,
  }));

  const bodyProps = useAnimatedProps(() => ({
    scaleY: bodyScaleY.value,
    originX: 400,
    originY: 490,
  }));

  const headProps = useAnimatedProps(() => ({
    rotation: headRotation.value,
    originX: PIVOTS.head.x,
    originY: PIVOTS.head.y,
  }));

  const petProps = useAnimatedProps(() => ({
    y: petTranslateY.value,
  }));

  const eyeLCenter = species === 'cat' ? PIVOTS.catEyeL : PIVOTS.dogEyeL;
  const eyeRCenter = species === 'cat' ? PIVOTS.catEyeR : PIVOTS.dogEyeR;
  const eyeLProps = useAnimatedProps(() => ({
    scaleY: blinkScaleY.value,
    originX: eyeLCenter.x,
    originY: eyeLCenter.y,
  }));
  const eyeRProps = useAnimatedProps(() => ({
    scaleY: blinkScaleY.value,
    originX: eyeRCenter.x,
    originY: eyeRCenter.y,
  }));

  const antennaProps = useAnimatedProps(() => ({
    fill: interpolateColor(antennaProgress.value, [0, 1], ['#7ED68A', '#D9FFB0']),
  }));

  // --- Render ---
  const height = size / ASPECT;

  return (
    <View style={{ width: size, height }}>
      <Svg viewBox={VIEW_BOX} width={size} height={height}>
        <AnimatedG animatedProps={shipProps}>
          {/* Layer 1: Ship back */}
          {inShip && <ShipBack antennaProps={antennaProps} />}

          {/* Layer 2: Pet (with hop translateY) */}
          <AnimatedG animatedProps={petProps}>
            <G testID="pet" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
              {species === 'cat' ? (
                <CatShapes
                  furMain={furMain} furLight={furLight} eyeIris={eyeIris}
                  tailProps={tailProps} bodyProps={bodyProps} headProps={headProps}
                  eyeLProps={eyeLProps} eyeRProps={eyeRProps}
                  headAccessory={HeadAccessory && <HeadAccessory />}
                  neckAccessory={NeckAccessory && <NeckAccessory />}
                />
              ) : (
                <DogShapes
                  furMain={furMain} furLight={furLight} furDark={furDark} eyeIris={eyeIris}
                  tailProps={tailProps} bodyProps={bodyProps} headProps={headProps}
                  eyeLProps={eyeLProps} eyeRProps={eyeRProps}
                  headAccessory={HeadAccessory && <HeadAccessory />}
                  neckAccessory={NeckAccessory && <NeckAccessory />}
                />
              )}
            </G>
          </AnimatedG>

          {/* Layer 3: Ship front (dome) */}
          {inShip && <ShipFront />}
        </AnimatedG>
      </Svg>

      {/* Lottie effects overlay */}
      <LottieEffect effect={activeEffect} size={size} onComplete={() => setActiveEffect(null)} />
    </View>
  );
}

// ---------------------------------------------------------------------------
// Cat shapes with animated wrappers for tail, body, head, and eyes
// ---------------------------------------------------------------------------
interface CatShapesProps {
  furMain: string;
  furLight: string;
  eyeIris: string;
  tailProps: any;
  bodyProps: any;
  headProps: any;
  eyeLProps: any;
  eyeRProps: any;
  headAccessory?: React.ReactNode;
  neckAccessory?: React.ReactNode;
}

function CatShapes({
  furMain, furLight, eyeIris,
  tailProps, bodyProps, headProps, eyeLProps, eyeRProps,
  headAccessory, neckAccessory,
}: CatShapesProps) {
  return (
    <>
      {/* Tail — animated sway */}
      <AnimatedG testID="tail" animatedProps={tailProps}>
        <Path d="M462 540 C540 548 560 480 526 448 C514 438 500 450 508 462 C528 492 510 520 462 522" fill={furMain} />
        <Path d="M526 448 C514 438 500 450 508 462 C514 470 528 470 530 456" fill={furLight} />
      </AnimatedG>

      {/* Body — animated breathe */}
      <AnimatedG testID="body" animatedProps={bodyProps}>
        <Path d="M338 558 C326 470 352 420 400 420 C448 420 474 470 462 558 Z" fill={furMain} />
        <Path d="M378 430 Q400 448 422 430 L420 520 Q400 534 380 520 Z" fill={furLight} stroke="none" />
        <Path d="M380 470 v40 M420 470 v40" fill="none" strokeWidth={4} />
        <G testID="slot-neck">{neckAccessory}</G>
      </AnimatedG>

      {/* Paws */}
      <Ellipse cx={378} cy={556} rx={20} ry={12} fill={furLight} />
      <Ellipse cx={422} cy={556} rx={20} ry={12} fill={furLight} />

      {/* Head — animated tilt */}
      <AnimatedG testID="head" animatedProps={headProps}>
        <G testID="ear-left">
          <Polygon points="345,350 350,278 392,322" fill={furMain} />
          <Polygon points="358,330 360,298 380,320" fill={furLight} strokeWidth={3} />
        </G>
        <G testID="ear-right">
          <Polygon points="455,350 450,278 408,322" fill={furMain} />
          <Polygon points="442,330 440,298 420,320" fill={furLight} strokeWidth={3} />
        </G>

        <Ellipse cx={400} cy={370} rx={68} ry={60} fill={furMain} />
        <Path d="M352 392 Q360 360 384 372 Q400 382 416 372 Q440 360 448 392 Q440 424 400 426 Q360 424 352 392 Z" fill={furLight} stroke="none" />
        <Path d="M392 322 l8 12 8 -12 Q400 316 392 322 Z" fill={furLight} strokeWidth={3} />

        {/* Eyes — animated blink */}
        <G testID="eyes">
          <AnimatedG testID="eye-left" animatedProps={eyeLProps}>
            <Ellipse cx={376} cy={362} rx={8} ry={11} fill={eyeIris} stroke={OUTLINE} strokeWidth={2} />
            <Ellipse cx={376} cy={363} rx={2.4} ry={5.0} fill={OUTLINE} stroke="none" />
            <Circle cx={378.4} cy={357.6} r={3.0} fill="#FFFFFF" stroke="none" />
          </AnimatedG>
          <AnimatedG testID="eye-right" animatedProps={eyeRProps}>
            <Ellipse cx={424} cy={362} rx={8} ry={11} fill={eyeIris} stroke={OUTLINE} strokeWidth={2} />
            <Ellipse cx={424} cy={363} rx={2.4} ry={5.0} fill={OUTLINE} stroke="none" />
            <Circle cx={426.4} cy={357.6} r={3.0} fill="#FFFFFF" stroke="none" />
          </AnimatedG>
        </G>

        <Path d="M394 384 h12 l-6 7 z" fill={OUTLINE} strokeWidth={3} />
        <Path d="M388 396 q6 7 12 0 q6 7 12 0" fill="none" strokeWidth={3.5} />
        <Path d="M350 386 l-34 -6 M350 396 l-32 6 M450 386 l34 -6 M450 396 l32 6" fill="none" strokeWidth={3} />

        <G testID="slot-head">{headAccessory}</G>
      </AnimatedG>
    </>
  );
}

// ---------------------------------------------------------------------------
// Dog shapes with animated wrappers for tail, body, head, and eyes
// ---------------------------------------------------------------------------
interface DogShapesProps {
  furMain: string;
  furLight: string;
  furDark: string;
  eyeIris: string;
  tailProps: any;
  bodyProps: any;
  headProps: any;
  eyeLProps: any;
  eyeRProps: any;
  headAccessory?: React.ReactNode;
  neckAccessory?: React.ReactNode;
}

function DogShapes({
  furMain, furLight, furDark, eyeIris,
  tailProps, bodyProps, headProps, eyeLProps, eyeRProps,
  headAccessory, neckAccessory,
}: DogShapesProps) {
  return (
    <>
      {/* Tail — animated sway */}
      <AnimatedG testID="tail" animatedProps={tailProps}>
        <Path d="M458 536 C490 530 506 500 500 470 C498 460 486 460 486 472 C488 498 476 514 456 518" fill={furMain} />
      </AnimatedG>

      {/* Body — animated breathe */}
      <AnimatedG testID="body" animatedProps={bodyProps}>
        <Path d="M338 558 C326 470 352 420 400 420 C448 420 474 470 462 558 Z" fill={furMain} />
        <Path d="M376 432 Q400 452 424 432 L422 520 Q400 534 378 520 Z" fill={furLight} stroke="none" />
        <Path d="M380 470 v40 M420 470 v40" fill="none" strokeWidth={4} />
        <G testID="slot-neck">{neckAccessory}</G>
      </AnimatedG>

      {/* Paws */}
      <Ellipse cx={378} cy={556} rx={20} ry={12} fill={furLight} />
      <Ellipse cx={422} cy={556} rx={20} ry={12} fill={furLight} />

      {/* Head — animated tilt */}
      <AnimatedG testID="head" animatedProps={headProps}>
        <Ellipse cx={400} cy={368} rx={66} ry={62} fill={furMain} />

        <Path testID="ear-left" d="M342 330 C312 340 304 400 322 426 C334 440 350 420 352 396 Z" fill={furDark} />
        <Path testID="ear-right" d="M458 330 C488 340 496 400 478 426 C466 440 450 420 448 396 Z" fill={furDark} />

        <Path d="M366 388 Q366 366 400 366 Q434 366 434 388 Q434 422 400 424 Q366 422 366 388 Z" fill={furLight} />

        {/* Eyes — animated blink */}
        <G testID="eyes">
          <AnimatedG testID="eye-left" animatedProps={eyeLProps}>
            <Ellipse cx={380} cy={356} rx={7} ry={9} fill={eyeIris} stroke={OUTLINE} strokeWidth={2} />
            <Ellipse cx={380} cy={357} rx={2.1} ry={4.0} fill={OUTLINE} stroke="none" />
            <Circle cx={382.1} cy={352.4} r={2.7} fill="#FFFFFF" stroke="none" />
          </AnimatedG>
          <AnimatedG testID="eye-right" animatedProps={eyeRProps}>
            <Ellipse cx={420} cy={356} rx={7} ry={9} fill={eyeIris} stroke={OUTLINE} strokeWidth={2} />
            <Ellipse cx={420} cy={357} rx={2.1} ry={4.0} fill={OUTLINE} stroke="none" />
            <Circle cx={422.1} cy={352.4} r={2.7} fill="#FFFFFF" stroke="none" />
          </AnimatedG>
        </G>

        <Ellipse cx={400} cy={382} rx={11} ry={8} fill={OUTLINE} strokeWidth={3} />
        <Path d="M395 404 q5 20 10 0 z" fill="#F2788F" strokeWidth={3} />
        <Path d="M400 390 v9 M386 400 q14 10 28 0" fill="none" strokeWidth={3.5} />

        <G testID="slot-head">{headAccessory}</G>
      </AnimatedG>
    </>
  );
}
