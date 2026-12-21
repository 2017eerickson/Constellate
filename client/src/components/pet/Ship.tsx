import React from 'react';
import { Circle, Ellipse, G, Line, Path } from 'react-native-svg';
import Animated from 'react-native-reanimated';

const OUTLINE = '#1E1A2E';
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface ShipBackProps {
  antennaProps?: any;
}

export function ShipBack({ antennaProps }: ShipBackProps = {}) {
  return (
    <G testID="ship-back" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      {/* Hull */}
      <G testID="hull">
        <Ellipse cx={400} cy={640} rx={340} ry={105} fill="#5B4896" />
        <Path d="M90 660 Q400 730 710 660" fill="none" stroke="#3A2D6B" strokeWidth={5} />
        <Path d="M120 700 Q400 770 680 700" fill="none" stroke="#3A2D6B" strokeWidth={4} />
      </G>

      {/* Deck */}
      <Ellipse testID="deck" cx={400} cy={560} rx={262} ry={36} fill="#A795DB" />

      {/* Antenna with animated light */}
      <G testID="antenna">
        <Line x1={400} y1={184} x2={400} y2={120} />
        {antennaProps ? (
          <AnimatedCircle testID="antenna-light" cx={400} cy={106} r={15} animatedProps={antennaProps} />
        ) : (
          <Circle testID="antenna-light" cx={400} cy={106} r={15} fill="#7ED68A" />
        )}
      </G>

      {/* Sprouts */}
      <G testID="sprouts" strokeWidth={4}>
        <Path d="M215 560 v-34 M240 562 v-22 M268 560 v-40" fill="none" />
        <Circle cx={215} cy={522} r={8} fill={OUTLINE} />
        <Circle cx={240} cy={536} r={6} fill={OUTLINE} />
        <Circle cx={268} cy={516} r={8} fill={OUTLINE} />
        <Path d="M535 560 v-30 M560 562 v-44 M585 560 v-24" fill="none" />
        <Path d="M552 520 l8 -12 8 12" fill="none" stroke="#7ED68A" />
        <Circle cx={535} cy={526} r={7} fill="#7ED68A" />
        <Circle cx={585} cy={532} r={6} fill={OUTLINE} />
      </G>
    </G>
  );
}

export function ShipFront() {
  return (
    <G testID="ship-front" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      {/* Dome outline */}
      <Path testID="dome-outline" d="M150 565 A250 380 0 0 1 650 565" fill="rgba(200, 200, 220, 0.15)" />

      {/* Dome shine */}
      <G testID="dome-shine" stroke="#FFFFFF" strokeWidth={12} opacity={0.7} fill="none">
        <Path d="M548 268 Q590 320 600 400" />
        <Path d="M520 236 Q528 242 534 250" />
      </G>
    </G>
  );
}
