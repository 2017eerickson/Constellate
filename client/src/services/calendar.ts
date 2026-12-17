import apiClient from '../api/client';
import { CalendarInfo, PartnerEvents, EventInvite } from '../types';

export async function connectCalendar(
  serverAuthCode: string,
): Promise<{ connected: boolean; calendars: CalendarInfo[] }> {
  const { data } = await apiClient.post('/calendar/connect/', {
    server_auth_code: serverAuthCode,
  });
  return data;
}

export async function disconnectCalendar(): Promise<void> {
  await apiClient.post('/calendar/disconnect/');
}

export async function getCalendarStatus(): Promise<{ connected: boolean; email: string | null }> {
  const { data } = await apiClient.get<{ connected: boolean; email: string | null }>('/calendar/status/');
  return data;
}

export async function getMyCalendars(): Promise<CalendarInfo[]> {
  const { data } = await apiClient.get<CalendarInfo[]>('/calendar/my-calendars/');
  return data;
}

export async function updateCalendarVisibility(
  calendarId: string,
  isShared: boolean,
): Promise<CalendarInfo> {
  const { data } = await apiClient.patch<CalendarInfo>('/calendar/my-calendars/', {
    calendar_id: calendarId,
    is_shared: isShared,
  });
  return data;
}

export async function getSharedEvents(
  start: string,
  end: string,
): Promise<PartnerEvents[]> {
  const { data } = await apiClient.get<PartnerEvents[]>('/calendar/events/', {
    params: { start, end },
  });
  return data;
}

export async function sendEventInvite(invite: {
  partnership_ids: number[];
  title: string;
  description?: string;
  start_time: string;
  end_time: string;
}): Promise<EventInvite[]> {
  const { data } = await apiClient.post<EventInvite[]>('/calendar/invites/', invite);
  return data;
}

export async function getEventInvites(): Promise<EventInvite[]> {
  const { data } = await apiClient.get<EventInvite[]>('/calendar/invites/');
  return data;
}

export async function getSentInvites(): Promise<EventInvite[]> {
  const { data } = await apiClient.get<EventInvite[]>('/calendar/invites/', {
    params: { type: 'sent' },
  });
  return data;
}

export async function getAcceptedInvites(): Promise<EventInvite[]> {
  const { data } = await apiClient.get<EventInvite[]>('/calendar/invites/', {
    params: { type: 'accepted' },
  });
  return data;
}

export async function deleteCalendarEvent(
  calendarId: string,
  eventId: string,
): Promise<void> {
  await apiClient.delete(`/calendar/events/delete/${encodeURIComponent(calendarId)}/${encodeURIComponent(eventId)}/`);
}

export async function clearInviteHistory(type: 'sent' | 'accepted'): Promise<void> {
  await apiClient.delete('/calendar/invites/history/', { params: { type } });
}

export async function respondToInvite(
  inviteId: number,
  status: 'accepted' | 'declined',
): Promise<EventInvite> {
  const { data } = await apiClient.patch<EventInvite>(
    `/calendar/invites/${inviteId}/`,
    { status },
  );
  return data;
}
