import React, { useState, useEffect } from 'react';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  StyleSheet,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import apiClient from '../../../api/client';
import { extractErrorMessage } from '../../../utils/errorExtractor';

interface LoginOtpModalProps {
  visible: boolean;
  email: string;
  message?: string;
  primary: string;
  colors: any;
  isDarkMode: boolean;
  fonts?: {
    regular?: string;
    medium?: string;
    semiBold?: string;
    bold?: string;
    extraBold?: string;
  };
  onClose: () => void;
  onSuccess: (token: string, user: any) => Promise<void> | void;
}

export default function LoginOtpModal({
  visible,
  email,
  message,
  primary,
  colors,
  isDarkMode,
  fonts,
  onClose,
  onSuccess,
}: LoginOtpModalProps) {
  const [otp, setOtp] = useState('');
  const [isVerifying, setIsVerifying] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setOtp('');
      setError('');
    }
  }, [visible]);

  const handleVerify = async () => {
    const trimmedOtp = otp.trim();
    if (!trimmedOtp) {
      setError('Please enter the verification code sent to your email.');
      return;
    }

    setIsVerifying(true);
    setError('');
    try {
      const response = await apiClient.post('/verify-login-otp', {
        email: email.trim(),
        otp: trimmedOtp,
      });

      if (response.data?.token) {
        await onSuccess(response.data.token, response.data.user);
      } else {
        setError(response.data?.message || 'Invalid verification code.');
      }
    } catch (err: any) {
      setError(extractErrorMessage(err));
    } finally {
      setIsVerifying(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.overlay}
      >
        <View style={[styles.card, { backgroundColor: colors.card || (isDarkMode ? '#1E293B' : '#FFFFFF') }]}>
          <View style={styles.header}>
            <View style={[styles.iconBadge, { backgroundColor: `${primary}1A` }]}>
              <Ionicons name="shield-checkmark-outline" size={24} color={primary} />
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn} disabled={isVerifying}>
              <Ionicons name="close" size={22} color={colors.textSecondary || '#64748B'} />
            </TouchableOpacity>
          </View>

          <Text style={[styles.title, { color: colors.text, fontFamily: fonts?.bold }]}>
            Security Verification
          </Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary, fontFamily: fonts?.regular }]}>
            {message || `Enter the OTP code sent to ${email}`}
          </Text>

          <TextInput
            style={[
              styles.input,
              {
                color: colors.text,
                borderColor: error ? '#EF4444' : isDarkMode ? 'rgba(255,255,255,0.18)' : '#CBD5E1',
                backgroundColor: isDarkMode ? 'rgba(255,255,255,0.06)' : '#F8FAFC',
                fontFamily: fonts?.bold,
              },
            ]}
            placeholder="Enter OTP code"
            placeholderTextColor={colors.textSecondary || '#94A3B8'}
            value={otp}
            onChangeText={(val) => {
              setOtp(val);
              if (error) setError('');
            }}
            keyboardType="number-pad"
            maxLength={10}
            autoFocus
            editable={!isVerifying}
          />

          {error ? (
            <Text style={[styles.errorText, { fontFamily: fonts?.medium }]}>{error}</Text>
          ) : null}

          <TouchableOpacity
            style={[styles.verifyBtn, { backgroundColor: primary, opacity: isVerifying ? 0.7 : 1 }]}
            onPress={handleVerify}
            disabled={isVerifying}
          >
            {isVerifying ? (
              <ActivityIndicator color="#FFFFFF" />
            ) : (
              <Text style={[styles.verifyBtnText, { fontFamily: fonts?.bold }]}>
                Verify & Sign In
              </Text>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 400,
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 },
    elevation: 8,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  iconBadge: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  closeBtn: {
    padding: 6,
  },
  title: {
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 20,
  },
  input: {
    borderWidth: 1.5,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 4,
    textAlign: 'center',
    marginBottom: 12,
  },
  errorText: {
    color: '#EF4444',
    fontSize: 13,
    marginBottom: 12,
    textAlign: 'center',
  },
  verifyBtn: {
    borderRadius: 14,
    paddingVertical: 15,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  verifyBtnText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
