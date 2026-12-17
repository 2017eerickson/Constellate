import React, { useCallback, useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Clipboard from 'expo-clipboard';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useAuth } from '../context/AuthContext';
import { AppText as Text, Card, ActionButton } from '../components';
import AddPartnerButton from '../components/AddPartnerButton';
import PartnerToggleChips from '../components/PartnerToggleChips';
import CalendarWeekView, {
  buildWeekDays,
  formatDate,
  formatWeekLabel,
  getWeekStart,
} from '../components/CalendarWeekView';
import CalendarDayDetail, { getEventsForDate } from '../components/CalendarDayDetail';
import CalendarSettingsOverlay from '../components/CalendarSettingsOverlay';
import InviteOverlay from '../components/InviteOverlay';
import { scale, moderateScale, verticalScale } from '../styles/scale';
import { colors } from '../styles/colors';
import { getCalendarStatus, getSharedEvents, getEventInvites } from '../services/calendar';
import { requestCalendarAccess } from '../services/auth';
import { connectCalendar } from '../services/calendar';
import { getPartnerships } from '../services/partnerships';
import { PartnerEvents } from '../types';

type MainStackParamList = {
  Tabs: undefined;
  Settings: undefined;
  Connect: undefined;
};

export default function HomeScreen() {
  const { user } = useAuth();
  const [copied, setCopied] = useState(false);
  const navigation = useNavigation<NativeStackNavigationProp<MainStackParamList>>();

  // Calendar state
  const [calendarConnected, setCalendarConnected] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [weekStart, setWeekStart] = useState(() => getWeekStart(new Date()));
  const [selectedDate, setSelectedDate] = useState<string | null>(formatDate(new Date()));
  const [partnerEvents, setPartnerEvents] = useState<PartnerEvents[]>([]);
  const [visibleIds, setVisibleIds] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(true);
  const [showCalendarSettings, setShowCalendarSettings] = useState(false);
  const [showInviteOverlay, setShowInviteOverlay] = useState(false);
  const [hasPendingInvites, setHasPendingInvites] = useState(false);

  // Check calendar connection status and pending invites on focus
  useFocusEffect(
    useCallback(() => {
      getCalendarStatus()
        .then((res) => setCalendarConnected(res.connected))
        .catch(() => {});
      getEventInvites()
        .then((invites) => setHasPendingInvites(invites.length > 0))
        .catch(() => {});
    }, []),
  );

  function refreshEvents() {
    if (!calendarConnected) {
      setLoading(false);
      return;
    }

    const start = formatDate(weekStart);
    const end = formatDate(new Date(weekStart.getTime() + 6 * 24 * 60 * 60 * 1000));

    setLoading(true);
    getSharedEvents(start, end)
      .then((data) => {
        setPartnerEvents(data);
        // Initialize all partners as visible
        if (visibleIds.size === 0 && data.length > 0) {
          setVisibleIds(new Set(data.map((p) => p.partner_id)));
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }

  // Fetch events when week changes or calendar connects
  useEffect(() => {
    refreshEvents();
  }, [weekStart, calendarConnected]);

  async function handleConnectCalendar() {
    setConnecting(true);
    try {
      const authCode = await requestCalendarAccess();
      if (authCode) {
        await connectCalendar(authCode);
        setCalendarConnected(true);
      }
    } catch (error: any) {
      if (error?.response?.status === 409) {
        Alert.alert(
          'Already Connected',
          'This Google account is already connected to another Constellate account. Please use a different Google account.',
        );
      }
    } finally {
      setConnecting(false);
    }
  }

  function handleTogglePartner(id: number) {
    setVisibleIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }

  function handlePrevWeek() {
    setWeekStart((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() - 7);
      return d;
    });
    setSelectedDate(null);
  }

  function handleNextWeek() {
    setWeekStart((prev) => {
      const d = new Date(prev);
      d.setDate(d.getDate() + 7);
      return d;
    });
    setSelectedDate(null);
  }

  function handlePrevMonth() {
    setWeekStart((prev) => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() - 1);
      return getWeekStart(d);
    });
    setSelectedDate(null);
  }

  function handleNextMonth() {
    setWeekStart((prev) => {
      const d = new Date(prev);
      d.setMonth(d.getMonth() + 1);
      return getWeekStart(d);
    });
    setSelectedDate(null);
  }

  async function handleCopy() {
    if (user?.partner_code) {
      await Clipboard.setStringAsync(user.partner_code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  }

  const weekDays = buildWeekDays(weekStart, partnerEvents, visibleIds);
  const partners = partnerEvents.map((p) => ({
    id: p.partner_id,
    name: p.partner_name,
    color: p.color,
  }));
  const dayEvents = selectedDate
    ? getEventsForDate(selectedDate, partnerEvents, visibleIds)
    : [];

  return (
    <View style={{ flex: 1 }}>
      <LinearGradient
        colors={['#0a0a1a', '#1a1030', '#2a1545']}
        style={StyleSheet.absoluteFill}
      />
      <TouchableOpacity
        style={styles.settingsButton}
        onPress={() => navigation.navigate('Settings')}
      >
        <MaterialCommunityIcons name="cog-outline" size={scale(26)} color={colors.white} />
      </TouchableOpacity>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.greeting}>Hey, {user?.first_name}!</Text>

        {/* Calendar Section */}
        {!calendarConnected ? (
          <Card style={styles.connectCard}>
            <MaterialCommunityIcons
              name="calendar-month"
              size={scale(32)}
              color={colors.soulmateAccent}
            />
            <Text style={styles.connectTitle}>Shared Calendar</Text>
            <Text style={styles.connectDesc}>
              Connect your Google Calendar to share your schedule with partners
            </Text>
            <ActionButton
              onPress={handleConnectCalendar}
              text={connecting ? 'Connecting...' : 'Connect Google Calendar'}
              loading={connecting}
              variant="google"
              style={styles.connectButton}
            />
          </Card>
        ) : (
          <View style={styles.calendarSection}>
            <View style={styles.calendarHeader}>
              <TouchableOpacity
                onPress={() => setShowCalendarSettings(true)}
                style={styles.calendarSettingsBtn}
              >
                <MaterialCommunityIcons
                  name="calendar-edit"
                  size={scale(20)}
                  color="rgba(255,255,255,0.5)"
                />
              </TouchableOpacity>
            </View>

            {partners.length > 0 && (
              <PartnerToggleChips
                partners={partners}
                visibleIds={visibleIds}
                onToggle={handleTogglePartner}
              />
            )}

            <CalendarWeekView
              days={weekDays}
              selectedDate={selectedDate}
              onSelectDay={setSelectedDate}
              onPrevWeek={handlePrevWeek}
              onNextWeek={handleNextWeek}
              onPrevMonth={handlePrevMonth}
              onNextMonth={handleNextMonth}
              weekLabel={formatWeekLabel(weekStart)}
            />

            {selectedDate && (
              <CalendarDayDetail date={selectedDate} events={dayEvents} onRefresh={refreshEvents} />
            )}

            <View style={styles.inviteButtonWrapper}>
              <TouchableOpacity
                style={styles.inviteButton}
                onPress={() => setShowInviteOverlay(true)}
              >
                <MaterialCommunityIcons
                  name="calendar-plus"
                  size={scale(18)}
                  color={colors.white}
                />
                <Text style={styles.inviteButtonText}>Invite</Text>
              </TouchableOpacity>
              {hasPendingInvites && <View style={styles.inviteActivityDot} />}
            </View>
          </View>
        )}

        {/* Compact Partner Code Section */}
        <View style={styles.bottomSection}>
          <Card style={styles.compactCard}>
            <View style={styles.compactRow}>
              <View style={styles.compactLeft}>
                <Text style={styles.compactLabel}>Code</Text>
                <Text style={styles.compactCode}>{user?.partner_code}</Text>
              </View>
              <View style={styles.compactActions}>
                <ActionButton
                  variant="secondary"
                  onPress={handleCopy}
                  text={copied ? 'Copied!' : 'Copy'}
                  style={styles.compactCopyButton}
                  textStyle={styles.compactCopyText}
                />
              </View>
            </View>
          </Card>

          <AddPartnerButton style={styles.addPartnerButton} />
        </View>
      </ScrollView>

      <CalendarSettingsOverlay
        visible={showCalendarSettings}
        onClose={() => setShowCalendarSettings(false)}
        onDisconnected={() => {
          setCalendarConnected(false);
          setPartnerEvents([]);
          setVisibleIds(new Set());
        }}
      />

      <InviteOverlay
        visible={showInviteOverlay}
        onClose={() => {
          setShowInviteOverlay(false);
          getEventInvites()
            .then((invites) => setHasPendingInvites(invites.length > 0))
            .catch(() => {});
        }}
        onRefresh={refreshEvents}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingTop: verticalScale(80),
    paddingBottom: scale(40),
  },
  settingsButton: {
    position: 'absolute',
    top: verticalScale(50),
    right: scale(20),
    zIndex: 1,
  },
  greeting: {
    fontSize: moderateScale(28),
    fontWeight: 'bold',
    marginBottom: scale(20),
    color: colors.white,
    paddingHorizontal: scale(20),
  },
  // Connect calendar prompt
  connectCard: {
    alignItems: 'center',
    padding: scale(24),
    marginBottom: scale(20),
  },
  connectTitle: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    color: colors.textPrimary,
    marginTop: scale(8),
    marginBottom: scale(8),
  },
  connectDesc: {
    fontSize: moderateScale(13),
    color: colors.textMuted,
    textAlign: 'center',
    marginBottom: scale(16),
  },
  connectButton: {
    paddingHorizontal: scale(20),
  },
  // Calendar section
  calendarSection: {
    marginBottom: scale(24),
  },
  calendarHeader: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    paddingHorizontal: scale(16),
    marginBottom: scale(4),
  },
  calendarSettingsBtn: {
    padding: scale(4),
  },
  inviteButtonWrapper: {
    position: 'relative',
    marginTop: scale(16),
    marginHorizontal: scale(20),
  },
  inviteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: scale(6),
    paddingVertical: scale(10),
    borderRadius: scale(8),
    borderWidth: 1,
    borderColor: colors.soulmateAccent,
  },
  inviteActivityDot: {
    position: 'absolute',
    top: -4,
    right: -4,
    width: scale(12),
    height: scale(12),
    borderRadius: scale(6),
    backgroundColor: colors.error,
    shadowColor: colors.error,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.9,
    shadowRadius: 8,
    elevation: 10,
  },
  inviteButtonText: {
    color: colors.white,
    fontSize: moderateScale(14),
    fontWeight: '600',
  },
  // Compact partner code
  bottomSection: {
    paddingHorizontal: scale(4),
  },
  compactCard: {
    padding: scale(12),
    marginBottom: scale(12),
  },
  compactRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  compactLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
  },
  compactLabel: {
    fontSize: moderateScale(12),
    color: colors.textMuted,
  },
  compactCode: {
    fontSize: moderateScale(18),
    fontWeight: 'bold',
    letterSpacing: 3,
  },
  compactActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: scale(8),
  },
  compactCopyButton: {
    paddingHorizontal: scale(12),
    paddingVertical: scale(6),
    borderRadius: scale(6),
    padding: undefined,
  },
  compactCopyText: {
    fontSize: moderateScale(12),
  },
  addPartnerButton: {
    marginHorizontal: scale(16),
  },
});
