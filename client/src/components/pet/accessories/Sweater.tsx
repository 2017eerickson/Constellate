import React from 'react';
import { Defs, G, Path, Pattern, Rect } from 'react-native-svg';

const OUTLINE = '#1E1A2E';

export default function Sweater() {
  return (
    <G testID="sweater" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      <Defs>
        <Pattern id="sweater-stripes" width={10} height={12} patternUnits="userSpaceOnUse">
          <Rect width={10} height={12} fill="#FFFFFF" />
          <Rect width={10} height={6} fill={OUTLINE} />
        </Pattern>
      </Defs>
      <Path
        d="M344 528 C334 474 354 424 400 424 C446 424 466 474 456 528 Z"
        fill="url(#sweater-stripes)"
      />
      <Rect x={366} y={418} width={68} height={14} rx={7} fill={OUTLINE} />
      <Rect x={338} y={516} width={124} height={16} rx={8} fill={OUTLINE} />
      <Path
        d="M400 452 l5 10 11 1 -8 7 3 11 -11 -6 -11 6 3 -11 -8 -7 11 -1z"
        fill="#FFD166"
        strokeWidth={3}
      />
    </G>
  );
}
