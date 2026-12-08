import apiClient from '../api/client';
import { SkinCatalog, SkinLoadout, PurchaseResponse } from '../types';

export async function getSkinCatalog(partnershipId: number): Promise<SkinCatalog> {
  const { data } = await apiClient.get<SkinCatalog>(
    `/shop/${partnershipId}/catalog/`,
  );
  return data;
}

export async function getLoadout(partnershipId: number): Promise<SkinLoadout> {
  const { data } = await apiClient.get<SkinLoadout>(
    `/shop/${partnershipId}/loadout/`,
  );
  return data;
}

export async function purchaseSkin(
  partnershipId: number,
  skinId: number,
): Promise<PurchaseResponse> {
  const { data } = await apiClient.post<PurchaseResponse>(
    `/shop/${partnershipId}/purchase/`,
    { skin_id: skinId },
  );
  return data;
}

export async function equipSkin(
  partnershipId: number,
  skinId: number,
): Promise<SkinLoadout> {
  const { data } = await apiClient.post<SkinLoadout>(
    `/shop/${partnershipId}/equip/`,
    { skin_id: skinId },
  );
  return data;
}

export async function unequipSkin(
  partnershipId: number,
  slot: string,
): Promise<SkinLoadout> {
  const { data } = await apiClient.post<SkinLoadout>(
    `/shop/${partnershipId}/unequip/`,
    { slot },
  );
  return data;
}
