import React, { useState } from 'react';
import { Alert, StyleSheet, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AppText as Text } from '../components';
import { scale, moderateScale } from '../styles/scale';
import { CalendarEvent } from '../types';
import { deleteCalendarEvent } from '../services/calendar';

interface DayEvent {
  event: CalendarEvent;
  color: string;
  partnerName: string;
  attendees?: string[];
}

interface CalendarDayDetailProps {
  date: string; // YYYY-MM-DD
  events: DayEvent[];
  onRefresh?: () => void;
}

function formatDayHeader(dateStr: string): string {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const d = new Date(dateStr + 'T12:00:00');
  return `${days[d.getDay()]}, ${months[d.getMonth()]} ${d.getDate()}`;
}

function formatTime(isoString: string, isAllDay: boolean): string {
  if (isAllDay) return 'All day';
  const d = new Date(isoString);
  const hours = d.getHours();
  const minutes = d.getMinutes();
  const ampm = hours >= 12 ? 'PM' : 'AM';
  const h = hours % 12 || 12;
  const m = minutes.toString().padStart(2, '0');
  return `${h}:${m} ${ampm}`;
}

export default function CalendarDayDetail({ date, events, onRefresh }: CalendarDayDetailProps) {
  const sorted = [...events].sort((a, b) => {
    if (a.event.is_all_day && !b.event.is_all_day) return -1;
    if (!a.event.is_all_day && b.event.is_all_day) return 1;
    return a.event.start.localeCompare(b.event.start);
  });

  const [expanded, setExpanded] = useState<Set<string>>(new Set());

  const toggleExpand = (key: string) => {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  function handleDelete(event: CalendarEvent) {
    Alert.alert('Delete Event', `Remove "${event.title}" from your calendar?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteCalendarEvent(event.calendar_name, event.id);
            onRefresh?.();
          } catch {
            Alert.alert('Error', 'Failed to delete event.');
          }
        },
      },
    ]);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.header}>{formatDayHeader(date)}</Text>
      {sorted.length === 0 ? (
        <Text style={styles.empty}>No events</Text>
      ) : (
        sorted.map((item) => {
          const key = item.event.id + item.partnerName;
          return (
            <TouchableOpacity
              key={key}
              style={styles.eventRow}
              activeOpacity={0.7}
              onPress={() => toggleExpand(key)}
            >
              <View style={[styles.colorBar, { backgroundColor: item.color }]} />
              <View style={styles.eventContent}>
                <Text style={styles.eventTime}>
                  {formatTime(item.event.start, item.event.is_all_day)}
                  {!item.event.is_all_day && ` - ${formatTime(item.event.end, false)}`}
                </Text>
                <Text
                  style={styles.eventTitle}
                  numberOfLines={expanded.has(key) ? undefined : 1}
                >
                  {item.event.title}
                </Text>
                <Text style={styles.partnerName}>{item.partnerName}</Text>
                {expanded.has(key) && item.attendees && item.attendees.length > 0 && (
                  <Text style={styles.partnerName}>
                    Attending: {item.attendees.join(', ')}
                  </Text>
                )}
              </View>
              {item.partnerName === 'You' && (
                <TouchableOpacity
                  style={styles.deleteBtn}
                  onPress={() => handleDelete(item.event)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <MaterialCommunityIcons
                    name="trash-can-outline"
                    size={moderateScale(18)}
                    color="rgba(255,255,255,0.4)"
                  />
                </TouchableOpacity>
              )}
            </TouchableOpacity>
          );
        }))
      }
    </View>
  );
}

// Helper: collect events for a given date from partner data
export function getEventsForDate(
  date: string,
  partnerEvents: { partner_id: number; partner_name: string; color: string; events: CalendarEvent[] }[],
  visibleIds: Set<number>,
): DayEvent[] {
  const result: DayEvent[] = [];
  for (const partner of partnerEvents) {
    if (!visibleIds.has(partner.partner_id)) continue;
    for (const event of partner.events) {
      const eventDate = event.start.split('T')[0];
      if (eventDate === date) {
        result.push({
          event,
          color: partner.color,
          partnerName: partner.partner_name,
        });
      }
    }
  }
  // Deduplicate: if "You" and a partner have the same event, keep only "You" and list partners as attendees
  const keyMap = new Map<string, { yourIdx: number; partners: string[] }>();
  for (let i = 0; i < result.length; i++) {
    const e = result[i];
    const normalStart = new Date(e.event.start).getTime();
    const normalEnd = new Date(e.event.end).getTime();
    const key = `${e.event.title}|${normalStart}|${normalEnd}`;
    if (!keyMap.has(key)) keyMap.set(key, { yourIdx: -1, partners: [] });
    const entry = keyMap.get(key)!;
    if (e.partnerName === 'You') entry.yourIdx = i;
    else entry.partners.push(e.partnerName);
  }
  const yourKeys = new Set<string>();
  for (const [key, entry] of keyMap) {
    if (entry.yourIdx >= 0 && entry.partners.length > 0) {
      result[entry.yourIdx].attendees = entry.partners;
      yourKeys.add(key);
    }
  }
  return result.filter(
    (e) => {
      const ns = new Date(e.event.start).getTime();
      const ne = new Date(e.event.end).getTime();
      return e.partnerName === 'You' || !yourKeys.has(`${e.event.title}|${ns}|${ne}`);
    }
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: scale(16),
    paddingTop: scale(12),
  },
  header: {
    fontSize: moderateScale(16),
    color: '#fff',
    fontWeight: 'bold',
    marginBottom: scale(12),
  },
  empty: {
    fontSize: moderateScale(13),
    color: 'rgba(255,255,255,0.4)',
    textAlign: 'center',
    paddingVertical: scale(16),
  },
  eventRow: {
    flexDirection: 'row',
    marginBottom: scale(10),
    borderRadius: scale(8),
    backgroundColor: 'rgba(255,255,255,0.06)',
    overflow: 'hidden',
  },
  colorBar: {
    width: scale(4),
  },
  eventContent: {
    flex: 1,
    paddingVertical: scale(10),
    paddingHorizontal: scale(12),
  },
  deleteBtn: {
    justifyContent: 'center',
    paddingHorizontal: scale(12),
  },
  eventTime: {
    fontSize: moderateScale(11),
    color: 'rgba(255,255,255,0.6)',
    marginBottom: scale(2),
  },
  eventTitle: {
    fontSize: moderateScale(14),
    color: '#fff',
  },
  partnerName: {
    fontSize: moderateScale(10),
    color: 'rgba(255,255,255,0.4)',
    marginTop: scale(2),
  },
});
