import React, { useEffect, useRef } from 'react';
import { StyleSheet } from 'react-native';
import LottieView from 'lottie-react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

// Map action effects to Lottie assets
const LOTTIE_ASSETS = {
  'food-bowl': require('../../../assets/lottie/crumbs.json'),
  crumbs: require('../../../assets/lottie/crumbs.json'),
  ball: require('../../../assets/lottie/bouncing_ball.json'),
  sparkles: require('../../../assets/lottie/sparkles.json'),
  hearts: require('../../../assets/lottie/floating_hearts.json'),
} as const;

export type EffectName = keyof typeof LOTTIE_ASSETS;

interface LottieEffectProps {
  effect: EffectName | null;
  onComplete?: () => void;
  size: number;
}

export default function LottieEffect({ effect, onComplete, size }: LottieEffectProps) {
  const lottieRef = useRef<LottieView>(null);
  const opacity = useSharedValue(0);

  useEffect(() => {
    if (effect) {
      opacity.value = withTiming(1, { duration: 150 });
      lottieRef.current?.reset();
      lottieRef.current?.play();
    } else {
      opacity.value = withTiming(0, { duration: 150 });
    }
  }, [effect]);

  const animatedStyle = useAnimatedStyle(() => ({
    opacity: opacity.value,
  }));

  if (!effect) return null;

  const source = LOTTIE_ASSETS[effect];

  return (
    <Animated.View style={[styles.container, animatedStyle, { width: size, height: size }, effect === 'hearts' && { transform: [{ translateY: '-10%' }] }]} pointerEvents="none">
      <LottieView
        ref={lottieRef}
        source={source}
        style={styles.lottie}
        loop={false}
        autoPlay={false}
        onAnimationFinish={() => {
          opacity.value = withTiming(0, { duration: 200 });
          onComplete?.();
        }}
      />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    ...StyleSheet.absoluteFillObject,
    justifyContent: 'center',
    alignItems: 'center',
},
  lottie: {
    width: '80%',
    height: '80%',
  },
});
