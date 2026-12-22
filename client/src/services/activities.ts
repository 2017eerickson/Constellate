import apiClient from '../api/client';
import { MoodResponse, Affection, AffectionType, ActivityResponse, JournalResponse, ActivityLog } from '../types';

export async function getMoods(partnershipId: number): Promise<MoodResponse> {
  const { data } = await apiClient.get<MoodResponse>(
    `/activities/${partnershipId}/mood/`,
  );
  return data;
}

export async function setMood(
  partnershipId: number,
  mood: string,
): Promise<ActivityResponse> {
  const { data } = await apiClient.post<ActivityResponse>(
    `/activities/${partnershipId}/mood/`,
    { mood },
  );
  return data;
}

export async function sendAffection(
  partnershipId: number,
  type: AffectionType,
): Promise<Affection & ActivityResponse> {
  const { data } = await apiClient.post<Affection & ActivityResponse>(
    `/activities/${partnershipId}/affection/send/`,
    { type },
  );
  return data;
}

export async function getAffections(
  partnershipId: number,
): Promise<Affection[]> {
  const { data } = await apiClient.get<Affection[]>(
    `/activities/${partnershipId}/affection/`,
  );
  return data;
}

export async function readAffection(
  partnershipId: number,
  affectionId: number,
): Promise<Affection> {
  const { data } = await apiClient.put<Affection>(
    `/activities/${partnershipId}/affection/${affectionId}/read/`,
  );
  return data;
}

export async function getAffectionCooldown(
  partnershipId: number,
): Promise<number> {
  const { data } = await apiClient.get<{ remaining_seconds: number }>(
    `/activities/${partnershipId}/affection/cooldown/`,
  );
  return data.remaining_seconds;
}

export type UnreadCounts = Record<string, { affections: number; moods: number }>;

export async function getUnreadCounts(): Promise<UnreadCounts> {
  const { data } = await apiClient.get<UnreadCounts>('/activities/unread-counts/');
  return data;
}

export async function markMoodRead(partnershipId: number): Promise<void> {
  await apiClient.patch(`/activities/${partnershipId}/mood/read/`);
}

export async function getCurrentQuestion(partnershipId: number): Promise<JournalResponse> {
  const { data } = await apiClient.get<JournalResponse>(
    `/activities/${partnershipId}/journal/`,
  );
  return data;
}

export async function submitAnswer(
  partnershipId: number,
  answerText: string,
): Promise<JournalResponse> {
  const { data } = await apiClient.post<JournalResponse>(
    `/activities/${partnershipId}/journal/answer/`,
    { answer_text: answerText },
  );
  return data;
}

export async function skipQuestion(partnershipId: number): Promise<JournalResponse> {
  const { data } = await apiClient.post<JournalResponse>(
    `/activities/${partnershipId}/journal/skip/`,
  );
  return data;
}

export async function getActivityLog(partnershipId: number): Promise<ActivityLog[]> {
  const { data } = await apiClient.get<ActivityLog[]>(
    `/shop/${partnershipId}/activity-log/`,
  );
  return data;
}

export async function getActivityLogUnreadCount(partnershipId: number): Promise<number> {
  const { data } = await apiClient.get<{ unread_count: number }>(
    `/shop/${partnershipId}/activity-log/unread-count/`,
  );
  return data.unread_count;
}
