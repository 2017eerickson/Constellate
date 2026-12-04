import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { default as Text } from './AppText';
import ActionButton from './ActionButton';
import { colors } from '../styles/colors';
import { moderateScale, scale } from '../styles/scale';
import { CalendarInfo } from '../types';
import {
  disconnectCalendar,
  getMyCalendars,
  updateCalendarVisibility,
} from '../services/calendar';

interface CalendarSettingsOverlayProps {
  visible: boolean;
  onClose: () => void;
  onDisconnected: () => void;
}

export default function CalendarSettingsOverlay({
  visible,
  onClose,
  onDisconnected,
}: CalendarSettingsOverlayProps) {
  const [calendars, setCalendars] = useState<CalendarInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [disconnecting, setDisconnecting] = useState(false);

  useEffect(() => {
    if (visible) {
      setLoading(true);
      getMyCalendars()
        .then(setCalendars)
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [visible]);

  async function handleToggle(calendarId: string, isShared: boolean) {
    try {
      const updated = await updateCalendarVisibility(calendarId, isShared);
      setCalendars((prev) =>
        prev.map((c) =>
          c.google_calendar_id === updated.google_calendar_id ? updated : c,
        ),
      );
    } catch {
      // Revert on error
    }
  }

  async function handleDisconnect() {
    setDisconnecting(true);
    try {
      await disconnectCalendar();
      onDisconnected();
      onClose();
    } catch {
      // Error disconnecting
    } finally {
      setDisconnecting(false);
    }
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.sheet}>
          <Pressable style={styles.closeBtn} onPress={onClose}>
            <MaterialCommunityIcons
              name="close"
              size={moderateScale(24)}
              color={colors.white}
            />
          </Pressable>

          <Text style={styles.title}>Calendar Settings</Text>
          <Text style={styles.subtitle}>
            Choose which calendars your partners can see
          </Text>

          <ScrollView style={styles.list}>
            {loading ? (
              <Text style={styles.loadingText}>Loading calendars...</Text>
            ) : calendars.length === 0 ? (
              <Text style={styles.loadingText}>No calendars found</Text>
            ) : (
              calendars.map((cal) => (
                <View key={cal.google_calendar_id} style={styles.calendarRow}>
                  <View style={styles.calendarInfo}>
                    <MaterialCommunityIcons
                      name="calendar"
                      size={scale(18)}
                      color={colors.soulmateAccent}
                    />
                    <Text style={styles.calendarName} numberOfLines={1}>
                      {cal.calendar_summary}
                    </Text>
                  </View>
                  <Switch
                    value={cal.is_shared}
                    onValueChange={(val) =>
                      handleToggle(cal.google_calendar_id, val)
                    }
                    trackColor={{
                      false: 'rgba(255,255,255,0.15)',
                      true: colors.soulmateAccent,
                    }}
                    thumbColor={colors.white}
                  />
                </View>
              ))
            )}
          </ScrollView>

          <ActionButton
            onPress={handleDisconnect}
            text={disconnecting ? 'Disconnecting...' : 'Disconnect Calendar'}
            loading={disconnecting}
            style={styles.disconnectButton}
            textStyle={styles.disconnectText}
          />
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(10, 10, 26, 0.85)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: colors.skyDark,
    borderTopLeftRadius: moderateScale(24),
    borderTopRightRadius: moderateScale(24),
    paddingHorizontal: moderateScale(24),
    paddingBottom: moderateScale(40),
    paddingTop: moderateScale(16),
    maxHeight: '70%',
  },
  closeBtn: {
    alignSelf: 'flex-end',
    padding: moderateScale(8),
  },
  title: {
    color: colors.white,
    fontSize: moderateScale(20),
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: scale(4),
  },
  subtitle: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: moderateScale(13),
    textAlign: 'center',
    marginBottom: scale(20),
  },
  list: {
    marginBottom: scale(20),
  },
  loadingText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: moderateScale(14),
    textAlign: 'center',
    paddingVertical: scale(20),
  },
  calendarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: scale(12),
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.08)',
  },
  calendarInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: scale(12),
  },
  calendarName: {
    color: colors.white,
    fontSize: moderateScale(14),
    marginLeft: scale(10),
    flex: 1,
  },
  disconnectButton: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: colors.error,
  },
  disconnectText: {
    color: colors.error,
    fontSize: moderateScale(14),
  },
});
