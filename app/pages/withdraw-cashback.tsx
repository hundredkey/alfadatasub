import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import apiClient from '../../api/client';
import TransactionModal from '../../components/TransactionModal';
import { useAlertStore } from '../../store/useAlertStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';

export default function WithdrawCashbackScreen() {
  const router = useRouter();
  const { primary, secondary, getColors, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const { user, setUser } = useAuthStore();
  const { showAlert } = useAlertStore();
  const colors = getColors();

  const [amount, setAmount] = useState('');
  const [showPinModal, setShowPinModal] = useState(false);
  const [isLoading, setIsLoading] = useState(false);

  const cashback = Number(user?.cashback || 0);
  const wallet = Number(user?.wallet || 0);

  const handleWithdrawRequest = () => {
    if (!amount || Number(amount) < 5) {
      showAlert({ title: 'Invalid Amount', message: 'The minimum withdrawal amount is ₦5.', type: 'warning' });
      return;
    }
    if (Number(amount) > cashback) {
      showAlert({ title: 'Insufficient', message: 'Amount exceeds your cashback balance.', type: 'warning' });
      return;
    }
    setShowPinModal(true);
  };

  const handleWithdraw = async (pinValue: string) => {
    setIsLoading(true);
    try {
      const res = await apiClient.post('/pages/withdraw-cashback', { amount, pin: pinValue });
      const data = res.data;

      setShowPinModal(false);

      // Update user balances in store
      if (user && (data.cashback !== undefined || data.wallet !== undefined)) {
        setUser({
          ...user,
          cashback: String(data.cashback ?? user.cashback),
          wallet: String(data.wallet ?? user.wallet),
        });
      }

      setAmount('');
      const msg = data?.message || 'Cashback transferred to your wallet successfully!';
      showAlert({
        title: 'Transfer Successful! 💸',
        message: `${msg}\n\nNew wallet: ₦${Number(data.wallet || 0).toLocaleString()}`,
        type: 'success',
        buttons: [{ text: 'Done', style: 'default', onPress: () => router.back() }],
      });
    } catch (err: any) {
      setShowPinModal(false);
      const msg = err?.response?.data?.message || 'Transfer failed. Please check your PIN and try again.';
      showAlert({ title: 'Failed', message: msg, type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const styles = StyleSheet.create({
    container: { flex: 1 },
    hero: { paddingTop: 20, paddingBottom: 30, paddingHorizontal: 20, position: 'relative', overflow: 'hidden' },
    headerActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 15, marginBottom: 15, zIndex: 10 },
    actionBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
    decoCircle1: { position: 'absolute', width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.1)', top: -30, right: -40 },
    decoCircle2: { position: 'absolute', width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.08)', bottom: -20, left: 10 },
    heroContent: { flexDirection: 'row', alignItems: 'center', gap: 16, zIndex: 1, marginBottom: 24 },
    heroIconWrap: { width: 56, height: 56, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
    heroTitle: { color: '#FFF', fontSize: 24, fontWeight: '900', fontFamily: fonts.extraBold },
    heroSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '600', fontFamily: fonts.medium },

    balanceGrid: { flexDirection: 'row', gap: 12, zIndex: 1 },
    glassCard: { flex: 1, borderRadius: 20, padding: 14 },
    glassLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 10, fontWeight: '800', textTransform: 'uppercase', marginBottom: 4, fontFamily: fonts.extraBold },
    glassAmount: { color: '#FFF', fontSize: 18, fontWeight: '900', fontFamily: fonts.extraBold },

    content: { padding: 20, paddingBottom: 50 },
    fieldLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 10, paddingLeft: 4, fontFamily: fonts.bold },

    inputBlock: {
      flexDirection: 'row', alignItems: 'center',
      borderWidth: 1.5, borderRadius: 18, height: 62, overflow: 'hidden',
    },
    prefixIcon: { width: 50, height: '100%', justifyContent: 'center', alignItems: 'center' },
    prefixText: { color: '#FFF', fontSize: 20, fontWeight: '900', fontFamily: fonts.extraBold },
    mainInput: { flex: 1, fontSize: 18, fontWeight: '800', paddingHorizontal: 16, fontFamily: fonts.extraBold },
    maxBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10, marginRight: 10 },
    maxText: { fontSize: 11, fontWeight: '900', fontFamily: fonts.extraBold },

    quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 12 },
    quickPill: { flex: 1, minWidth: '45%', paddingVertical: 12, borderRadius: 14, borderWidth: 1.5, alignItems: 'center' },
    quickPillText: { fontSize: 13, fontWeight: '800', fontFamily: fonts.bold },

    noteBox: {
      flexDirection: 'row', alignItems: 'center', gap: 12,
      padding: 16, borderRadius: 18, marginTop: 24,
    },
    noteText: { flex: 1, fontSize: 12, lineHeight: 18, fontWeight: '600', fontFamily: fonts.regular },

    mainSubmit: { marginTop: 32 },
    submitGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 62, borderRadius: 20, paddingHorizontal: 20 },
    submitLabel: { color: '#FFF', fontSize: 17, fontWeight: '900', fontFamily: fonts.extraBold },
    submitIconBox: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center' },
  });

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Hero */}
      <LinearGradient colors={[primary, secondary]} style={styles.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <View style={styles.decoCircle1} />
        <View style={styles.decoCircle2} />

        {/* Header Actions */}
        <View style={styles.headerActions}>
          <TouchableOpacity onPress={() => router.back()} style={styles.actionBtn}>
            <Ionicons name="arrow-back" size={24} color="#FFF" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => router.push('/(tabs)/transactions')} style={styles.actionBtn}>
            <Ionicons name="reader-outline" size={24} color="#FFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.heroContent}>
          <View style={styles.heroIconWrap}>
            <Ionicons name="gift" size={32} color="#FFF" />
          </View>
          <View>
            <Text style={styles.heroTitle}>Withdraw Cashback</Text>
            <Text style={styles.heroSubtitle}>Convert rewards to wallet balance</Text>
          </View>
        </View>

        {/* Balance Cards */}
        <View style={styles.balanceGrid}>
          <View style={[styles.glassCard, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
            <Text style={styles.glassLabel}>Available Cashback</Text>
            <Text style={styles.glassAmount}>₦{cashback.toLocaleString()}</Text>
          </View>
          <View style={[styles.glassCard, { backgroundColor: 'rgba(255,255,255,0.15)' }]}>
            <Text style={styles.glassLabel}>Current Wallet</Text>
            <Text style={styles.glassAmount}>₦{wallet.toLocaleString()}</Text>
          </View>
        </View>
      </LinearGradient>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {/* Amount Input */}
        <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Withdrawal Amount</Text>
        <View style={[styles.inputBlock, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <View style={[styles.prefixIcon, { backgroundColor: primary }]}>
            <Text style={styles.prefixText}>₦</Text>
          </View>
          <TextInput
            style={[styles.mainInput, { color: colors.textPrimary }]}
            placeholder="0.00"
            placeholderTextColor={colors.textSecondary}
            value={amount}
            onChangeText={setAmount}
            keyboardType="decimal-pad"
          />
          <TouchableOpacity onPress={() => setAmount(String(cashback))} style={[styles.maxBtn, { backgroundColor: primary + '15' }]}>
            <Text style={[styles.maxText, { color: primary }]}>MAX</Text>
          </TouchableOpacity>
        </View>

        {/* Quick amounts */}
        <View style={styles.quickGrid}>
          {[500, 1000, 2000, 5000].map(q => (
            <TouchableOpacity
              key={q}
              style={[styles.quickPill, { backgroundColor: amount === String(q) ? primary : colors.surface, borderColor: amount === String(q) ? primary : colors.border }]}
              onPress={() => setAmount(String(q))}
            >
              <Text style={[styles.quickPillText, { color: amount === String(q) ? '#FFF' : colors.textPrimary }]}>+₦{q.toLocaleString()}</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Info note */}
        <View style={[styles.noteBox, { backgroundColor: colors.surface }]}>
          <Ionicons name="information-circle-outline" size={18} color={primary} />
          <Text style={[styles.noteText, { color: colors.textSecondary }]}>
            Your cashback balance will be transferred directly to your wallet balance. This action cannot be reversed.
          </Text>
        </View>

        {/* Submit */}
        <TouchableOpacity style={styles.mainSubmit} onPress={handleWithdrawRequest} disabled={isLoading}>
          <LinearGradient colors={[primary, secondary]} style={styles.submitGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
            {isLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Text style={styles.submitLabel}>Withdraw to Wallet</Text>
                <View style={styles.submitIconBox}>
                  <Ionicons name="arrow-forward" size={20} color={primary} />
                </View>
              </>
            )}
          </LinearGradient>
        </TouchableOpacity>
      </ScrollView>

      <TransactionModal
        visible={showPinModal}
        onClose={() => setShowPinModal(false)}
        onConfirm={handleWithdraw}
        isLoading={isLoading}
        amount={amount}
        title="Confirm Withdrawal"
        subtitle="Withdraw cashback balance to your main wallet"
        details={[
          { label: 'Service', value: 'Cashback Withdrawal' },
          { label: 'Destination', value: 'Main Wallet' },
          { label: 'Available Cashback', value: `₦${cashback.toLocaleString()}` },
        ]}
      />
    </View>
  );
}
