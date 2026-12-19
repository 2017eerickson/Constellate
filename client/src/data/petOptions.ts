export type Species = 'cat' | 'dog';
export type PetAction = 'feed' | 'play' | 'pet';
export type PetStatus = 'happy' | 'hungry' | 'sad';

export type CatFurId = 'orange-tabby' | 'tuxedo' | 'white' | 'black' | 'lilac';
export type DogFurId = 'golden' | 'chocolate' | 'black-and-white' | 'white' | 'lilac';
export type FurId = CatFurId | DogFurId;
export type EyeId = 'blue' | 'green' | 'brown' | 'gold';
export type HeadAccessoryId = 'striped-beanie' | 'top-hat' | 'pilot-goggles' | 'space-helmet';
export type NeckAccessoryId = 'checkered-bandana' | 'tie' | 'star-collar' | 'sweater';
export type AccessoryId = HeadAccessoryId | NeckAccessoryId;

export interface FurOption {
  id: string;
  label: string;
  furMain: string;
  furLight: string;
  furDark?: string;
}

export interface EyeOption {
  id: EyeId;
  label: string;
  iris: string;
}

export interface AccessoryOption {
  id: AccessoryId;
  label: string;
  slot: 'head' | 'neck';
}

export const DEFAULTS: Record<Species, { fur: string; eyes: EyeId }> = {
  cat: { fur: 'tuxedo', eyes: 'green' },
  dog: { fur: 'golden', eyes: 'green' },
};

export const CAT_FUR: FurOption[] = [
  { id: 'orange-tabby', label: 'Orange tabby', furMain: '#E8954F', furLight: '#FFF1DC' },
  { id: 'tuxedo',       label: 'Tuxedo',       furMain: '#2E2B3D', furLight: '#F4F2F8' },
  { id: 'white',        label: 'White',         furMain: '#FBF9FD', furLight: '#E9E3F2' },
  { id: 'black',        label: 'Black',         furMain: '#2E2B3D', furLight: '#4A4560' },
  { id: 'lilac',        label: 'Lilac',         furMain: '#A68FD6', furLight: '#F7F2FF' },
];

export const DOG_FUR: FurOption[] = [
  { id: 'golden',          label: 'Golden',          furMain: '#E6B45C', furLight: '#FFF6E0', furDark: '#B9822E' },
  { id: 'chocolate',       label: 'Chocolate',       furMain: '#7A4E2E', furLight: '#E9CFB0', furDark: '#4E2F1B' },
  { id: 'black-and-white', label: 'Black and white', furMain: '#2E2B3D', furLight: '#F4F2F8', furDark: '#1E1A2E' },
  { id: 'white',           label: 'White',            furMain: '#FBF9FD', furLight: '#E9E3F2', furDark: '#D8CDE8' },
  { id: 'lilac',           label: 'Lilac',            furMain: '#A68FD6', furLight: '#F7F2FF', furDark: '#7E66B8' },
];

export const FUR: Record<Species, FurOption[]> = {
  cat: CAT_FUR,
  dog: DOG_FUR,
};

export const EYES: EyeOption[] = [
  { id: 'blue',  label: 'Blue',  iris: '#4FA3E8' },
  { id: 'green', label: 'Green', iris: '#5CC36E' },
  { id: 'brown', label: 'Brown', iris: '#9A6638' },
  { id: 'gold',  label: 'Gold',  iris: '#E8B840' },
];

export const HEAD_ACCESSORIES: AccessoryOption[] = [
  { id: 'striped-beanie', label: 'Striped beanie', slot: 'head' },
  { id: 'top-hat',        label: 'Top hat',        slot: 'head' },
  { id: 'pilot-goggles',  label: 'Pilot goggles',  slot: 'head' },
  { id: 'space-helmet',   label: 'Space helmet',   slot: 'head' },
];

export const NECK_ACCESSORIES: AccessoryOption[] = [
  { id: 'checkered-bandana', label: 'Checkered bandana', slot: 'neck' },
  { id: 'tie',               label: 'Tie',               slot: 'neck' },
  { id: 'star-collar',       label: 'Star collar',       slot: 'neck' },
  { id: 'sweater',           label: 'Sweater',           slot: 'neck' },
];

export const ALL_ACCESSORIES: AccessoryOption[] = [
  ...HEAD_ACCESSORIES,
  ...NECK_ACCESSORIES,
];

export function getFurOptions(species: Species): FurOption[] {
  return FUR[species];
}

export function getFurOption(species: Species, furId: string): FurOption | undefined {
  return FUR[species].find((f) => f.id === furId);
}

export function getEyeOption(eyeId: EyeId): EyeOption | undefined {
  return EYES.find((e) => e.id === eyeId);
}

export function getAccessory(accessoryId: AccessoryId): AccessoryOption | undefined {
  return ALL_ACCESSORIES.find((a) => a.id === accessoryId);
}
