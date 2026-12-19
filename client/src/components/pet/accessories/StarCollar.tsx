import React from 'react';
import { G, Path, Rect } from 'react-native-svg';

const OUTLINE = '#1E1A2E';

export default function StarCollar() {
  return (
    <G testID="star-collar" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      <Rect x={354} y={424} width={92} height={13} rx={6.5} fill={OUTLINE} stroke="#4A4560" />
      <Path
        d="M400 440 l5 10 11 1 -8 7 3 11 -11 -6 -11 6 3 -11 -8 -7 11 -1z"
        fill="#FFD166"
        strokeWidth={3}
      />
    </G>
  );
}
