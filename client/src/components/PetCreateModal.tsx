import React, { useState } from 'react';
import {
  Alert,
  Modal,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { default as Text } from './AppText';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { colors } from '../styles/colors';
import { moderateScale } from '../styles/scale';
import { createPet } from '../services/pets';
import type { Pet } from '../types';
import type { Species } from '../data/petOptions';

interface PetCreateModalProps {
  visible: boolean;
  partnershipId: number;
  onCreated: (pet: Pet) => void;
  onClose: () => void;
}

export default function PetCreateModal({
  visible,
  partnershipId,
  onCreated,
  onClose,
}: PetCreateModalProps) {
  const [species, setSpecies] = useState<Species>('cat');
  const [name, setName] = useState('');
  const [loading, setLoading] = useState(false);

  const handleCreate = async () => {
    setLoading(true);
    try {
      const pet = await createPet(partnershipId, species, name.trim() || undefined);
      onCreated(pet);
    } catch (err: any) {
      const msg = err?.response?.data?.error || 'Could not create pet';
      Alert.alert('Error', msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>Adopt a Space Pet!</Text>
          <Text style={styles.subtitle}>Choose a companion for this planet</Text>

          {/* Species picker */}
          <View style={styles.speciesRow}>
            <Pressable
              style={[styles.speciesBtn, species === 'cat' && styles.speciesBtnActive]}
              onPress={() => setSpecies('cat')}
              accessibilityLabel="Choose cat"
            >
              <MaterialCommunityIcons
                name="cat"
                size={moderateScale(56)}
                color={species === 'cat' ? colors.soulmateGlow : 'rgba(255, 255, 255, 0.4)'}
              />
              <Text style={[styles.speciesLabel, species === 'cat' && styles.speciesLabelActive]}>Cat</Text>
            </Pressable>

            <Pressable
              style={[styles.speciesBtn, species === 'dog' && styles.speciesBtnActive]}
              onPress={() => setSpecies('dog')}
              accessibilityLabel="Choose dog"
            >
              <MaterialCommunityIcons
                name="dog"
                size={moderateScale(56)}
                color={species === 'dog' ? colors.soulmateGlow : 'rgba(255, 255, 255, 0.4)'}
              />
              <Text style={[styles.speciesLabel, species === 'dog' && styles.speciesLabelActive]}>Dog</Text>
            </Pressable>
          </View>

          {/* Name input */}
          <TextInput
            style={styles.nameInput}
            placeholder="Name your pet (optional)"
            placeholderTextColor="rgba(255, 255, 255, 0.35)"
            value={name}
            onChangeText={setName}
            maxLength={20}
            autoCapitalize="words"
          />

          {/* Actions */}
          <Pressable
            style={[styles.createBtn, loading && styles.createBtnDisabled]}
            onPress={handleCreate}
            disabled={loading}
          >
            <Text style={styles.createBtnText}>
              {loading ? 'Creating...' : 'Adopt!'}
            </Text>
          </Pressable>

          <Pressable style={styles.skipBtn} onPress={onClose}>
            <Text style={styles.skipBtnText}>Maybe later</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.7)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: moderateScale(24),
  },
  card: {
    width: '100%',
    backgroundColor: colors.skyDark,
    borderRadius: moderateScale(16),
    padding: moderateScale(24),
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(179, 136, 255, 0.3)',
  },
  title: {
    color: colors.white,
    fontSize: moderateScale(22),
    fontWeight: '700',
    marginBottom: moderateScale(4),
  },
  subtitle: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: moderateScale(13),
    marginBottom: moderateScale(16),
  },
  speciesRow: {
    flexDirection: 'row',
    gap: moderateScale(16),
    marginBottom: moderateScale(16),
  },
  speciesBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: moderateScale(16),
    borderRadius: moderateScale(12),
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: 'rgba(255, 255, 255, 0.06)',
  },
  speciesBtnActive: {
    borderColor: colors.soulmateGlow,
    backgroundColor: 'rgba(179, 136, 255, 0.12)',
  },
  speciesLabel: {
    color: 'rgba(255, 255, 255, 0.5)',
    fontSize: moderateScale(14),
    fontWeight: '600',
    marginTop: moderateScale(8),
  },
  speciesLabelActive: {
    color: colors.soulmateGlow,
  },
  nameInput: {
    width: '100%',
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: moderateScale(10),
    paddingHorizontal: moderateScale(14),
    paddingVertical: moderateScale(12),
    fontSize: moderateScale(15),
    color: colors.white,
    marginBottom: moderateScale(16),
  },
  createBtn: {
    width: '100%',
    backgroundColor: colors.soulmateGlow,
    paddingVertical: moderateScale(14),
    borderRadius: moderateScale(12),
    alignItems: 'center',
    marginBottom: moderateScale(8),
  },
  createBtnDisabled: {
    opacity: 0.4,
  },
  createBtnText: {
    color: colors.white,
    fontSize: moderateScale(16),
    fontWeight: '700',
  },
  skipBtn: {
    paddingVertical: moderateScale(8),
  },
  skipBtnText: {
    color: 'rgba(255, 255, 255, 0.4)',
    fontSize: moderateScale(13),
  },
});
