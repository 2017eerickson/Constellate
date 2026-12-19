import React from 'react';
import { Circle, Defs, G, Path, Pattern, Rect } from 'react-native-svg';

const OUTLINE = '#1E1A2E';

export default function StripedBeanie() {
  return (
    <G testID="striped-beanie" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      <Defs>
        <Pattern id="striped-beanie-stripes" width={10} height={12} patternUnits="userSpaceOnUse">
          <Rect width={10} height={12} fill="#FFFFFF" />
          <Rect width={10} height={6} fill={OUTLINE} />
        </Pattern>
      </Defs>
      <Path d="M366 324 Q400 276 434 324 Z" fill="url(#striped-beanie-stripes)" />
      <Rect x={360} y={316} width={80} height={13} rx={6.5} fill={OUTLINE} />
      <Circle cx={400} cy={279} r={10} fill="#FFFFFF" />
    </G>
  );
}
