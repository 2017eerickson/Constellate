import apiClient from '../api/client';
import type { Pet, PetCatalog, PetInteractionType, PetPurchaseResponse } from '../types';

export async function getPet(partnershipId: number): Promise<Pet> {
  const { data } = await apiClient.get<Pet>(`/pets/${partnershipId}/`);
  return data;
}

export async function createPet(
  partnershipId: number,
  species: 'cat' | 'dog',
  name?: string,
): Promise<Pet> {
  const { data } = await apiClient.post<Pet>(
    `/pets/${partnershipId}/`,
    { species, ...(name ? { name } : {}) },
  );
  return data;
}

export async function updatePet(
  partnershipId: number,
  updates: Partial<Pick<Pet, 'name' | 'fur' | 'eyes' | 'head_accessory' | 'neck_accessory'>>,
): Promise<Pet> {
  const { data } = await apiClient.patch<Pet>(
    `/pets/${partnershipId}/`,
    updates,
  );
  return data;
}

export interface PetInteractionResponse {
  pet: Pet;
  stardust_earned: number;
  stardust_balance: number;
}

export async function interactWithPet(
  partnershipId: number,
  type: PetInteractionType,
): Promise<PetInteractionResponse> {
  const { data } = await apiClient.post<PetInteractionResponse>(
    `/pets/${partnershipId}/interact/`,
    { type },
  );
  return data;
}

export type PetCooldowns = { feed: number; play: number; pet: number };

export async function getPetCooldowns(partnershipId: number): Promise<PetCooldowns> {
  const { data } = await apiClient.get<PetCooldowns>(
    `/pets/${partnershipId}/interact/cooldown/`,
  );
  return data;
}

export async function getPetCatalog(partnershipId: number): Promise<PetCatalog> {
  const { data } = await apiClient.get<PetCatalog>(
    `/pets/${partnershipId}/catalog/`,
  );
  return data;
}

export async function purchasePetItem(
  partnershipId: number,
  itemType: string,
  itemId: string,
): Promise<PetPurchaseResponse> {
  const { data } = await apiClient.post<PetPurchaseResponse>(
    `/pets/${partnershipId}/purchase/`,
    { item_type: itemType, item_id: itemId },
  );
  return data;
}
