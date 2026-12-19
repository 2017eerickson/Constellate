import React from 'react';
import { Circle, G, Path, Rect } from 'react-native-svg';

const OUTLINE = '#1E1A2E';

export default function SpaceHelmet() {
  return (
    <G testID="space-helmet" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      <Circle cx={400} cy={364} r={96} fill="#BFE6FF" opacity={0.3} />
      <Circle cx={400} cy={364} r={96} fill="none" />
      <Path d="M448 300 Q478 330 480 370" fill="none" stroke="#FFFFFF" strokeWidth={10} opacity={0.8} />
      <Rect x={340} y={448} width={120} height={16} rx={8} fill="#A795DB" />
    </G>
  );
}
