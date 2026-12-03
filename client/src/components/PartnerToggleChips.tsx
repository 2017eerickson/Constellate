import React from 'react';
import { ScrollView, StyleSheet, TouchableOpacity, View } from 'react-native';
import { AppText as Text } from '../components';
import { scale, moderateScale } from '../styles/scale';

interface Partner {
  id: number;
  name: string;
  color: string;
}

interface PartnerToggleChipsProps {
  partners: Partner[];
  visibleIds: Set<number>;
  onToggle: (id: number) => void;
}

export default function PartnerToggleChips({
  partners,
  visibleIds,
  onToggle,
}: PartnerToggleChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.container}
    >
      {partners.map((partner) => {
        const isActive = visibleIds.has(partner.id);
        return (
          <TouchableOpacity
            key={partner.id}
            style={[
              styles.chip,
              { borderColor: partner.color },
              isActive && { backgroundColor: partner.color + '30' },
            ]}
            onPress={() => onToggle(partner.id)}
          >
            <View
              style={[
                styles.dot,
                { backgroundColor: isActive ? partner.color : 'transparent' },
                !isActive && { borderWidth: 2, borderColor: partner.color },
              ]}
            />
            <Text
              style={[
                styles.chipText,
                { color: isActive ? '#fff' : 'rgba(255,255,255,0.5)' },
              ]}
            >
              {partner.name}
            </Text>
          </TouchableOpacity>
        );
      })}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: scale(16),
    paddingVertical: scale(8),
    gap: scale(8),
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: scale(12),
    paddingVertical: scale(6),
    borderRadius: scale(20),
    borderWidth: 1,
  },
  dot: {
    width: scale(8),
    height: scale(8),
    borderRadius: scale(4),
    marginRight: scale(6),
  },
  chipText: {
    fontSize: moderateScale(12),
  },
});
