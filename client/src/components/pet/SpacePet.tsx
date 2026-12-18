import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo } from 'react-native';
import Svg, { Circle, Ellipse, G, Path, Polygon } from 'react-native-svg';
import Animated, {
  Easing,
  interpolateColor,
  useAnimatedProps,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  cancelAnimation,
} from 'react-native-reanimated';

import {
  type AccessoryId,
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

// --- Animated SVG primitives ---
const AnimatedG = Animated.createAnimatedComponent(G);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

// --- Constants ---
const OUTLINE = '#1E1A2E';
const VIEW_BOX = '50 80 700 680';
const ASPECT = 700 / 680;

// Pivot points for rotation/scale animations (from PLAN.md)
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

  // --- Shared animation values ---
  const shipBob = useSharedValue(0);
  const tailAngle = useSharedValue(0);
  const bodyScaleY = useSharedValue(1);
  const blinkScaleY = useSharedValue(1);
  const antennaProgress = useSharedValue(0);
  const blinkTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // --- Start idle loops ---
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

    // Blink every 3-6s (random delay, quick close-open)
    const scheduleBlink = () => {
      const delay = 3000 + Math.random() * 3000;
      blinkScaleY.value = withDelay(
        delay,
        withSequence(
          withTiming(0.1, { duration: 80 }),
          withTiming(1, { duration: 120 }),
        ),
      );
      blinkTimer.current = setTimeout(scheduleBlink, delay + 200);
    };
    scheduleBlink();
  }, [species]);

  useEffect(() => {
    if (reduceMotion) {
      shipBob.value = 0;
      tailAngle.value = 0;
      bodyScaleY.value = 1;
      blinkScaleY.value = 1;
      antennaProgress.value = 0;
    } else {
      startIdle();
    }
    return () => {
      cancelAnimation(shipBob);
      cancelAnimation(tailAngle);
      cancelAnimation(bodyScaleY);
      cancelAnimation(blinkScaleY);
      cancelAnimation(antennaProgress);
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

  // Body breathe — scale around body center (~400, 490)
  const bodyProps = useAnimatedProps(() => ({
    scaleY: bodyScaleY.value,
    originX: 400,
    originY: 490,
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
    <Svg viewBox={VIEW_BOX} width={size} height={height}>
      <AnimatedG animatedProps={shipProps}>
        {/* Layer 1: Ship back */}
        {inShip && <ShipBack antennaProps={antennaProps} />}

        {/* Layer 2: Pet */}
        <G testID="pet" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
          {species === 'cat' ? (
            <CatShapes
              furMain={furMain} furLight={furLight} eyeIris={eyeIris}
              tailProps={tailProps} bodyProps={bodyProps}
              eyeLProps={eyeLProps} eyeRProps={eyeRProps}
              headAccessory={HeadAccessory && <HeadAccessory />}
              neckAccessory={NeckAccessory && <NeckAccessory />}
            />
          ) : (
            <DogShapes
              furMain={furMain} furLight={furLight} furDark={furDark} eyeIris={eyeIris}
              tailProps={tailProps} bodyProps={bodyProps}
              eyeLProps={eyeLProps} eyeRProps={eyeRProps}
              headAccessory={HeadAccessory && <HeadAccessory />}
              neckAccessory={NeckAccessory && <NeckAccessory />}
            />
          )}
        </G>

        {/* Layer 3: Ship front (dome) */}
        {inShip && <ShipFront />}
      </AnimatedG>
    </Svg>
  );
}

// ---------------------------------------------------------------------------
// Cat shapes (rendered inside the pet G with animated wrappers)
// ---------------------------------------------------------------------------
interface CatShapesProps {
  furMain: string;
  furLight: string;
  eyeIris: string;
  tailProps: any;
  bodyProps: any;
  eyeLProps: any;
  eyeRProps: any;
  headAccessory?: React.ReactNode;
  neckAccessory?: React.ReactNode;
}

function CatShapes({
  furMain, furLight, eyeIris,
  tailProps, bodyProps, eyeLProps, eyeRProps,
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

      {/* Head */}
      <G testID="head">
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
      </G>
    </>
  );
}

// ---------------------------------------------------------------------------
// Dog shapes (rendered inside the pet G with animated wrappers)
// ---------------------------------------------------------------------------
interface DogShapesProps {
  furMain: string;
  furLight: string;
  furDark: string;
  eyeIris: string;
  tailProps: any;
  bodyProps: any;
  eyeLProps: any;
  eyeRProps: any;
  headAccessory?: React.ReactNode;
  neckAccessory?: React.ReactNode;
}

function DogShapes({
  furMain, furLight, furDark, eyeIris,
  tailProps, bodyProps, eyeLProps, eyeRProps,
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

      {/* Head */}
      <G testID="head">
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
      </G>
    </>
  );
}
