import React, { useEffect, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';
import { default as Text } from '../components/AppText';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { colors } from '../styles/colors';
import { moderateScale } from '../styles/scale';
import { getActivityLog } from '../services/activities';
import { ActivityLog } from '../types';

function timeAgo(dateString: string): string {
  const now = Date.now();
  const then = new Date(dateString).getTime();
  const seconds = Math.floor((now - then) / 1000);
  if (seconds < 60) return 'just now';
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function activityIcon(type: string): string {
  switch (type) {
    case 'affection': return 'heart';
    case 'mood': return 'emoticon-happy';
    case 'journal': return 'book-open-variant';
    case 'pet_interaction': return 'paw';
    case 'skin_purchase': return 'palette';
    case 'pet_item_purchase': return 'shopping';
    default: return 'star-four-points';
  }
}

interface Props {
  route: { params: { partnershipId: number } };
}

export default function ActivityHistoryScreen({ route }: Props) {
  const { partnershipId } = route.params;
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    getActivityLog(partnershipId)
      .then(setLogs)
      .finally(() => setLoading(false));
  }, [partnershipId]);

  const renderItem = ({ item }: { item: ActivityLog }) => (
    <View style={styles.row}>
      <View style={styles.iconWrap}>
        <MaterialCommunityIcons
          name={activityIcon(item.activity_type) as any}
          size={moderateScale(18)}
          color={colors.starGlow}
        />
      </View>
      <View style={styles.content}>
        <Text style={styles.name}>{item.user_name}</Text>
        <Text style={styles.description}>{item.description}</Text>
      </View>
      <View style={styles.right}>
        {item.stardust_earned !== 0 && (
          <View style={styles.stardustRow}>
            <MaterialCommunityIcons
              name="star-four-points"
              size={moderateScale(12)}
              color={item.stardust_earned > 0 ? colors.starGlow : '#ff6b6b'}
            />
            <Text
              style={[
                styles.stardust,
                { color: item.stardust_earned > 0 ? colors.starGlow : '#ff6b6b' },
              ]}
            >
              {item.stardust_earned > 0 ? '+' : ''}{item.stardust_earned}
            </Text>
          </View>
        )}
        <Text style={styles.time}>{timeAgo(item.created_at)}</Text>
      </View>
    </View>
  );

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Activity History</Text>
      {loading ? (
        <Text style={styles.empty}>Loading...</Text>
      ) : logs.length === 0 ? (
        <Text style={styles.empty}>No activity yet</Text>
      ) : (
        <FlatList
          data={logs}
          keyExtractor={(item) => String(item.id)}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.skyDark,
    paddingTop: '15%',
  },
  title: {
    color: colors.starGlow,
    fontSize: moderateScale(20),
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: moderateScale(16),
  },
  list: {
    paddingHorizontal: moderateScale(16),
    paddingBottom: moderateScale(32),
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: moderateScale(12),
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: 'rgba(232, 213, 255, 0.1)',
  },
  iconWrap: {
    width: moderateScale(36),
    height: moderateScale(36),
    borderRadius: moderateScale(18),
    backgroundColor: 'rgba(232, 213, 255, 0.1)',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: moderateScale(12),
  },
  content: {
    flex: 1,
  },
  name: {
    color: colors.starGlow,
    fontSize: moderateScale(14),
    fontWeight: '600',
  },
  description: {
    color: 'rgba(255, 255, 255, 0.6)',
    fontSize: moderateScale(12),
    marginTop: moderateScale(2),
  },
  right: {
    alignItems: 'flex-end',
    marginLeft: moderateScale(8),
  },
  stardustRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: moderateScale(3),
  },
  stardust: {
    fontSize: moderateScale(12),
    fontWeight: '600',
  },
  time: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: moderateScale(10),
    marginTop: moderateScale(2),
  },
  empty: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: moderateScale(14),
    textAlign: 'center',
    marginTop: moderateScale(40),
  },
});
