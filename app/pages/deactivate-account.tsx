import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeStore } from '../../store/useThemeStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useAlertStore } from '../../store/useAlertStore';
import apiClient from '../../api/client';

export default function DeactivateAccountScreen() {
  const router = useRouter();
  const { getColors, primary, secondary } = useThemeStore();
  const { user, logout } = useAuthStore();
  const { showAlert } = useAlertStore();
  const colors = getColors();

  const [password, setPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [checkedItems, setCheckedItems] = useState<boolean[]>([false, false, false]);

  const allChecked = checkedItems.every(Boolean);

  const toggleCheck = (i: number) => {
    setCheckedItems(prev => prev.map((v, idx) => idx === i ? !v : v));
  };

  const confirmDeactivation = () => {
    if (!allChecked) {
      showAlert({ title: 'Please Confirm', message: 'You must acknowledge all the consequences before proceeding.', type: 'warning' });
      return;
    }
    if (!password) {
      showAlert({ title: 'Password Required', message: 'Enter your account password to confirm deactivation.', type: 'warning' });
      return;
    }

    showAlert({
      title: '⚠️ Final Confirmation',
      message: 'This will permanently deactivate your account. This action CANNOT be undone. Are you absolutely sure?',
      type: 'error',
      buttons: [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Yes, Deactivate', style: 'destructive', onPress: handleDeactivate },
      ],
    });
  };

  const handleDeactivate = async () => {
    setIsLoading(true);
    try {
      await apiClient.post('/user/delete', { password });
      showAlert({
        title: 'Account Deactivated',
        message: 'Your account has been deactivated. You have been logged out.',
        type: 'info',
        buttons: [{
          text: 'OK', style: 'default', onPress: () => {
            logout();
            router.replace('/(auth)/login');
          }
        }],
      });
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Deactivation failed. Please check your password and try again.';
      showAlert({ title: 'Failed', message: msg, type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const consequences = [
    'My wallet balance will be forfeited and cannot be recovered.',
    'All my transaction history will be permanently deleted.',
    'I understand this action cannot be reversed or undone.',
  ];

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Danger Header */}
      <LinearGradient colors={['#EF4444', '#DC2626']} style={styles.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <View style={styles.heroIcon}>
          <Ionicons name="warning" size={34} color="#FFF" />
        </View>
        <Text style={styles.heroTitle}>Deactivate Account</Text>
        <Text style={styles.heroSubtitle}>This is a permanent, irreversible action</Text>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* Warning box */}
        <View style={[styles.warningBox, { backgroundColor: '#FEF2F2', borderColor: '#EF4444' }]}>
          <Ionicons name="alert-circle" size={24} color="#EF4444" />
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={styles.warningTitle}>Account: {user?.email}</Text>
            <Text style={styles.warningText}>
              Deactivating your account will permanently remove all your data, balances, and transaction history.
            </Text>
          </View>
        </View>

        {/* Checklist */}
        <Text style={[styles.sectionLabel, { color: colors.textPrimary }]}>Please confirm you understand:</Text>
        {consequences.map((text, i) => (
          <TouchableOpacity key={i} style={styles.checkRow} onPress={() => toggleCheck(i)}>
            <View style={[
              styles.checkbox,
              { borderColor: checkedItems[i] ? '#EF4444' : colors.border },
              checkedItems[i] && { backgroundColor: '#EF4444' },
            ]}>
              {checkedItems[i] && <Ionicons name="checkmark" size={14} color="#FFF" />}
            </View>
            <Text style={[styles.checkText, { color: colors.textPrimary }]}>{text}</Text>
          </TouchableOpacity>
        ))}

        {/* Password */}
        <Text style={[styles.label, { color: colors.textSecondary }]}>Confirm with Password</Text>
        <View style={[styles.inputBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <Ionicons name="lock-closed-outline" size={20} color="#EF4444" style={{ marginRight: 10 }} />
          <TextInput
            style={[styles.input, { color: colors.textPrimary }]}
            placeholder="Enter your account password"
            placeholderTextColor={colors.textSecondary}
            value={password}
            onChangeText={setPassword}
            secureTextEntry={!showPass}
          />
          <TouchableOpacity onPress={() => setShowPass(!showPass)}>
            <Ionicons name={showPass ? 'eye-off-outline' : 'eye-outline'} size={20} color={colors.textSecondary} />
          </TouchableOpacity>
        </View>

        {/* Deactivate Button */}
        <TouchableOpacity
          style={[styles.deactivateBtn, !allChecked && { opacity: 0.5 }]}
          onPress={confirmDeactivation}
          disabled={isLoading}
        >
          {isLoading ? (
            <ActivityIndicator color="#FFF" />
          ) : (
            <>
              <Ionicons name="trash-outline" size={20} color="#FFF" style={{ marginRight: 8 }} />
              <Text style={styles.deactivateBtnText}>Deactivate My Account</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity style={[styles.cancelBtn, { borderColor: colors.border }]} onPress={() => router.back()}>
          <Text style={[styles.cancelText, { color: colors.textSecondary }]}>Cancel — Keep My Account</Text>
        </TouchableOpacity>

      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  hero: { paddingTop: 36, paddingBottom: 28, paddingHorizontal: 24, alignItems: 'center' },
  heroIcon: {
    width: 64, height: 64, borderRadius: 32,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center', alignItems: 'center', marginBottom: 12,
  },
  heroTitle: { color: '#FFF', fontSize: 22, fontWeight: '900', marginBottom: 4 },
  heroSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '500' },
  content: { padding: 20, paddingBottom: 50 },
  warningBox: {
    flexDirection: 'row', alignItems: 'flex-start',
    borderWidth: 1, borderRadius: 16, padding: 16, marginBottom: 24,
  },
  warningTitle: { color: '#EF4444', fontSize: 14, fontWeight: '800', marginBottom: 4 },
  warningText: { color: '#7F1D1D', fontSize: 13, lineHeight: 20, fontWeight: '500' },
  sectionLabel: { fontSize: 15, fontWeight: '700', marginBottom: 14 },
  checkRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 14, gap: 12 },
  checkbox: {
    width: 22, height: 22, borderRadius: 6, borderWidth: 2,
    justifyContent: 'center', alignItems: 'center', marginTop: 1, flexShrink: 0,
  },
  checkText: { flex: 1, fontSize: 14, lineHeight: 20, fontWeight: '500' },
  label: { fontSize: 13, fontWeight: '600', marginBottom: 8, marginTop: 20 },
  inputBox: {
    flexDirection: 'row', alignItems: 'center',
    borderWidth: 1, borderRadius: 14, paddingHorizontal: 14, height: 56,
    marginBottom: 8,
  },
  input: { flex: 1, fontSize: 15, fontWeight: '500' },
  deactivateBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    backgroundColor: '#EF4444', height: 56, borderRadius: 16, marginTop: 28,
  },
  deactivateBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  cancelBtn: {
    borderWidth: 1, height: 50, borderRadius: 14,
    alignItems: 'center', justifyContent: 'center', marginTop: 12,
  },
  cancelText: { fontSize: 14, fontWeight: '700' },
});
