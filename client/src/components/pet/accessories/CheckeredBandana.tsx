import React from 'react';
import { Defs, G, Pattern, Polygon, Rect } from 'react-native-svg';

const OUTLINE = '#1E1A2E';

export default function CheckeredBandana() {
  return (
    <G testID="checkered-bandana" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      <Defs>
        <Pattern id="bandana-check" width={14} height={14} patternUnits="userSpaceOnUse">
          <Rect width={14} height={14} fill="#FFFFFF" />
          <Rect width={7} height={7} fill={OUTLINE} />
          <Rect x={7} y={7} width={7} height={7} fill={OUTLINE} />
        </Pattern>
      </Defs>
      <Polygon points="355,428 445,428 400,471" fill="url(#bandana-check)" />
    </G>
  );
}
