import React from 'react';
import { Circle, G, Rect } from 'react-native-svg';

const OUTLINE = '#1E1A2E';

export default function PilotGoggles() {
  return (
    <G testID="pilot-goggles" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      <Rect x={338} y={320} width={124} height={10} rx={5} fill="#5B3A2A" strokeWidth={3} />
      <Circle cx={378} cy={325} r={17} fill="#8FE3FF" />
      <Circle cx={422} cy={325} r={17} fill="#8FE3FF" />
      <Circle cx={373} cy={320} r={4} fill="#FFFFFF" stroke="none" />
      <Circle cx={417} cy={320} r={4} fill="#FFFFFF" stroke="none" />
    </G>
  );
}
