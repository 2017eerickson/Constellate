import React from 'react';
import { Ellipse, G, Rect } from 'react-native-svg';

const OUTLINE = '#1E1A2E';

export default function TopHat() {
  return (
    <G testID="top-hat" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      <Rect x={376} y={262} width={48} height={56} rx={4} fill={OUTLINE} stroke="#4A4560" />
      <Rect x={377} y={300} width={46} height={10} fill="#7B6CF6" stroke="none" />
      <Ellipse cx={400} cy={318} rx={38} ry={8} fill={OUTLINE} stroke="#4A4560" />
    </G>
  );
}
