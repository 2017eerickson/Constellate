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
  getEventInvites,
  respondToInvite,
  sendEventInvite,
} from '../services/calendar';
import { useAuth } from '../context/AuthContext';

interface InviteOverlayProps {
  visible: boolean;
  onClose: () => void;
}

type Tab = 'send' | 'received';

export default function InviteOverlay({ visible, onClose }: InviteOverlayProps) {
  const { user } = useAuth();
  const [tab, setTab] = useState<Tab>('send');

  // Send tab state
  const [partnerships, setPartnerships] = useState<Partnership[]>([]);
  const [selectedPartnershipId, setSelectedPartnershipId] = useState<number | null>(null);
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [date, setDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  // Received tab state
  const [invites, setInvites] = useState<EventInvite[]>([]);
  const [loadingInvites, setLoadingInvites] = useState(false);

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
        if (active.length > 0 && !selectedPartnershipId) {
          setSelectedPartnershipId(active[0].id);
        }
      })
      .catch(() => {});

    setLoadingInvites(true);
    getEventInvites()
      .then(setInvites)
      .catch(() => {})
      .finally(() => setLoadingInvites(false));
  }, [visible]);

  function getPartnerName(partnership: Partnership): string {
    if (partnership.initiator.id === user?.id) {
      return partnership.partner.first_name;
    }
    return partnership.initiator.first_name;
  }

  async function handleSend() {
    if (!selectedPartnershipId || !title || !date || !startTime || !endTime) return;

    setSending(true);
    try {
      await sendEventInvite({
        partnership_id: selectedPartnershipId,
        title,
        description,
        start_time: `${date}T${startTime}:00Z`,
        end_time: `${date}T${endTime}:00Z`,
      });
      setSent(true);
      setTitle('');
      setDescription('');
      setDate('');
      setStartTime('');
      setEndTime('');
      setTimeout(() => setSent(false), 2000);
    } catch {
      // Error sending
    } finally {
      setSending(false);
    }
  }

  async function handleRespond(inviteId: number, status: 'accepted' | 'declined') {
    try {
      await respondToInvite(inviteId, status);
      setInvites((prev) => prev.filter((i) => i.id !== inviteId));
    } catch {
      // Error responding
    }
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
                <Text style={styles.fieldLabel}>Partner</Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  style={styles.partnerScroll}
                >
                  {partnerships.map((p) => (
                    <TouchableOpacity
                      key={p.id}
                      style={[
                        styles.partnerChip,
                        selectedPartnershipId === p.id && styles.partnerChipActive,
                      ]}
                      onPress={() => setSelectedPartnershipId(p.id)}
                    >
                      <Text
                        style={[
                          styles.partnerChipText,
                          selectedPartnershipId === p.id &&
                            styles.partnerChipTextActive,
                        ]}
                      >
                        {getPartnerName(p)}
                      </Text>
                    </TouchableOpacity>
                  ))}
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

                <Text style={styles.fieldLabel}>Date (YYYY-MM-DD)</Text>
                <TextInput
                  style={styles.input}
                  value={date}
                  onChangeText={setDate}
                  placeholder="2026-12-15"
                  placeholderTextColor="rgba(255,255,255,0.3)"
                />

                <View style={styles.timeRow}>
                  <View style={styles.timeField}>
                    <Text style={styles.fieldLabel}>Start (HH:MM)</Text>
                    <TextInput
                      style={styles.input}
                      value={startTime}
                      onChangeText={setStartTime}
                      placeholder="14:00"
                      placeholderTextColor="rgba(255,255,255,0.3)"
                    />
                  </View>
                  <View style={styles.timeField}>
                    <Text style={styles.fieldLabel}>End (HH:MM)</Text>
                    <TextInput
                      style={styles.input}
                      value={endTime}
                      onChangeText={setEndTime}
                      placeholder="16:00"
                      placeholderTextColor="rgba(255,255,255,0.3)"
                    />
                  </View>
                </View>

                <ActionButton
                  onPress={handleSend}
                  text={sent ? 'Sent!' : 'Send Invite'}
                  loading={sending}
                  loadingText="Sending..."
                  disabled={!title || !date || !startTime || !endTime}
                  style={styles.sendButton}
                />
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
                        {formatInviteTime(invite.start_time)} -{' '}
                        {formatInviteTime(invite.end_time)}
                      </Text>
                      {invite.description ? (
                        <Text style={styles.inviteDesc}>
                          {invite.description}
                        </Text>
                      ) : null}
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
