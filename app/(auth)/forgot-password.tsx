import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import React, { useState } from 'react';
import { ActivityIndicator, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../api/client';
import { useAlertStore } from '../../store/useAlertStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';


export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { primary, getColors, fonts } = useThemeStore();
  const { showAlert } = useAlertStore();
  const colors = getColors();

  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [loading, setLoading] = useState(false);

  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');

  const [showPassword, setShowPassword] = useState(false);

  const handleRequestOTP = async () => {
    if (!email) {
      showAlert({ title: 'Error', message: 'Please enter your email address.', type: 'warning' });
      return;
    }

    setLoading(true);
    try {
      const response = await apiClient.post('/forgot-password', { email });
      setLoading(false);
      setStep('reset');
      showAlert({
        title: 'OTP Sent',
        message: response.data?.message || 'A reset code has been sent to your email.',
        type: 'success'
      });
    } catch (err: any) {
      setLoading(false);
      const errorData = err.response?.data || {};
      showAlert({
        title: 'Error',
        message: errorData.message || 'Failed to send reset code. Please try again.',
        type: 'error'
      });
    }
  };

  const handleResetPassword = async () => {
    if (!code || !password || !passwordConfirmation) {
      showAlert({ title: 'Error', message: 'Please fill in all fields.', type: 'warning' });
      return;
    }

    if (password !== passwordConfirmation) {
      showAlert({ title: 'Error', message: 'Passwords do not match.', type: 'error' });
      return;
    }

    setLoading(true);
    try {
      const response = await apiClient.post('/reset-password', {
        email,
        code,
        password,
        password_confirmation: passwordConfirmation
      });

      // Keep biometric / offline login credentials in sync with the new password
      try {
        const trimmedEmail = email.trim();
        const sanitizedEmail = trimmedEmail.toLowerCase().replace(/[^a-zA-Z0-9.\-_]/g, '_');
        if (sanitizedEmail) {
          await SecureStore.setItemAsync(`password_${sanitizedEmail}`, password);
          const legacyKey = trimmedEmail.replace(/[^a-zA-Z0-9.\-_]/g, '_');
          if (legacyKey && legacyKey !== sanitizedEmail) {
            await SecureStore.setItemAsync(`password_${legacyKey}`, password);
          }
        }
        useAuthStore.getState().setUserPassword(password);
      } catch {
        // Ignore SecureStore failures gracefully
      }

      setLoading(false);
      showAlert({
        title: 'Success',
        message: response.data?.message || 'Password has been reset successfully. Please login with your new password.',
        type: 'success'
      });
      router.replace('/(auth)/login');
    } catch (err: any) {
      setLoading(false);
      const errorData = err.response?.data || {};
      showAlert({
        title: 'Reset Failed',
        message: errorData.message || 'Verification failed. Please check your code and try again.',
        type: 'error'
      });
    }
  };

  const styles = StyleSheet.create({
    safeArea: {
      flex: 1,
    },
    container: {
      padding: 24,
      flexGrow: 1,
    },
    backBtn: {
      marginBottom: 20,
      width: 40,
      height: 40,
      justifyContent: 'center',
      alignItems: 'flex-start',
    },
    title: {
      fontSize: 28,
      fontWeight: '800',
      marginBottom: 12,
      fontFamily: fonts.extraBold
    },
    subtitle: {
      fontSize: 16,
      marginBottom: 32,
      lineHeight: 24,
      fontFamily: fonts.regular
    },
    form: {
      flex: 1,
    },
    label: {
      fontSize: 14,
      fontWeight: '700',
      marginBottom: 8,
      marginLeft: 4,
      fontFamily: fonts.bold
    },
    input: {
      borderWidth: 1.5,
      borderRadius: 16,
      paddingHorizontal: 16,
      paddingVertical: 16,
      fontSize: 16,
      fontWeight: '600',
      marginBottom: 20,
      fontFamily: fonts.semiBold
    },
    passwordContainer: {
      flexDirection: 'row',
      alignItems: 'center',
      borderWidth: 1.5,
      borderRadius: 16,
      paddingHorizontal: 16,
      marginBottom: 20,
    },
    passwordInput: {
      flex: 1,
      paddingVertical: 16,
      fontSize: 16,
      fontWeight: '600',
      fontFamily: fonts.semiBold
    },
    primaryBtn: {
      paddingVertical: 18,
      borderRadius: 18,
      alignItems: 'center',
      shadowColor: '#000',
      shadowOpacity: 0.1,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 10,
      elevation: 2,
      marginTop: 10,
    },
    primaryBtnText: {
      color: '#FFFFFF',
      fontSize: 16,
      fontWeight: '900',
      fontFamily: fonts.extraBold
    },
    resendBtn: {
      marginTop: 24,
      alignItems: 'center',
    },
    resendText: {
      fontSize: 14,
      fontWeight: '500',
      fontFamily: fonts.medium
    }
  });

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: colors.background }]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={styles.container} bounces={false}>
          <TouchableOpacity style={styles.backBtn} onPress={() => step === 'reset' ? setStep('email') : router.back()}>
            <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
          </TouchableOpacity>

          <Text style={[styles.title, { color: colors.textPrimary }]}>
            {step === 'email' ? 'Forgot Password' : 'Reset Password'}
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            {step === 'email'
              ? "Enter the email address associated with your account, and we'll send you a verification code."
              : `Enter the 6-digit code sent to ${email} and your new password.`}
          </Text>

          <View style={styles.form}>
            {step === 'email' ? (
              <>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Email Address</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                  placeholder="email address"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  value={email}
                  onChangeText={setEmail}
                />

                <TouchableOpacity onPress={handleRequestOTP} disabled={loading}>
                  <LinearGradient colors={[primary, primary]} style={styles.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                    {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.primaryBtnText}>Send Reset Code</Text>}
                  </LinearGradient>
                </TouchableOpacity>
              </>
            ) : (
              <>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Reset Code</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                  placeholder="Enter 6-digit code"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="number-pad"
                  maxLength={6}
                  value={code}
                  onChangeText={setCode}
                />

                <Text style={[styles.label, { color: colors.textSecondary }]}>New Password</Text>
                <View style={[styles.passwordContainer, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                  <TextInput
                    style={[styles.passwordInput, { color: colors.textPrimary }]}
                    placeholder="••••••••"
                    placeholderTextColor={colors.textSecondary}
                    secureTextEntry={!showPassword}
                    value={password}
                    onChangeText={setPassword}
                  />
                  <TouchableOpacity onPress={() => setShowPassword(!showPassword)}>
                    <Ionicons name={showPassword ? 'eye-off' : 'eye'} size={20} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>

                <Text style={[styles.label, { color: colors.textSecondary }]}>Confirm New Password</Text>
                <TextInput
                  style={[styles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
                  placeholder="••••••••"
                  placeholderTextColor={colors.textSecondary}
                  secureTextEntry={!showPassword}
                  value={passwordConfirmation}
                  onChangeText={setPasswordConfirmation}
                />

                <TouchableOpacity onPress={handleResetPassword} disabled={loading}>
                  <LinearGradient colors={[primary, primary]} style={styles.primaryBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                    {loading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.primaryBtnText}>Reset Password</Text>}
                  </LinearGradient>
                </TouchableOpacity>

                <TouchableOpacity style={styles.resendBtn} onPress={handleRequestOTP} disabled={loading}>
                  <Text style={[styles.resendText, { color: colors.textSecondary }]}>Didn't get a code? <Text style={{ color: primary, fontWeight: '900', fontFamily: fonts.extraBold }}>Resend</Text></Text>
                </TouchableOpacity>
              </>
            )}
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});
