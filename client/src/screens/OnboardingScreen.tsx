import React, { useState } from 'react';
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useAuth } from '../context/AuthContext';
import { completeOnboarding as authCompleteOnboarding } from '../services/auth';
import { getPartnerships } from '../services/partnerships';
import { createPet } from '../services/pets';
import { ActionButton, AppText as Text, LandingBackground } from '../components';
import { scale, moderateScale } from '../styles/scale';
import { APP_FONT } from '../styles/fonts';
import { commonStyles } from '../styles/common';
import { colors } from '../styles/colors';
import type { Species } from '../data/petOptions';

export default function OnboardingScreen() {
  const { user, updateUser } = useAuth();

  // Step 1 state
  const [firstName, setFirstName] = useState('');
  const [birthday, setBirthday] = useState('');

  // Step 2 state
  const [step, setStep] = useState(1);
  const [species, setSpecies] = useState<Species>('cat');
  const [petName, setPetName] = useState('');

  const [isSubmitting, setIsSubmitting] = useState(false);
  const needsName = !user?.first_name;

  async function handleStep1() {
    if (needsName && !firstName.trim()) {
      Alert.alert('Missing Name', 'Please enter your first name');
      return;
    }

    if (!/^\d{2}-\d{2}-\d{4}$/.test(birthday)) {
      Alert.alert('Invalid Date', 'Please enter your birthday as MM-DD-YYYY');
      return;
    }

    setStep(2);
  }

  async function handleStep2() {
    setIsSubmitting(true);
    try {
      // 1. Complete onboarding (creates soulmate partnership via signal)
      const [mm, dd, yyyy] = birthday.split('-');
      const formattedBirthday = `${yyyy}-${mm}-${dd}`;
      const updatedUser = await authCompleteOnboarding(
        formattedBirthday,
        needsName ? firstName.trim() : undefined,
      );

      // 2. Find soulmate partnership
      const partnerships = await getPartnerships();
      const soulmate = partnerships.find((p) => p.relation === 'soulmate');

      // 3. Create pet on soulmate partnership
      if (soulmate) {
        await createPet(soulmate.id, species, petName.trim() || undefined);
      }

      // 4. Now trigger navigation by updating user in context
      updateUser(updatedUser);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : 'Something went wrong';
      Alert.alert('Error', message);
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <LandingBackground>
      <KeyboardAvoidingView
        style={[commonStyles.screenCentered, styles.transparent]}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {step === 1 ? (
          <>
            <Text style={[commonStyles.screenTitle, styles.titleSpacing, styles.whiteText]}>
              {needsName ? 'Welcome!' : `Welcome, ${user?.first_name}!`}
            </Text>
            <Text style={[commonStyles.subtitle, styles.subtitleSpacing, styles.lightText]}>
              Let's get to know you
            </Text>

            {needsName && (
              <TextInput
                style={[commonStyles.inputBordered, styles.inputOverride, styles.frostedInput]}
                placeholder="First Name"
                placeholderTextColor="rgba(255,255,255,0.5)"
                testID="onboarding-name-input"
                value={firstName}
                onChangeText={setFirstName}
                autoCapitalize="words"
              />
            )}

            <TextInput
              style={[commonStyles.inputBordered, styles.inputOverride, styles.frostedInput]}
              placeholder="MM-DD-YYYY"
              placeholderTextColor="rgba(255,255,255,0.5)"
              testID="onboarding-birthday-input"
              value={birthday}
              onChangeText={(text) => {
                const digits = text.replace(/\D/g, '');
                let formatted = digits;
                if (digits.length > 2) formatted = digits.slice(0, 2) + '-' + digits.slice(2);
                if (digits.length > 4)
                  formatted = digits.slice(0, 2) + '-' + digits.slice(2, 4) + '-' + digits.slice(4, 8);
                setBirthday(formatted);
              }}
              keyboardType="number-pad"
              maxLength={10}
            />

            <ActionButton
              variant="google"
              onPress={handleStep1}
              text="Continue"
              testID="onboarding-submit-button"
              style={styles.button}
            />
          </>
        ) : (
          <>
            <Text style={[commonStyles.screenTitle, styles.titleSpacing, styles.whiteText]}>
              Choose your pet!
            </Text>
            <Text style={[commonStyles.subtitle, styles.subtitleSpacing, styles.lightText]}>
              Your space companion
            </Text>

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
                  color={species === 'cat' ? colors.soulmateGlow : 'rgba(255,255,255,0.4)'}
                />
                <Text style={[styles.speciesLabel, species === 'cat' && styles.speciesLabelActive]}>
                  Cat
                </Text>
              </Pressable>

              <Pressable
                style={[styles.speciesBtn, species === 'dog' && styles.speciesBtnActive]}
                onPress={() => setSpecies('dog')}
                accessibilityLabel="Choose dog"
              >
                <MaterialCommunityIcons
                  name="dog"
                  size={moderateScale(56)}
                  color={species === 'dog' ? colors.soulmateGlow : 'rgba(255,255,255,0.4)'}
                />
                <Text style={[styles.speciesLabel, species === 'dog' && styles.speciesLabelActive]}>
                  Dog
                </Text>
              </Pressable>
            </View>

            <TextInput
              style={[commonStyles.inputBordered, styles.inputOverride, styles.frostedInput]}
              placeholder="Name your pet (optional)"
              placeholderTextColor="rgba(255,255,255,0.5)"
              testID="onboarding-pet-name-input"
              value={petName}
              onChangeText={setPetName}
              maxLength={20}
              autoCapitalize="words"
              editable={!isSubmitting}
            />

            <ActionButton
              variant="google"
              onPress={handleStep2}
              text={isSubmitting ? 'Setting up...' : 'Adopt!'}
              testID="onboarding-adopt-button"
              loading={isSubmitting}
              loadingText="Setting up..."
              style={styles.button}
            />

            <Pressable style={styles.backBtn} onPress={() => setStep(1)} disabled={isSubmitting}>
              <Text style={styles.backBtnText}>Back</Text>
            </Pressable>
          </>
        )}
      </KeyboardAvoidingView>
    </LandingBackground>
  );
}

const styles = StyleSheet.create({
  transparent: {
    backgroundColor: 'transparent',
  },
  whiteText: {
    color: '#fff',
  },
  lightText: {
    color: 'rgba(255,255,255,0.8)',
  },
  titleSpacing: {
    marginBottom: moderateScale(8),
  },
  subtitleSpacing: {
    marginBottom: scale(30),
  },
  inputOverride: {
    fontSize: moderateScale(18),
    textAlign: 'center',
    marginBottom: scale(16),
  },
  frostedInput: {
    fontFamily: APP_FONT,
    backgroundColor: 'rgba(255,255,255,0.15)',
    borderColor: 'rgba(255,255,255,0.3)',
    color: '#fff',
  },
  button: {
    paddingHorizontal: scale(32),
    paddingVertical: scale(14),
    marginTop: scale(8),
    padding: undefined,
  },
  speciesRow: {
    flexDirection: 'row',
    gap: moderateScale(16),
    marginBottom: moderateScale(20),
    width: '100%',
  },
  speciesBtn: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: moderateScale(16),
    borderRadius: moderateScale(12),
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: 'rgba(255,255,255,0.1)',
  },
  speciesBtnActive: {
    borderColor: colors.soulmateGlow,
    backgroundColor: 'rgba(179,136,255,0.15)',
  },
  speciesLabel: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: moderateScale(14),
    fontWeight: '600',
    marginTop: moderateScale(8),
  },
  speciesLabelActive: {
    color: colors.soulmateGlow,
  },
  backBtn: {
    marginTop: moderateScale(12),
    paddingVertical: moderateScale(8),
  },
  backBtnText: {
    color: 'rgba(255,255,255,0.5)',
    fontSize: moderateScale(14),
  },
});
