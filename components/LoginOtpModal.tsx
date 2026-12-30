import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import apiClient from '../api/client';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import { saveSecurePassword, syncAndResolvePostAuthRoute } from '../utils/offlineAuth';

interface LoginOtpModalProps {
  visible: boolean;
  email: string;
  password?: string;
  message?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export const LoginOtpModal: React.FC<LoginOtpModalProps> = ({
  visible,
  email,
  password,
  message,
  onClose,
  onSuccess,
}) => {
  const [otp, setOtp] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const router = useRouter();
  const { isDarkMode } = useThemeStore();
  const colors = {
    cardBackground: isDarkMode ? '#1F2937' : '#FFFFFF',
    text: isDarkMode ? '#F9FAFB' : '#111827',
    textSecondary: isDarkMode ? '#9CA3AF' : '#6B7280',
    border: isDarkMode ? '#374151' : '#D1D5DB',
    background: isDarkMode ? '#111827' : '#F9FAFB',
  };
  const { setToken, setUser, setLastEmail, setUserPassword } = useAuthStore();

  const handleVerify = async () => {
    const trimmedOtp = otp.trim();
    if (!trimmedOtp) {
      setError('Please enter the verification code.');
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const response = await apiClient.post('/verify-login-otp', {
        email: email.trim(),
        otp: trimmedOtp,
      });

      const { token, user } = response.data || {};
      if (token && user) {
        const userEmail = (user?.email || email).trim();
        setToken(token);
        setUser(user);
        setLastEmail(userEmail);
        if (password) {
          setUserPassword(password);
          await saveSecurePassword(userEmail, password);
        }
        const nextRoute = await syncAndResolvePostAuthRoute(userEmail);
        onSuccess?.();
        setOtp('');
        onClose();
        router.replace(nextRoute);
      } else {
        setError(response.data?.message || 'Verification failed. Please try again.');
      }
    } catch (err: any) {
      setError(
        err.response?.data?.message || 'Invalid or expired verification code.'
      );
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
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <View style={[styles.card, { backgroundColor: colors.cardBackground || '#FFFFFF' }]}>
          <View style={styles.header}>
            <View style={styles.iconWrap}>
              <Ionicons name="shield-checkmark-outline" size={26} color="#2563EB" />
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Ionicons name="close" size={22} color={colors.textSecondary || '#6B7280'} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.title, { color: colors.text || '#111827' }]}>
            Verify Your Login
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary || '#6B7280' }]}>
            {message || `Enter the verification code sent to ${email}`}
          </Text>

          <TextInput
            style={[
              styles.input,
              {
                color: colors.text || '#111827',
                borderColor: error ? '#EF4444' : colors.border || '#D1D5DB',
                backgroundColor: colors.background || '#F9FAFB',
              },
            ]}
            placeholder="Enter OTP code"
            placeholderTextColor={colors.textSecondary || '#9CA3AF'}
            value={otp}
            onChangeText={(val) => {
              setOtp(val);
              if (error) setError(null);
            }}
            keyboardType="number-pad"
            autoFocus
            maxLength={10}
          />

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <TouchableOpacity
            style={[styles.button, loading && styles.buttonDisabled]}
            onPress={handleVerify}
            disabled={loading}
          >
            {loading ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={styles.buttonText}>Verify & Sign In</Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 18,
    padding: 22,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.2,
    shadowRadius: 16,
    elevation: 10,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: 12,
    backgroundColor: '#EFF6FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 6,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 18,
  },
  input: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 16,
    letterSpacing: 2,
    textAlign: 'center',
    marginBottom: 10,
  },
  errorText: {
    color: '#EF4444',
    fontSize: 13,
    marginBottom: 10,
    textAlign: 'center',
  },
  button: {
    backgroundColor: '#2563EB',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    marginTop: 6,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
