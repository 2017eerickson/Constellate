import type { ComponentType } from 'react';
import type { AccessoryId } from '../../../data/petOptions';

import CheckeredBandana from './CheckeredBandana';
import PilotGoggles from './PilotGoggles';
import SpaceHelmet from './SpaceHelmet';
import StarCollar from './StarCollar';
import StripedBeanie from './StripedBeanie';
import Sweater from './Sweater';
import Tie from './Tie';
import TopHat from './TopHat';

export interface AccessoryEntry {
  slot: 'head' | 'neck';
  Component: ComponentType;
}

export const ACCESSORIES: Record<AccessoryId, AccessoryEntry> = {
  'striped-beanie':    { slot: 'head', Component: StripedBeanie },
  'top-hat':           { slot: 'head', Component: TopHat },
  'pilot-goggles':     { slot: 'head', Component: PilotGoggles },
  'space-helmet':      { slot: 'head', Component: SpaceHelmet },
  'checkered-bandana': { slot: 'neck', Component: CheckeredBandana },
  'tie':               { slot: 'neck', Component: Tie },
  'star-collar':       { slot: 'neck', Component: StarCollar },
  'sweater':           { slot: 'neck', Component: Sweater },
};

export {
  CheckeredBandana,
  PilotGoggles,
  SpaceHelmet,
  StarCollar,
  StripedBeanie,
  Sweater,
  Tie,
  TopHat,
};
