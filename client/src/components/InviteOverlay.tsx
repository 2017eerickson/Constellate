import React, { useEffect, useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { default as Text } from './AppText';
import ActionButton from './ActionButton';
import { colors } from '../styles/colors';
import { moderateScale, scale } from '../styles/scale';
import { EventInvite, Partnership } from '../types';
import { getPartnerships } from '../services/partnerships';
import {
  clearInviteHistory,
  getAcceptedInvites,
  getEventInvites,
  getSentInvites,
  respondToInvite,
  sendEventInvite,
} from '../services/calendar';
import { useAuth } from '../context/AuthContext';

interface InviteOverlayProps {
  visible: boolean;
  onClose: () => void;
  onRefresh?: () => void;
}

type Tab = 'send' | 'received';

export default function InviteOverlay({ visible, onClose, onRefresh }: InviteOverlayProps) {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('send');

  // Send tab state
  const [partnerships, setPartnerships] = useState<Partnership[]>([]);
  const [selectedPartnershipIds, setSelectedPartnershipIds] = useState<number[]>([]);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  // Received tab state
  const [invites, setInvites] = useState<EventInvite[]>([]);
  const [acceptedInvites, setAcceptedInvites] = useState<EventInvite[]>([]);
  const [sentInvites, setSentInvites] = useState<EventInvite[]>([]);
  const [loadingInvites, setLoadingInvites] = useState(false);

  function fetchAllInvites() {
    setLoadingInvites(true);
    Promise.all([getEventInvites(), getSentInvites(), getAcceptedInvites()])
      .then(([received, sent, accepted]) => {
        setInvites(received);
        setSentInvites(sent);
        setAcceptedInvites(accepted);
      })
      .catch(() => {})
      .finally(() => setLoadingInvites(false));
  }

  useEffect(() => {
    if (!visible) return;

    getPartnerships()
      .then((data) => {
        const active = data.filter(
          (p) =>
            p.status === 'active' &&
            p.initiator.id !== p.partner.id, // exclude soulmate
        );
        setPartnerships(active);
        if (active.length > 0 && selectedPartnershipIds.length === 0) {
          setSelectedPartnershipIds([active[0].id]);
        }
      })
      .catch(() => {});

    fetchAllInvites();
  }, [visible]);

  function getPartnerName(partnership: Partnership): string {
    if (partnership.initiator.id === user?.id) {
      return partnership.partner.first_name;
    }
    return partnership.initiator.first_name;
  }

  function formatDateInput(raw: string): string {
    const digits = raw.replace(/\D/g, '').slice(0, 8);
    if (digits.length <= 2) return digits;
    if (digits.length <= 4) return `${digits.slice(0, 2)}-${digits.slice(2)}`;
    return `${digits.slice(0, 2)}-${digits.slice(2, 4)}-${digits.slice(4)}`;
  }

  function parseDate(input: string): string {
    const parts = input.split('-');
    if (parts.length !== 3 || parts[2].length !== 4) return '';
    const [mm, dd, yyyy] = parts;
    return `${yyyy}-${mm}-${dd}`;
  }

  function formatTimeInput(raw: string): string {
    const cleaned = raw.replace(/[^0-9aApPmM:\s]/g, '');
    const match = cleaned.match(/^(\d{1,2}):?(\d{0,2})\s*(am|pm|AM|PM|a|p|A|P)?/);
    if (!match) return cleaned;
    let hours = match[1];
    let minutes = match[2] || '';
    let period = (match[3] || '').toUpperCase();
    if (period === 'A') period = 'AM';
    if (period === 'P') period = 'PM';
    if (!period) return cleaned;
    if (!minutes) minutes = '00';
    minutes = minutes.padEnd(2, '0');
    return `${hours}:${minutes} ${period}`;
  }

  function parseTime(input: string): string {
    const match = input.trim().match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (!match) return '';
    let hours = parseInt(match[1], 10);
    const minutes = match[2];
    const period = match[3].toUpperCase();
    if (period === 'PM' && hours !== 12) hours += 12;
    if (period === 'AM' && hours === 12) hours = 0;
    return `${hours.toString().padStart(2, '0')}:${minutes}`;
  }

  async function handleSend() {
    setError('');
    if (selectedPartnershipIds.length === 0) { setError('Select at least one partner.'); return; }
    if (!title) { setError('Title is required.'); return; }
    if (!date) { setError('Date is required.'); return; }
    if (!startTime) { setError('Start time is required.'); return; }
    if (!endTime) { setError('End time is required.'); return; }
    const isoDate = parseDate(date);
    if (!isoDate) { setError('Invalid date. Use MM-DD-YYYY.'); return; }
    const isoStart = parseTime(startTime);
    if (!isoStart) { setError('Invalid start time. Use H:MM AM/PM.'); return; }
    const isoEnd = parseTime(endTime);
    if (!isoEnd) { setError('Invalid end time. Use H:MM AM/PM.'); return; }
    const eventDate = new Date(`${isoDate}T${isoStart}:00`);
    if (eventDate < new Date()) { setError('Date and time cannot be in the past.'); return; }

    setSending(true);
    try {
      await sendEventInvite({
        partnership_ids: selectedPartnershipIds,
        title,
        description,
        start_time: `${isoDate}T${isoStart}:00Z`,
        end_time: `${isoDate}T${isoEnd}:00Z`,
      });
      setSent(true);
      setError('');
      setTitle('');
      setDescription('');
      setDate('');
      setStartTime('');
      setEndTime('');
      setTimeout(() => setSent(false), 2000);
      onRefresh?.();
      fetchAllInvites();
    } catch (err: any) {
      const data = err?.response?.data;
      let msg = 'Failed to send invite. Make sure your calendar is connected.';
      if (data?.error) {
        msg = data.error;
      } else if (data && typeof data === 'object') {
        const firstKey = Object.keys(data)[0];
        if (firstKey) {
          const val = Array.isArray(data[firstKey]) ? data[firstKey][0] : data[firstKey];
          msg = `${firstKey}: ${val}`;
        }
      }
      setError(msg);
    } finally {
      setSending(false);
    }
  }

  async function handleRespond(inviteId: number, status: 'accepted' | 'declined') {
    try {
      await respondToInvite(inviteId, status);
      setInvites((prev) => prev.filter((i) => i.id !== inviteId));
      fetchAllInvites();
      if (status === 'accepted') setTimeout(() => onRefresh?.(), 1500);
    } catch {
      // Error responding
    }
  }

  function formatInviteDate(isoString: string): string {
    const d = new Date(isoString);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    return `${months[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
  }

  function formatInviteTime(isoString: string): string {
    const d = new Date(isoString);
    const hours = d.getHours() % 12 || 12;
    const minutes = d.getMinutes().toString().padStart(2, '0');
    const ampm = d.getHours() >= 12 ? 'PM' : 'AM';
    return `${hours}:${minutes} ${ampm}`;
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

          <Text style={styles.title}>Event Invites</Text>

          {/* Tab selector */}
          <View style={styles.tabRow}>
            <TouchableOpacity
              style={[styles.tab, tab === 'send' && styles.tabActive]}
              onPress={() => setTab('send')}
            >
              <Text
                style={[styles.tabText, tab === 'send' && styles.tabTextActive]}
              >
                Send
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.tab, tab === 'received' && styles.tabActive]}
              onPress={() => setTab('received')}
            >
              <Text
                style={[
                  styles.tabText,
                  tab === 'received' && styles.tabTextActive,
                ]}
              >
                Received{invites.length > 0 ? ` (${invites.length})` : ''}
              </Text>
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.content} showsVerticalScrollIndicator={false}>
            {tab === 'send' ? (
              <View>
                {/* Partner selector */}
                <Text style={styles.fieldLabel}>Partners</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.partnerScroll}
                >
                  {partnerships.map((p) => {
                    const isSelected = selectedPartnershipIds.includes(p.id);
                    return (
                      <TouchableOpacity
                        key={p.id}
                        style={[
                          styles.partnerChip,
                          isSelected && styles.partnerChipActive,
                        ]}
                        onPress={() =>
                          setSelectedPartnershipIds((prev) =>
                            prev.includes(p.id)
                              ? prev.filter((id) => id !== p.id)
                              : [...prev, p.id],
                          )
                        }
                      >
                        <Text
                          style={[
                            styles.partnerChipText,
                            isSelected && styles.partnerChipTextActive,
                          ]}
                        >
                          {getPartnerName(p)}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>

                <Text style={styles.fieldLabel}>Title</Text>
                <TextInput
                  style={styles.input}
                  value={title}
                  onChangeText={setTitle}
                  placeholder="Event title"
                  placeholderTextColor="rgba(255,255,255,0.3)"
                />

                <Text style={styles.fieldLabel}>Description (optional)</Text>
                <TextInput
                  style={[styles.input, styles.inputMultiline]}
                  value={description}
                  onChangeText={setDescription}
                  placeholder="Add details..."
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  multiline
                />

                <Text style={styles.fieldLabel}>Date (MM-DD-YYYY)</Text>
                <TextInput
                  style={styles.input}
                  value={date}
                  onChangeText={(text) => setDate(formatDateInput(text))}
                  placeholder="12-15-2026"
                  placeholderTextColor="rgba(255,255,255,0.3)"
                  keyboardType="number-pad"
                  maxLength={10}
                />

                <View style={styles.timeRow}>
                  <View style={styles.timeField}>
                    <Text style={styles.fieldLabel}>Start</Text>
                    <TextInput
                      style={styles.input}
                      value={startTime}
                      onChangeText={setStartTime}
                      onBlur={() => setStartTime(formatTimeInput(startTime))}
                      placeholder="2:00 PM"
                      placeholderTextColor="rgba(255,255,255,0.3)"
                    />
                  </View>
                  <View style={styles.timeField}>
                    <Text style={styles.fieldLabel}>End</Text>
                    <TextInput
                      style={styles.input}
                      value={endTime}
                      onChangeText={setEndTime}
                      onBlur={() => setEndTime(formatTimeInput(endTime))}
                      placeholder="4:00 PM"
                      placeholderTextColor="rgba(255,255,255,0.3)"
                    />
                  </View>
                </View>

                {error ? <Text style={styles.errorText}>{error}</Text> : null}

                <ActionButton
                  onPress={handleSend}
                  text={sent ? 'Sent!' : 'Send Invite'}
                  loading={sending}
                  loadingText="Sending..."
                  style={styles.sendButton}
                />

                {sentInvites.length > 0 && (
                  <>
                    <View style={styles.sectionRow}>
                      <Text style={styles.sectionLabel}>Sent Invites</Text>
                      <TouchableOpacity onPress={async () => { await clearInviteHistory('sent'); fetchAllInvites(); }}>
                        <Text style={styles.clearText}>Clear</Text>
                      </TouchableOpacity>
                    </View>
                    {Object.values(
                      sentInvites.reduce((groups, invite) => {
                        const key = `${invite.title}|${invite.start_time}|${invite.end_time}`;
                        if (!groups[key]) groups[key] = [];
                        groups[key].push(invite);
                        return groups;
                      }, {} as Record<string, typeof sentInvites>)
                    ).map((group) => (
                      <View key={group[0].id} style={styles.inviteCard}>
                        <Text style={styles.inviteTitle}>{group[0].title}</Text>
                        <Text style={styles.inviteFrom}>
                          To {group.map((inv) => inv.recipient_name).join(', ')}
                        </Text>
                        <Text style={styles.inviteTime}>
                          {formatInviteDate(group[0].start_time)}
                        </Text>
                        <Text style={styles.inviteTime}>
                          {formatInviteTime(group[0].start_time)} -{' '}
                          {formatInviteTime(group[0].end_time)}
                        </Text>
                        <Text style={styles.inviteFrom}>
                          {group.map((inv) => `${inv.recipient_name} — ${inv.status.charAt(0).toUpperCase() + inv.status.slice(1)}`).join(', ')}
                        </Text>
                      </View>
                    ))}
                  </>
                )}
              </View>
            ) : (
              <View>
                {loadingInvites ? (
                  <Text style={styles.emptyText}>Loading...</Text>
                ) : invites.length === 0 ? (
                  <Text style={styles.emptyText}>No pending invites</Text>
                ) : (
                  invites.map((invite) => (
                    <View key={invite.id} style={styles.inviteCard}>
                      <Text style={styles.inviteTitle}>{invite.title}</Text>
                      <Text style={styles.inviteFrom}>
                        From {invite.sender_name}
                      </Text>
                      <Text style={styles.inviteTime}>
                        {formatInviteDate(invite.start_time)}
                      </Text>
                      <Text style={styles.inviteTime}>
                        {formatInviteTime(invite.start_time)} -{' '}
                        {formatInviteTime(invite.end_time)}
                      </Text>
                      {invite.description ? (
                        <Text style={styles.inviteDesc}>
                          {invite.description}
                        </Text>
                      ) : null}
                      {invite.other_recipients.length > 0 && (
                        <Text style={styles.inviteOtherRecipients}>
                          Also invited: {invite.other_recipients.join(', ')}
                        </Text>
                      )}
                      <View style={styles.inviteActions}>
                        <TouchableOpacity
                          style={styles.acceptBtn}
                          onPress={() => handleRespond(invite.id, 'accepted')}
                        >
                          <Text style={styles.acceptText}>Accept</Text>
                        </TouchableOpacity>
                        <TouchableOpacity
                          style={styles.declineBtn}
                          onPress={() => handleRespond(invite.id, 'declined')}
                        >
                          <Text style={styles.declineText}>Decline</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))
                )}

                {acceptedInvites.length > 0 && (
                  <>
                    <View style={styles.sectionRow}>
                      <Text style={styles.sectionLabel}>Accepted</Text>
                      <TouchableOpacity onPress={async () => { await clearInviteHistory('accepted'); fetchAllInvites(); }}>
                        <Text style={styles.clearText}>Clear</Text>
                      </TouchableOpacity>
                    </View>
                    {acceptedInvites.map((invite) => (
                      <View key={invite.id} style={styles.inviteCard}>
                        <Text style={styles.inviteTitle}>{invite.title}</Text>
                        <Text style={styles.inviteFrom}>
                          From {invite.sender_name}
                        </Text>
                        <Text style={styles.inviteTime}>
                          {formatInviteDate(invite.start_time)}
                        </Text>
                        <Text style={styles.inviteTime}>
                          {formatInviteTime(invite.start_time)} -{' '}
                          {formatInviteTime(invite.end_time)}
                        </Text>
                      </View>
                    ))}
                  </>
                )}
              </View>
            )}
          </ScrollView>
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
    maxHeight: '85%',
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
    marginBottom: scale(12),
  },
  // Tabs
  tabRow: {
    flexDirection: 'row',
    marginBottom: scale(16),
    borderRadius: scale(8),
    backgroundColor: 'rgba(255,255,255,0.08)',
    padding: scale(3),
  },
  tab: {
    flex: 1,
    paddingVertical: scale(8),
    borderRadius: scale(6),
    alignItems: 'center',
  },
  tabActive: {
    backgroundColor: colors.soulmateAccent,
  },
  tabText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: moderateScale(13),
    fontWeight: '600',
  },
  tabTextActive: {
    color: colors.white,
  },
  content: {
    flexGrow: 0,
  },
  // Send tab
  fieldLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: moderateScale(12),
    marginBottom: scale(6),
    marginTop: scale(12),
  },
  input: {
    backgroundColor: 'rgba(255,255,255,0.08)',
    borderRadius: scale(8),
    paddingHorizontal: scale(12),
    paddingVertical: scale(10),
    color: colors.white,
    fontSize: moderateScale(14),
  },
  inputMultiline: {
    minHeight: scale(60),
    textAlignVertical: 'top',
  },
  timeRow: {
    flexDirection: 'row',
    gap: scale(12),
  },
  timeField: {
    flex: 1,
  },
  partnerScroll: {
    marginBottom: scale(4),
  },
  partnerChip: {
    paddingHorizontal: scale(14),
    paddingVertical: scale(6),
    borderRadius: scale(16),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    marginRight: scale(8),
  },
  partnerChipActive: {
    backgroundColor: colors.soulmateAccent + '30',
    borderColor: colors.soulmateAccent,
  },
  partnerChipText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: moderateScale(13),
  },
  partnerChipTextActive: {
    color: colors.white,
  },
  sendButton: {
    marginTop: scale(20),
  },
  errorText: {
    color: '#ff6b6b',
    fontSize: moderateScale(12),
    textAlign: 'center' as const,
    marginBottom: scale(8),
  },
  sectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: scale(24),
    marginBottom: scale(10),
  },
  sectionLabel: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: moderateScale(13),
    fontWeight: '600',
  },
  clearText: {
    color: colors.error,
    fontSize: moderateScale(13),
  },
  inviteStatus: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: moderateScale(12),
    marginTop: scale(4),
  },
  inviteStatusAccepted: {
    color: colors.soulmateAccent,
  },
  // Received tab
  emptyText: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: moderateScale(14),
    textAlign: 'center',
    paddingVertical: scale(30),
  },
  inviteCard: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: scale(10),
    padding: scale(14),
    marginBottom: scale(10),
  },
  inviteTitle: {
    color: colors.white,
    fontSize: moderateScale(16),
    fontWeight: '600',
    marginBottom: scale(4),
  },
  inviteFrom: {
    color: colors.soulmateAccent,
    fontSize: moderateScale(12),
    marginBottom: scale(4),
  },
  inviteTime: {
    color: 'rgba(255,255,255,0.6)',
    fontSize: moderateScale(12),
    marginBottom: scale(4),
  },
  inviteDesc: {
    color: 'rgba(255,255,255,0.4)',
    fontSize: moderateScale(12),
    marginBottom: scale(8),
  },
  inviteOtherRecipients: {
    color: colors.soulmateAccent,
    fontSize: moderateScale(12),
    marginBottom: scale(8),
  },
  inviteActions: {
    flexDirection: 'row',
    gap: scale(10),
    marginTop: scale(4),
  },
  acceptBtn: {
    flex: 1,
    backgroundColor: colors.soulmateAccent,
    paddingVertical: scale(8),
    borderRadius: scale(6),
    alignItems: 'center',
  },
  acceptText: {
    color: colors.white,
    fontSize: moderateScale(13),
    fontWeight: '600',
  },
  declineBtn: {
    flex: 1,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.2)',
    paddingVertical: scale(8),
    borderRadius: scale(6),
    alignItems: 'center',
  },
  declineText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: moderateScale(13),
  },
});
