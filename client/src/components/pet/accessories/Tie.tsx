import React from 'react';
import { G, Path, Polygon } from 'react-native-svg';

const OUTLINE = '#1E1A2E';

export default function Tie() {
  return (
    <G testID="tie" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      <Polygon points="390,426 410,426 406,442 394,442" fill="#3B6FD9" />
      <Polygon points="394,442 406,442 414,500 400,516 386,500" fill="#3B6FD9" />
      <Path d="M397 456 l8 -6 M395 474 l12 -9 M393 492 l14 -10" fill="none" stroke="#9CC0FF" strokeWidth={3} />
    </G>
  );
}
