import React from 'react';
import { Circle, Ellipse, G, Path, Polygon } from 'react-native-svg';

export interface CatPetProps {
  furMain: string;
  furLight: string;
  eyeIris: string;
  headAccessory?: React.ReactNode;
  neckAccessory?: React.ReactNode;
}

const OUTLINE = '#1E1A2E';

export default function CatPet({
  furMain,
  furLight,
  eyeIris,
  headAccessory,
  neckAccessory,
}: CatPetProps) {
  return (
    <G testID="pet" stroke={OUTLINE} strokeWidth={6} strokeLinejoin="round" strokeLinecap="round">
      {/* Tail */}
      <G testID="tail">
        <Path
          d="M462 540 C540 548 560 480 526 448 C514 438 500 450 508 462 C528 492 510 520 462 522"
          fill={furMain}
        />
        <Path
          testID="tail-tip"
          d="M526 448 C514 438 500 450 508 462 C514 470 528 470 530 456"
          fill={furLight}
        />
      </G>

      {/* Body */}
      <G testID="body">
        <Path
          d="M338 558 C326 470 352 420 400 420 C448 420 474 470 462 558 Z"
          fill={furMain}
        />
        <Path
          testID="chest"
          d="M378 430 Q400 448 422 430 L420 520 Q400 534 380 520 Z"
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
        {/* Ears */}
        <G testID="ear-left">
          <Polygon points="345,350 350,278 392,322" fill={furMain} />
          <Polygon points="358,330 360,298 380,320" fill={furLight} strokeWidth={3} />
        </G>
        <G testID="ear-right">
          <Polygon points="455,350 450,278 408,322" fill={furMain} />
          <Polygon points="442,330 440,298 420,320" fill={furLight} strokeWidth={3} />
        </G>

        {/* Face */}
        <Ellipse testID="face" cx={400} cy={370} rx={68} ry={60} fill={furMain} />
        <Path
          testID="muzzle"
          d="M352 392 Q360 360 384 372 Q400 382 416 372 Q440 360 448 392 Q440 424 400 426 Q360 424 352 392 Z"
          fill={furLight}
          stroke="none"
        />
        <Path
          testID="forehead-mark"
          d="M392 322 l8 12 8 -12 Q400 316 392 322 Z"
          fill={furLight}
          strokeWidth={3}
        />

        {/* Eyes */}
        <G testID="eyes">
          <G testID="eye-left">
            <Ellipse cx={376} cy={362} rx={8} ry={11} fill={eyeIris} stroke={OUTLINE} strokeWidth={2} />
            <Ellipse testID="pupil-left" cx={376} cy={363} rx={2.4} ry={5.0} fill={OUTLINE} stroke="none" />
            <Circle cx={378.4} cy={357.6} r={3.0} fill="#FFFFFF" stroke="none" />
          </G>
          <G testID="eye-right">
            <Ellipse cx={424} cy={362} rx={8} ry={11} fill={eyeIris} stroke={OUTLINE} strokeWidth={2} />
            <Ellipse testID="pupil-right" cx={424} cy={363} rx={2.4} ry={5.0} fill={OUTLINE} stroke="none" />
            <Circle cx={426.4} cy={357.6} r={3.0} fill="#FFFFFF" stroke="none" />
          </G>
        </G>

        {/* Nose, mouth, whiskers */}
        <Path testID="nose" d="M394 384 h12 l-6 7 z" fill={OUTLINE} strokeWidth={3} />
        <Path testID="mouth" d="M388 396 q6 7 12 0 q6 7 12 0" fill="none" strokeWidth={3.5} />
        <Path
          testID="whiskers"
          d="M350 386 l-34 -6 M350 396 l-32 6 M450 386 l34 -6 M450 396 l32 6"
          fill="none"
          strokeWidth={3}
        />

        <G testID="slot-head">{headAccessory}</G>
      </G>
    </G>
  );
}
