import React from 'react';
import { StyleSheet, TouchableOpacity, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { AppText as Text } from '../components';
import { scale, moderateScale } from '../styles/scale';
import { CalendarEvent } from '../types';

interface DayData {
  date: string; // YYYY-MM-DD
  dayOfWeek: string; // Mon, Tue, etc.
  dayOfMonth: number;
  isToday: boolean;
  events: { color: string }[];
}

interface CalendarWeekViewProps {
  days: DayData[];
  selectedDate: string | null;
  onSelectDay: (date: string) => void;
  onPrevWeek: () => void;
  onNextWeek: () => void;
  onPrevMonth: () => void;
  onNextMonth: () => void;
  weekLabel: string; // e.g. "Dec 1 - 7, 2026"
}

export default function CalendarWeekView({
  days,
  selectedDate,
  onSelectDay,
  onPrevWeek,
  onNextWeek,
  onPrevMonth,
  onNextMonth,
  weekLabel,
}: CalendarWeekViewProps) {
  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onPrevMonth} style={styles.arrow}>
          <MaterialCommunityIcons name="chevron-double-left" size={scale(20)} color="rgba(255,255,255,0.5)" />
        </TouchableOpacity>
        <TouchableOpacity onPress={onPrevWeek} style={styles.arrow}>
          <MaterialCommunityIcons name="chevron-left" size={scale(24)} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.weekLabel}>{weekLabel}</Text>
        <TouchableOpacity onPress={onNextWeek} style={styles.arrow}>
          <MaterialCommunityIcons name="chevron-right" size={scale(24)} color="#fff" />
        </TouchableOpacity>
        <TouchableOpacity onPress={onNextMonth} style={styles.arrow}>
          <MaterialCommunityIcons name="chevron-double-right" size={scale(20)} color="rgba(255,255,255,0.5)" />
        </TouchableOpacity>
      </View>

      <View style={styles.weekRow}>
        {days.map((day) => {
          const isSelected = day.date === selectedDate;
          return (
            <TouchableOpacity
              key={day.date}
              style={[
                styles.dayCell,
                isSelected && styles.dayCellSelected,
                day.isToday && !isSelected && styles.dayCellToday,
              ]}
              onPress={() => onSelectDay(day.date)}
            >
              <Text style={styles.dayOfWeek}>{day.dayOfWeek}</Text>
              <Text
                style={[
                  styles.dayNumber,
                  isSelected && styles.dayNumberSelected,
                  day.isToday && !isSelected && styles.dayNumberToday,
                ]}
              >
                {day.dayOfMonth}
              </Text>
              <View style={styles.dotsRow}>
                {day.events.slice(0, 4).map((event, i) => (
                  <View
                    key={i}
                    style={[styles.eventDot, { backgroundColor: event.color }]}
                  />
                ))}
              </View>
              {day.events.length > 4 && (
                <Text style={styles.moreText}>+{day.events.length - 4}</Text>
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

// Helper: build DayData[] from partner events for a given week
export function buildWeekDays(
  weekStart: Date,
  partnerEvents: { partner_id: number; color: string; events: CalendarEvent[] }[],
  visibleIds: Set<number>,
): DayData[] {
  const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const today = new Date();
  const todayStr = formatDate(today);
  const days: DayData[] = [];

  for (let i = 0; i < 7; i++) {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    const dateStr = formatDate(d);

    const dayEvents: { color: string }[] = [];
    for (const partner of partnerEvents) {
      if (!visibleIds.has(partner.partner_id)) continue;
      const hasEvent = partner.events.some((e) => {
        const eventDate = e.start.split('T')[0];
        return eventDate === dateStr;
      });
      if (hasEvent) {
        dayEvents.push({ color: partner.color });
      }
    }

    days.push({
      date: dateStr,
      dayOfWeek: DAY_NAMES[d.getDay()],
      dayOfMonth: d.getDate(),
      isToday: dateStr === todayStr,
      events: dayEvents,
    });
  }

  return days;
}

export function formatDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getWeekStart(date: Date): Date {
  const d = new Date(date);
  const day = d.getDay(); // 0=Sun
  d.setDate(d.getDate() - day + 1); // Monday
  d.setHours(0, 0, 0, 0);
  return d;
}

export function formatWeekLabel(weekStart: Date): string {
  const months = [
    'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
  ];
  const end = new Date(weekStart);
  end.setDate(end.getDate() + 6);
  const startMonth = months[weekStart.getMonth()];
  const endMonth = months[end.getMonth()];
  const year = end.getFullYear();

  if (startMonth === endMonth) {
    return `${startMonth} ${weekStart.getDate()} - ${end.getDate()}, ${year}`;
  }
  return `${startMonth} ${weekStart.getDate()} - ${endMonth} ${end.getDate()}, ${year}`;
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: scale(12),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: scale(12),
  },
  arrow: {
    padding: scale(4),
  },
  weekLabel: {
    fontSize: moderateScale(14),
    color: '#fff',
    fontWeight: 'bold',
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayCell: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: scale(8),
    borderRadius: scale(10),
    marginHorizontal: scale(2),
  },
  dayCellSelected: {
    backgroundColor: 'rgba(124, 77, 255, 0.3)',
  },
  dayCellToday: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
  },
  dayOfWeek: {
    fontSize: moderateScale(10),
    color: 'rgba(255,255,255,0.5)',
    marginBottom: scale(4),
  },
  dayNumber: {
    fontSize: moderateScale(16),
    color: '#fff',
    fontWeight: 'bold',
    marginBottom: scale(4),
  },
  dayNumberSelected: {
    color: '#7c4dff',
  },
  dayNumberToday: {
    color: '#4fc3f7',
  },
  dotsRow: {
    flexDirection: 'row',
    gap: scale(2),
    minHeight: scale(8),
  },
  eventDot: {
    width: scale(6),
    height: scale(6),
    borderRadius: scale(3),
  },
  moreText: {
    fontSize: moderateScale(8),
    color: 'rgba(255,255,255,0.4)',
    marginTop: scale(2),
  },
});
