import React from 'react';
import { Circle, Ellipse, G, Path } from 'react-native-svg';

export interface DogPetProps {
  furMain: string;
  furLight: string;
  furDark: string;
  eyeIris: string;
  headAccessory?: React.ReactNode;
  neckAccessory?: React.ReactNode;
}

const OUTLINE = '#1E1A2E';

export default function DogPet({
  furMain,
  furLight,
  furDark,
  eyeIris,
  headAccessory,
  neckAccessory,
}: DogPetProps) {
  return (
    <G testID="pet" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      {/* Tail */}
      <Path
        testID="tail"
        d="M458 536 C490 530 506 500 500 470 C498 460 486 460 486 472 C488 498 476 514 456 518"
        fill={furMain}
      />

      {/* Body */}
      <G testID="body">
        <Path
          d="M338 558 C326 470 352 420 400 420 C448 420 474 470 462 558 Z"
          fill={furMain}
        />
        <Path
          testID="chest"
          d="M376 432 Q400 452 424 432 L422 520 Q400 534 378 520 Z"
          fill={furLight}
          stroke="none"
        />
        <Path
          testID="legs"
          d="M380 470 v40 M420 470 v40"
          fill="none"
          strokeWidth={4}
        />
        <G testID="slot-neck">{neckAccessory}</G>
      </G>

      {/* Paws */}
      <Ellipse testID="paw-left" cx={378} cy={556} rx={20} ry={12} fill={furLight} />
      <Ellipse testID="paw-right" cx={422} cy={556} rx={20} ry={12} fill={furLight} />

      {/* Head */}
      <G testID="head">
        <Ellipse testID="face" cx={400} cy={368} rx={66} ry={62} fill={furMain} />

        {/* Floppy ears (use furDark) */}
        <Path
          testID="ear-left"
          d="M342 330 C312 340 304 400 322 426 C334 440 350 420 352 396 Z"
          fill={furDark}
        />
        <Path
          testID="ear-right"
          d="M458 330 C488 340 496 400 478 426 C466 440 450 420 448 396 Z"
          fill={furDark}
        />

        {/* Muzzle */}
        <Path
          testID="muzzle"
          d="M366 388 Q366 366 400 366 Q434 366 434 388 Q434 422 400 424 Q366 422 366 388 Z"
          fill={furLight}
        />

        {/* Eyes */}
        <G testID="eyes">
          <G testID="eye-left">
            <Ellipse cx={380} cy={356} rx={7} ry={9} fill={eyeIris} stroke={OUTLINE} strokeWidth={2} />
            <Ellipse testID="pupil-left" cx={380} cy={357} rx={2.1} ry={4.0} fill={OUTLINE} stroke="none" />
            <Circle cx={382.1} cy={352.4} r={2.7} fill="#FFFFFF" stroke="none" />
          </G>
          <G testID="eye-right">
            <Ellipse cx={420} cy={356} rx={7} ry={9} fill={eyeIris} stroke={OUTLINE} strokeWidth={2} />
            <Ellipse testID="pupil-right" cx={420} cy={357} rx={2.1} ry={4.0} fill={OUTLINE} stroke="none" />
            <Circle cx={422.1} cy={352.4} r={2.7} fill="#FFFFFF" stroke="none" />
          </G>
        </G>

        {/* Nose */}
        <Ellipse testID="nose" cx={400} cy={382} rx={11} ry={8} fill={OUTLINE} strokeWidth={3} />

        {/* Tongue and mouth */}
        <Path testID="tongue" d="M395 404 q5 20 10 0 z" fill="#F2788F" strokeWidth={3} />
        <Path testID="mouth" d="M400 390 v9 M386 400 q14 10 28 0" fill="none" strokeWidth={3.5} />

        <G testID="slot-head">{headAccessory}</G>
      </G>
    </G>
  );
}
