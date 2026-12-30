import React, { useState } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Platform, StatusBar, ActivityIndicator, KeyboardAvoidingView, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as SecureStore from 'expo-secure-store';
import apiClient from '../../api/client';
import { useThemeStore } from '../../store/useThemeStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useAlertStore } from '../../store/useAlertStore';
import { SafeAreaView } from 'react-native-safe-area-context';


export default function ChangePinScreen() {
  const router = useRouter();
  const { primary, getColors, success, secondary } = useThemeStore();
  const { showAlert } = useAlertStore();
  const { isBiometricActive, user } = useAuthStore();
  const colors = getColors();

  const [password, setPassword] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleChangePin = async () => {
    if (!password) {
      showAlert({ title: 'Invalid Password', message: 'Please enter your current account password.', type: 'warning' });
      return;
    }
    if (newPin.length < 5) {
      showAlert({ title: 'Invalid PIN', message: 'Your new PIN must be exactly 5 digits.', type: 'warning' });
      return;
    }
    if (confirmPin !== newPin) {
      showAlert({ title: 'Mismatch', message: 'The new PIN and confirmation do not match.', type: 'warning' });
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiClient.post('/change-pin', {
        password: password,
        newPin: newPin,
      });

      if (user?.email) {
        const sanitizedEmail = user.email.replace(/[^a-zA-Z0-9.\-_]/g, '_');
        await SecureStore.setItemAsync(`pin_setup_${sanitizedEmail}`, 'true');
        if (isBiometricActive) {
          await SecureStore.setItemAsync(`biometric_pin_${sanitizedEmail}`, newPin);
        }
      }

      showAlert({
        title: 'PIN Updated',
        message: response.data?.message || 'Your transaction PIN has been updated successfully.',
        type: 'success',
        buttons: [{ text: 'Great!', onPress: () => router.back() }]
      });
    } catch (err: any) {
      showAlert({
        title: 'Update Failed',
        message: err.response?.data?.message || 'Could not update PIN. Please check your password.',
        type: 'error'
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1 }}
      >
        <ScrollView contentContainerStyle={styles.scrollContainer} showsVerticalScrollIndicator={false}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity style={[styles.backBtn, { backgroundColor: colors.surface }]} onPress={() => router.back()}>
              <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
            </TouchableOpacity>
            <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>Security</Text>
            <View style={{ width: 44 }} />
          </View>

          <View style={styles.content}>
            <Text style={[styles.mainTitle, { color: colors.textPrimary }]}>Change Transaction PIN</Text>
            <Text style={[styles.description, { color: colors.textSecondary }]}>
              Enter your current password and your new 5-digit transaction PIN.
            </Text>

            <View style={styles.form}>
              {/* Password Field */}
              <Text style={[styles.label, { color: colors.textSecondary }]}>Account Password</Text>
              <View style={[styles.inputContainer, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <Ionicons name="lock-closed-outline" size={20} color={primary} style={styles.inputIcon} />
                <TextInput
                  style={[styles.input, { color: colors.textPrimary }]}
                  placeholder="Current Password"
                  placeholderTextColor={colors.textSecondary}
                  secureTextEntry={!showPassword}
                  value={password}
                  onChangeText={setPassword}
                />
                <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                  <Ionicons name={showPassword ? "eye-off-outline" : "eye-outline"} size={20} color={colors.textSecondary} />
                </TouchableOpacity>
              </View>

              <View style={styles.divider} />

              {/* PIN Fields */}
              <View style={styles.pinSection}>
                <View style={styles.pinField}>
                  <Text style={[styles.label, { color: colors.textSecondary }]}>New 5-Digit PIN</Text>
                  <TextInput
                    style={[styles.pinInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary }]}
                    placeholder="0 0 0 0 0"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="numeric"
                    maxLength={5}
                    secureTextEntry
                    value={newPin}
                    onChangeText={setNewPin}
                  />
                </View>

                <View style={styles.pinField}>
                  <Text style={[styles.label, { color: colors.textSecondary }]}>Confirm New PIN</Text>
                  <TextInput
                    style={[styles.pinInput, { backgroundColor: colors.surface, borderColor: colors.border, color: colors.textPrimary }]}
                    placeholder="0 0 0 0 0"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="numeric"
                    maxLength={5}
                    secureTextEntry
                    value={confirmPin}
                    onChangeText={setConfirmPin}
                  />
                </View>
              </View>

              <TouchableOpacity
                style={styles.actionBtn}
                onPress={handleChangePin}
                disabled={isLoading}
              >
                <LinearGradient
                  colors={[primary, secondary]}
                  style={styles.gradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#FFF" />
                  ) : (
                    <>
                      <Text style={styles.actionBtnText}>Save New PIN</Text>
                      <Ionicons name="checkmark-circle-outline" size={20} color="#FFF" style={{ marginLeft: 8 }} />
                    </>
                  )}
                </LinearGradient>
              </TouchableOpacity>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContainer: { paddingBottom: 40 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 16 },
  backBtn: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8 },
  headerTitle: { fontSize: 16, fontWeight: '700' },
  content: { paddingHorizontal: 24, paddingTop: 12 },
  mainTitle: { fontSize: 26, fontWeight: '800', marginBottom: 8 },
  description: { fontSize: 15, lineHeight: 22, marginBottom: 32 },
  form: { width: '100%' },
  label: { fontSize: 14, fontWeight: '700', marginBottom: 10, marginLeft: 4 },
  inputContainer: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 60, borderRadius: 16, borderWidth: 1, marginBottom: 24 },
  inputIcon: { marginRight: 12 },
  input: { flex: 1, fontSize: 16, fontWeight: '600' },
  divider: { height: 1, backgroundColor: 'rgba(0,0,0,0.05)', marginBottom: 24 },
  pinSection: { marginBottom: 32 },
  pinField: { marginBottom: 20 },
  pinInput: { height: 64, borderRadius: 20, borderWidth: 1, fontSize: 28, letterSpacing: 12, textAlign: 'center', fontWeight: '800' },
  actionBtn: { width: '100%', height: 60, borderRadius: 18, overflow: 'hidden', marginTop: 12, elevation: 4, shadowColor: '#000', shadowOpacity: 0.1, shadowOffset: { width: 0, height: 4 }, shadowRadius: 12 },
  gradient: { flex: 1, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
  actionBtnText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700' },
});

