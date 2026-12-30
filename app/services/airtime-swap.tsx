import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiClient from '../../api/client';
import TransactionModal from '../../components/TransactionModal';
import { Config } from '../../constants/Config';
import { useAlertStore } from '../../store/useAlertStore';
import { useThemeStore } from '../../store/useThemeStore';
import { runWithoutAppLock } from '../../utils/appLockGuard';

type Network = { id: string; name: string; price?: string; color?: string };
type SwapMethod = {
  id: string;
  network: string;
  price: string;
  note?: string;
  receiver?: string;
  admin_phone?: string;
  guide?: string;
};

const toWhatsAppPhone = (raw?: string): string => {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0')) {
    return `234${digits.slice(1)}`;
  }
  if (digits.length === 10) {
    return `234${digits}`;
  }
  return digits;
};

export default function AirtimeSwapScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { primary, getColors } = useThemeStore();
  const { showAlert } = useAlertStore();
  const colors = getColors();

  const [mode, setMode] = useState<'auto' | 'manual'>('manual');
  const [network, setNetwork] = useState('');
  const [senderNumber, setSenderNumber] = useState('');
  const [transferPin, setTransferPin] = useState('');
  const [amount, setAmount] = useState('');
  const [otp, setOtp] = useState('');
  const [pin, setPin] = useState('');
  const [identifier, setIdentifier] = useState('');
  const [step, setStep] = useState<'form' | 'otp' | 'pin'>('form');

  // Manual bank details for WhatsApp submission
  const [bankName, setBankName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');
  const [accountName, setAccountName] = useState('');
  const [showManualModal, setShowManualModal] = useState(false);

  const [swapMethod, setSwapMethod] = useState<SwapMethod | null>(null);
  const [a2cMethod, setA2cMethod] = useState<string>('');
  const [networks, setNetworks] = useState<Network[]>([]);
  const [fallbackSupportPhone, setFallbackSupportPhone] = useState<string>('');

  const [isFetchingNets, setIsFetchingNets] = useState(true);
  const [isFetchingMethod, setIsFetchingMethod] = useState(false);
  const [isLoadingOtp, setIsLoadingOtp] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showNetworkModal, setShowNetworkModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);

  const getNetworkLogo = (net: string) => {
    const lower = (net || '').toLowerCase();
    if (lower.includes('mtn')) return require('../../assets/images/networks/mtn.png');
    if (lower.includes('glo')) return require('../../assets/images/networks/glo.png');
    if (lower.includes('airtel')) return require('../../assets/images/networks/airtel.png');
    if (lower.includes('9mobile')) return require('../../assets/images/networks/9mobile.png');
    return null;
  };

  useEffect(() => {
    fetchNetworks();
    fetchA2CMethod();
    fetchSupportFallback();
  }, []);

  useEffect(() => {
    if (network) fetchSwapInfo();
  }, [network]);

  const fetchSupportFallback = async () => {
    try {
      const res = await apiClient.get('/support');
      const d = res.data?.data && typeof res.data.data === 'object' ? res.data.data : (res.data || {});
      const candidate = d.wa_phone || d.support_phone || d.phone || '';
      if (candidate) {
        setFallbackSupportPhone(String(candidate));
      } else if (Array.isArray(d.socialMedia)) {
        const wa = d.socialMedia.find((s: any) => String(s?.name || '').toLowerCase().includes('whatsapp') && s?.link);
        if (wa?.link) setFallbackSupportPhone(String(wa.link));
      }
    } catch {
      // Ignore fallback fetch errors
    }
  };

  const fetchNetworks = async () => {
    setIsFetchingNets(true);
    try {
      const res = await apiClient.get('/get-swap-networks');
      const data = Array.isArray(res.data?.data)
        ? res.data.data
        : Array.isArray(res.data)
          ? res.data
          : [];
      const enabledNets = data
        .filter((n: any) => !n?.status || String(n.status).trim().toLowerCase() === 'on')
        .map((n: any) => ({
          id: String(n.network || n.id || ''),
          name: String(n.network || n.name || ''),
          price: n.price ? String(n.price) : undefined,
        }))
        .filter((n: Network) => Boolean(n.id));
      setNetworks(enabledNets);
      if (enabledNets.length > 0) {
        setNetwork(enabledNets[0].id);
      } else {
        setNetwork('');
      }
    } catch {
      setNetworks([]);
      setNetwork('');
    } finally {
      setIsFetchingNets(false);
    }
  };

  const fetchA2CMethod = async () => {
    try {
      const res = await apiClient.get('/a2c-method');
      const raw =
        typeof res.data === 'string'
          ? res.data
          : res.data?.method ??
            res.data?.swap_method ??
            res.data?.data?.method ??
            res.data?.data?.swap_method ??
            res.data?.data ??
            '';
      const normalized = String(raw || '').trim().toLowerCase();

      if (normalized === 'auto') {
        setA2cMethod('auto');
        setMode('auto');
      } else if (normalized === 'manual') {
        setA2cMethod('manual');
        setMode('manual');
      } else if (normalized === 'both') {
        setA2cMethod('both');
      } else {
        setA2cMethod('manual');
        setMode('manual');
      }
    } catch {
      setA2cMethod('manual');
      setMode('manual');
    }
  };

  const fetchSwapInfo = async () => {
    setIsFetchingMethod(true);
    try {
      const res = await apiClient.get(`/swap-details?network=${network}`);
      const d = res.data?.data && typeof res.data.data === 'object' ? res.data.data : (res.data || {});
      setSwapMethod({
        id: String(d.id || ''),
        network: String(d.network || network),
        price: String(d.price || '85'),
        note: d.note || d.guide || '',
        receiver: String(d.receiver || d.phone || d.number || ''),
        admin_phone: String(d.admin_phone || ''),
        guide: d.guide || d.note || '',
      });
    } catch {
      setSwapMethod({ id: '', network, price: '85', note: '' });
    } finally {
      setIsFetchingMethod(false);
    }
  };

  const handleRequestOtp = async () => {
    if (!senderNumber || senderNumber.length < 10) {
      return showAlert({ title: 'Error', message: 'Enter a valid sender number.', type: 'warning' });
    }
    setIsLoadingOtp(true);
    try {
      const res = await apiClient.post('/airtime2cash/otp', { network, senderNumber });
      setIdentifier(res.data?.identifier || '');
      setStep('otp');
    } catch (err: any) {
      showAlert({ title: 'Error', message: err.response?.data?.message || 'Could not send OTP.', type: 'error' });
    } finally {
      setIsLoadingOtp(false);
    }
  };

  const handleVerifyOtp = async () => {
    if (!otp) return showAlert({ title: 'Error', message: 'Enter your OTP.', type: 'warning' });
    setIsVerifyingOtp(true);
    try {
      await apiClient.post('/airtime2cash/verify', { network, senderNumber, otp });
      setStep('pin');
    } catch (err: any) {
      showAlert({ title: 'OTP Failed', message: err.response?.data?.message || 'Invalid OTP.', type: 'error' });
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  const handleSwap = async (pinValue?: string, onResult?: (success: boolean, message?: string) => void) => {
    if (!pinValue) return;
    if (!amount) return showAlert({ title: 'Error', message: 'Enter an amount.', type: 'warning' });

    setIsLoading(true);
    try {
      const payload = {
        network,
        amount,
        quantity: '1',
        swapMethod: mode,
        senderNumber,
        transferPin,
        otp,
        pin: pinValue,
      };
      const response = await apiClient.post('/swap-airtime', payload);

      if (!response.data?.['request-id'] || response.data?.['request-id'] === 'Not generated') {
        setIsLoading(false);
        setPin('');
        const msg = response.data?.message || 'Transaction could not be processed.';
        onResult?.(false, msg);
        showAlert({ title: 'Transaction Failed', message: msg, type: 'error' });
        return;
      }

      onResult?.(true, response.data?.message);

      setIsLoading(false);
      setShowPinModal(false);
      router.push({
        pathname: '/pages/transaction-status',
        params: {
          ...response.data,
          status: response.data?.status || 'success',
          message: response.data?.message || 'Airtime2Cash initiated.',
          amount: response.data?.amount || amount,
          service: response.data?.service || 'Airtime2Cash',
        },
      } as any);
      // Reset form after successful transaction
      setSenderNumber('');
      setTransferPin('');
      setAmount('');
      setOtp('');
      setPin('');
      setIdentifier('');
      setStep('form');
    } catch (err: any) {
      setIsLoading(false);
      setPin('');
      const errorData = err.response?.data || {};
      const msg = errorData.message || 'A network error occurred.';
      onResult?.(false, msg);
      showAlert({ title: 'Failed', message: msg, type: 'error' });
    }
  };

  const handleManualContinue = () => {
    const cleanPhone = senderNumber.replace(/\s+/g, '');
    const numericAmount = parseFloat(amount);
    if (!cleanPhone || cleanPhone.length < 10) {
      showAlert({ title: 'Phone Required', message: 'Please enter a valid sender phone number.', type: 'warning' });
      return;
    }
    if (!numericAmount || numericAmount <= 0) {
      showAlert({ title: 'Amount Required', message: 'Please enter a valid airtime amount.', type: 'warning' });
      return;
    }
    if (!bankName.trim()) {
      showAlert({ title: 'Bank Name Required', message: 'Please enter your bank name.', type: 'warning' });
      return;
    }
    if (!accountNumber.trim() || accountNumber.trim().length < 10) {
      showAlert({ title: 'Account Number Required', message: 'Please enter a valid 10-digit account number.', type: 'warning' });
      return;
    }
    if (!accountName.trim()) {
      showAlert({ title: 'Account Name Required', message: 'Please enter your account name.', type: 'warning' });
      return;
    }
    setShowManualModal(true);
  };

  const handleManualWhatsAppSend = async () => {
    const waPhone = toWhatsAppPhone(
      swapMethod?.admin_phone || fallbackSupportPhone || Config.SUPPORT_PHONE
    );
    if (!waPhone) {
      showAlert({
        title: 'Unavailable',
        message: 'Admin WhatsApp number is not configured for this network yet.',
        type: 'error',
      });
      return;
    }

    const numericAmount = parseFloat(amount) || 0;
    const formattedReceive = Number(cashValue).toLocaleString();
    const message = [
      `*Airtime to Cash Request*`,
      ``,
      `*Network:* ${network}`,
      `*Sender Number:* ${senderNumber.trim()}`,
      `*Airtime Amount:* ₦${numericAmount.toLocaleString()}`,
      `*Expected Amount:* ₦${formattedReceive}`,
      ``,
      `*User Account Details:*`,
      `*Bank:* ${bankName.trim()}`,
      `*Acc Number:* ${accountNumber.trim()}`,
      `*Acc Name:* ${accountName.trim()}`,
      ``,
      `I have processed the payment. Please verify and credit my account.`,
    ].join('\n');

    const waUrl = `https://wa.me/${waPhone}?text=${encodeURIComponent(message)}`;
    setShowManualModal(false);

    try {
      await runWithoutAppLock(() => Linking.openURL(waUrl));
      // Reset manual form after redirecting to WhatsApp
      setSenderNumber('');
      setAmount('');
      setBankName('');
      setAccountNumber('');
      setAccountName('');
    } catch {
      showAlert({
        title: 'Error',
        message: 'Could not open WhatsApp. Please make sure WhatsApp is installed.',
        type: 'error',
      });
    }
  };

  const activeNetObj = networks.find((n) => n.id === network);
  const ratePercent = swapMethod
    ? parseFloat(swapMethod.price) || 85
    : activeNetObj?.price
      ? parseFloat(activeNetObj.price) || 85
      : 85;
  const swapRate = ratePercent / 100;
  const numericAmount = parseFloat(amount) || 0;
  const cashValue = numericAmount > 0 ? Math.round(numericAmount * swapRate).toString() : '0';

  const canContinueManual =
    Boolean(network) &&
    senderNumber.replace(/\s+/g, '').length >= 10 &&
    numericAmount > 0 &&
    bankName.trim().length > 0 &&
    accountNumber.trim().length >= 10 &&
    accountName.trim().length > 0;

  if (!isFetchingNets && networks.length === 0) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LinearGradient colors={[primary, '#4F46E5']} style={styles.heroFull} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          <View style={styles.decoCircle1} />
          <View style={styles.decoCircle2} />
          <View style={styles.heroContent}>
            <View style={styles.heroIconBox}>
              <Ionicons name="swap-vertical" size={28} color="#FFF" />
            </View>
            <View>
              <Text style={styles.heroTitle}>Airtime to Cash</Text>
              <Text style={styles.heroSubtitle}>Instantly convert your airtime to wallet balance</Text>
            </View>
          </View>
        </LinearGradient>

        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 }}>
          <View style={{ width: 76, height: 76, borderRadius: 38, backgroundColor: `${primary}15`, justifyContent: 'center', alignItems: 'center', marginBottom: 18 }}>
            <Ionicons name="ban-outline" size={38} color={primary} />
          </View>
          <Text style={{ fontSize: 18, fontWeight: '800', color: colors.textPrimary, textAlign: 'center', marginBottom: 8 }}>
            Airtime-to-Cash Unavailable
          </Text>
          <Text style={{ fontSize: 14, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, marginBottom: 24 }}>
            Airtime-to-Cash is currently unavailable. Please check back later.
          </Text>
          <TouchableOpacity
            onPress={() => router.back()}
            style={{ backgroundColor: primary, paddingHorizontal: 28, paddingVertical: 14, borderRadius: 14 }}
          >
            <Text style={{ color: '#FFF', fontSize: 15, fontWeight: '800' }}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
        {/* Full-width Hero Header */}
        <LinearGradient colors={[primary, '#4F46E5']} style={styles.heroFull} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          <View style={styles.decoCircle1} />
          <View style={styles.decoCircle2} />

          <View style={styles.heroContent}>
            <View style={styles.heroIconBox}>
              <Ionicons name="swap-vertical" size={28} color="#FFF" />
            </View>
            <View>
              <Text style={styles.heroTitle}>Airtime to Cash</Text>
              <Text style={styles.heroSubtitle}>Instantly convert your airtime to wallet balance</Text>
            </View>
          </View>

          {/* Network Selector Integrated */}
          <View style={styles.heroSelector}>
            <TouchableOpacity
              activeOpacity={0.8}
              onPress={() => setShowNetworkModal(true)}
              style={styles.glassSelector}
            >
              <View style={styles.glassNetIcon}>
                {getNetworkLogo(network) ? (
                  <Image source={getNetworkLogo(network)} style={{ width: '100%', height: '100%', borderRadius: 8 }} resizeMode="contain" />
                ) : (
                  <Ionicons name="wifi" size={20} color="#FFF" />
                )}
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.glassNetName}>{network || 'Select Network'}</Text>
                <Text style={styles.glassNetRate}>
                  {isFetchingMethod ? 'Updating...' : `Conversion rate: ${ratePercent.toFixed(2)}%`}
                </Text>
              </View>
              <Ionicons name="chevron-down" size={18} color="rgba(255,255,255,0.7)" />
            </TouchableOpacity>
          </View>
        </LinearGradient>

        <View style={styles.formContainer}>
          {/* Mode Selection (Only shown when backend explicitly returns 'both') */}
          {a2cMethod === 'both' && (
            <View style={[styles.modeTabs, { backgroundColor: colors.surface }]}>
              <TouchableOpacity
                style={[styles.modeTab, mode === 'auto' && { backgroundColor: primary }]}
                onPress={() => { setMode('auto'); setStep('form'); }}
              >
                <Ionicons name="flash" size={16} color={mode === 'auto' ? '#FFF' : colors.textSecondary} />
                <Text style={[styles.modeTabText, { color: mode === 'auto' ? '#FFF' : colors.textSecondary }]}>Auto</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.modeTab, mode === 'manual' && { backgroundColor: primary }]}
                onPress={() => { setMode('manual'); setStep('form'); }}
              >
                <Ionicons name="hand-right" size={16} color={mode === 'manual' ? '#FFF' : colors.textSecondary} />
                <Text style={[styles.modeTabText, { color: mode === 'manual' ? '#FFF' : colors.textSecondary }]}>Manual</Text>
              </TouchableOpacity>
            </View>
          )}

          {mode === 'auto' ? (
            <>
              {/* Auto Form */}
              <View style={[styles.mainForm, { backgroundColor: colors.surface }]}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Swap Amount (₦)</Text>
                <View style={[styles.amountInputBlock, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                  <View style={[styles.amountPrefixIcon, { backgroundColor: primary }]}>
                    <Text style={styles.amountPrefixText}>₦</Text>
                  </View>
                  <TextInput
                    style={[styles.bigValueInput, { color: colors.textPrimary }]}
                    placeholder="0.00"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="numeric"
                    value={amount}
                    onChangeText={setAmount}
                  />
                </View>

                {numericAmount > 0 && (
                  <View style={[styles.cashoutBanner, { backgroundColor: primary + '10' }]}>
                    <Ionicons name="cash-outline" size={18} color={primary} />
                    <Text style={[styles.cashoutText, { color: primary }]}>
                      You receive: ₦{Number(cashValue).toLocaleString()}
                    </Text>
                  </View>
                )}

                <View style={[styles.divider, { backgroundColor: colors.border }]} />

                <View style={styles.autoSubSection}>
                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Sender Phone Number</Text>
                  <View style={[styles.modernInputBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                    <Ionicons name="phone-portrait-outline" size={20} color={colors.textSecondary} style={{ marginRight: 12 }} />
                    <TextInput
                      style={[styles.inputField, { color: colors.textPrimary }]}
                      placeholder="e.g. 090..."
                      placeholderTextColor={colors.textSecondary}
                      keyboardType="phone-pad"
                      value={senderNumber}
                      onChangeText={setSenderNumber}
                      maxLength={13}
                      editable={step === 'form'}
                    />
                  </View>

                  <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>SIM Transfer PIN</Text>
                  <View style={[styles.modernInputBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                    <Ionicons name="lock-closed-outline" size={20} color={colors.textSecondary} style={{ marginRight: 12 }} />
                    <TextInput
                      style={[styles.inputField, { color: colors.textPrimary }]}
                      placeholder="e.g. 0000"
                      placeholderTextColor={colors.textSecondary}
                      keyboardType="numeric"
                      secureTextEntry
                      value={transferPin}
                      onChangeText={setTransferPin}
                      maxLength={4}
                      editable={step === 'form'}
                    />
                  </View>

                  {step === 'form' && (
                    <TouchableOpacity
                      style={[styles.primaryActionBtn, { backgroundColor: (senderNumber.length >= 10 && transferPin.length >= 4) ? primary : colors.border }]}
                      onPress={handleRequestOtp}
                      disabled={senderNumber.length < 10 || transferPin.length < 4 || isLoadingOtp}
                    >
                      {isLoadingOtp ? (
                        <ActivityIndicator color="#FFF" />
                      ) : (
                        <>
                          <Text style={styles.primaryActionText}>Send OTP</Text>
                          <Ionicons name="chevron-forward" size={18} color="#FFF" />
                        </>
                      )}
                    </TouchableOpacity>
                  )}

                  {step === 'otp' && (
                    <View style={{ marginTop: 24 }}>
                      <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>OTP Code</Text>
                      <View style={[styles.modernInputBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                        <Ionicons name="key-outline" size={20} color={colors.textSecondary} style={{ marginRight: 12 }} />
                        <TextInput
                          style={[styles.inputField, { color: colors.textPrimary }]}
                          placeholder="Verify your OTP"
                          placeholderTextColor={colors.textSecondary}
                          keyboardType="numeric"
                          value={otp}
                          onChangeText={setOtp}
                          maxLength={6}
                        />
                      </View>
                      <TouchableOpacity
                        style={[styles.primaryActionBtn, { backgroundColor: otp ? primary : colors.border }]}
                        onPress={handleVerifyOtp}
                        disabled={!otp || isVerifyingOtp}
                      >
                        {isVerifyingOtp ? <ActivityIndicator color="#FFF" /> : <Text style={styles.primaryActionText}>Verify & Proceed</Text>}
                      </TouchableOpacity>
                    </View>
                  )}

                  {step === 'pin' && (
                    <View style={styles.successBadge}>
                      <Ionicons name="checkmark-done-circle" size={24} color="#10B981" />
                      <Text style={styles.successBadgeText}>OTP Verified Successfully</Text>
                    </View>
                  )}
                </View>
              </View>

              <TouchableOpacity
                onPress={() => setShowPinModal(true)}
                disabled={!amount || step !== 'pin'}
                style={styles.mainSubmitBtn}
              >
                <LinearGradient
                  colors={(!amount || step !== 'pin') ? [colors.border, colors.border] : [primary, '#4F46E5']}
                  style={styles.submitGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Text style={styles.submitText}>Instant Swap (₦{amount || 0})</Text>
                  <View style={styles.submitIconBox}>
                    <Ionicons name="swap-horizontal" size={20} color={(!amount || step !== 'pin') ? colors.textSecondary : primary} />
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            </>
          ) : (
            <>
              {/* Manual Form (WhatsApp Flow) */}
              <View style={[styles.mainForm, { backgroundColor: colors.surface }]}>
                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Phone Number</Text>
                <View style={[styles.modernInputBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                  <Ionicons name="phone-portrait-outline" size={20} color={colors.textSecondary} style={{ marginRight: 12 }} />
                  <TextInput
                    style={[styles.inputField, { color: colors.textPrimary }]}
                    placeholder="e.g. 08145227680"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="phone-pad"
                    value={senderNumber}
                    onChangeText={setSenderNumber}
                    maxLength={14}
                  />
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Airtime Amount</Text>
                <View style={[styles.amountInputBlock, { backgroundColor: colors.inputBg, borderColor: colors.border, marginBottom: 16 }]}>
                  <View style={[styles.amountPrefixIcon, { backgroundColor: primary }]}>
                    <Text style={styles.amountPrefixText}>₦</Text>
                  </View>
                  <TextInput
                    style={[styles.bigValueInput, { color: colors.textPrimary }]}
                    placeholder="500"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="numeric"
                    value={amount}
                    onChangeText={setAmount}
                  />
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Bank Name</Text>
                <View style={[styles.modernInputBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                  <Ionicons name="business-outline" size={20} color={colors.textSecondary} style={{ marginRight: 12 }} />
                  <TextInput
                    style={[styles.inputField, { color: colors.textPrimary }]}
                    placeholder="e.g. Opay"
                    placeholderTextColor={colors.textSecondary}
                    value={bankName}
                    onChangeText={setBankName}
                  />
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Account Number</Text>
                <View style={[styles.modernInputBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                  <Ionicons name="card-outline" size={20} color={colors.textSecondary} style={{ marginRight: 12 }} />
                  <TextInput
                    style={[styles.inputField, { color: colors.textPrimary }]}
                    placeholder="e.g. 8145227680"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="numeric"
                    maxLength={10}
                    value={accountNumber}
                    onChangeText={setAccountNumber}
                  />
                </View>

                <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Account Name</Text>
                <View style={[styles.modernInputBox, { backgroundColor: colors.inputBg, borderColor: colors.border, marginBottom: 16 }]}>
                  <Ionicons name="person-outline" size={20} color={colors.textSecondary} style={{ marginRight: 12 }} />
                  <TextInput
                    style={[styles.inputField, { color: colors.textPrimary }]}
                    placeholder="e.g. Muazzam"
                    placeholderTextColor={colors.textSecondary}
                    value={accountName}
                    onChangeText={setAccountName}
                  />
                </View>

                {/* Conversion Summary Card */}
                {numericAmount > 0 && (
                  <View style={[styles.conversionCard, { backgroundColor: '#10B98114', borderColor: '#10B98130' }]}>
                    <View style={styles.conversionRow}>
                      <View>
                        <Text style={[styles.conversionLabel, { color: colors.textSecondary }]}>Airtime Amount</Text>
                        <Text style={[styles.conversionVal, { color: colors.textPrimary }]}>
                          ₦{numericAmount.toLocaleString()}
                        </Text>
                      </View>
                      <Ionicons name="arrow-forward" size={22} color="#10B981" />
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[styles.conversionLabel, { color: colors.textSecondary }]}>You&apos;ll Receive</Text>
                        <Text style={[styles.conversionVal, { color: '#10B981' }]}>
                          ₦{Number(cashValue).toLocaleString()}
                        </Text>
                      </View>
                    </View>
                    <View style={styles.conversionRateRow}>
                      <Ionicons name="information-circle-outline" size={15} color={colors.textSecondary} />
                      <Text style={[styles.conversionRateText, { color: colors.textSecondary }]}>
                        Conversion rate: {ratePercent.toFixed(2)}%
                      </Text>
                    </View>
                  </View>
                )}

                {/* How It Works */}
                <View style={[styles.howCard, { backgroundColor: colors.inputBg }]}>
                  <Text style={[styles.howTitle, { color: colors.textPrimary }]}>How it works</Text>
                  {[
                    'Transfer airtime to the number we provide',
                    'We verify the transfer within 5 minutes',
                    'Cash is credited to your wallet instantly',
                  ].map((item, idx) => (
                    <View key={idx} style={styles.howRow}>
                      <View style={[styles.howBadge, { backgroundColor: primary }]}>
                        <Text style={styles.howBadgeText}>{idx + 1}</Text>
                      </View>
                      <Text style={[styles.howText, { color: colors.textSecondary }]}>{item}</Text>
                    </View>
                  ))}
                </View>
              </View>

              {/* Continue Button */}
              <TouchableOpacity
                onPress={handleManualContinue}
                disabled={!canContinueManual}
                style={styles.mainSubmitBtn}
              >
                <LinearGradient
                  colors={!canContinueManual ? [colors.border, colors.border] : [primary, '#4F46E5']}
                  style={styles.submitGradient}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                >
                  <Text style={styles.submitText}>Continue</Text>
                  <View style={styles.submitIconBox}>
                    <Ionicons
                      name="arrow-forward"
                      size={20}
                      color={!canContinueManual ? colors.textSecondary : primary}
                    />
                  </View>
                </LinearGradient>
              </TouchableOpacity>
            </>
          )}
        </View>
      </ScrollView>

      {/* Auto Mode Transaction PIN Modal */}
      <TransactionModal
        visible={showPinModal}
        onClose={() => setShowPinModal(false)}
        onConfirm={handleSwap}
        isLoading={isLoading}
        amount={numericAmount}
        title="Confirm Airtime2Cash"
        subtitle={`Swapping ₦${amount} ${network} airtime. You'll receive approximately ₦${Number(cashValue).toLocaleString()}.`}
      />

      {/* Manual Transfer Instructions Bottom Sheet Modal */}
      <Modal
        visible={showManualModal}
        transparent
        animationType="slide"
        onRequestClose={() => setShowManualModal(false)}
      >
        <View style={styles.sheetOverlay}>
          <Pressable style={StyleSheet.absoluteFill} onPress={() => setShowManualModal(false)} />
          <View
            style={[
              styles.sheetPanel,
              {
                backgroundColor: colors.surface,
                paddingBottom: Math.max(insets.bottom, 20) + 12,
              },
            ]}
          >
            <View style={[styles.sheetDragBar, { backgroundColor: colors.border }]} />

            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 8 }}>
              <View style={[styles.sheetInfoCircle, { backgroundColor: `${primary}15` }]}>
                <Ionicons name="information-circle" size={34} color={primary} />
              </View>

              <Text style={[styles.sheetHeading, { color: colors.textPrimary }]}>Transfer Instructions</Text>

              {/* Summary Box */}
              <View style={[styles.sheetBox, { backgroundColor: colors.inputBg }]}>
                <View style={styles.sheetRow}>
                  <Text style={[styles.sheetLabel, { color: colors.textSecondary }]}>Network</Text>
                  <Text style={[styles.sheetValue, { color: colors.textPrimary }]}>{network}</Text>
                </View>
                <View style={styles.sheetRow}>
                  <Text style={[styles.sheetLabel, { color: colors.textSecondary }]}>Airtime Amount</Text>
                  <Text style={[styles.sheetValue, { color: colors.textPrimary }]}>
                    ₦{numericAmount.toLocaleString()}
                  </Text>
                </View>
                <View style={styles.sheetRow}>
                  <Text style={[styles.sheetLabel, { color: colors.textSecondary }]}>You&apos;ll Receive</Text>
                  <Text style={[styles.sheetValue, { color: '#10B981' }]}>
                    ₦{Number(cashValue).toLocaleString()}
                  </Text>
                </View>
              </View>

              {/* Step 1 & Step 2 Box */}
              <View style={[styles.sheetBox, { backgroundColor: colors.inputBg }]}>
                <View style={styles.receiverHeaderRow}>
                  <Text style={[styles.stepCaption, { color: colors.textSecondary }]}>
                    Step 1: Transfer Airtime to:
                  </Text>
                  {swapMethod?.receiver ? (
                    <TouchableOpacity
                      onPress={async () => {
                        await Clipboard.setStringAsync(swapMethod.receiver || '');
                        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
                        showAlert({ title: 'Copied!', message: 'Number copied to clipboard', type: 'success' });
                      }}
                      style={[styles.copyBtn, { backgroundColor: `${primary}18` }]}
                    >
                      <Ionicons name="copy-outline" size={14} color={primary} />
                      <Text style={[styles.copyText, { color: primary }]}>Copy</Text>
                    </TouchableOpacity>
                  ) : null}
                </View>

                <Text style={[styles.receiverBig, { color: colors.textPrimary }]}>
                  {swapMethod?.receiver || 'Contact Admin'}
                </Text>

                <Text style={[styles.stepCaption, { color: colors.textSecondary, marginTop: 14, marginBottom: 8 }]}>
                  Step 2: Transfer Instructions:
                </Text>
                <View style={[styles.instructionInnerBox, { backgroundColor: colors.surface }]}>
                  <Ionicons name="document-text-outline" size={18} color={primary} style={{ marginTop: 2 }} />
                  <Text style={[styles.instructionText, { color: colors.textPrimary }]}>
                    {swapMethod?.guide ||
                      swapMethod?.note ||
                      'Send evidence of transfer of airtime and also your account details to us on WhatsApp.'}
                  </Text>
                </View>
              </View>

              <Text style={[styles.sheetFootnote, { color: colors.textSecondary }]}>
                Please transfer the airtime to the number above. You will be credited immediately after we receive and verify the transfer.
              </Text>

              <View style={styles.sheetActions}>
                <TouchableOpacity
                  style={[styles.sheetCancelBtn, { backgroundColor: colors.inputBg }]}
                  onPress={() => setShowManualModal(false)}
                >
                  <Text style={[styles.sheetCancelTxt, { color: colors.textPrimary }]}>Cancel</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.sheetConfirmBtn, { backgroundColor: primary }]}
                  onPress={handleManualWhatsAppSend}
                >
                  <Text style={styles.sheetConfirmTxt} numberOfLines={2}>
                    I Have Transferred, Send Details
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Network Modal */}
      <Modal visible={showNetworkModal} transparent animationType="fade" onRequestClose={() => setShowNetworkModal(false)}>
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowNetworkModal(false)}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Select Network</Text>
            <ScrollView>
              {networks.map((item) => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.modalItem, { borderBottomColor: colors.border }]}
                  onPress={() => {
                    setNetwork(item.id);
                    setStep('form');
                    setShowNetworkModal(false);
                  }}
                >
                  <View style={[styles.modalIcon, { backgroundColor: primary + '15', overflow: 'hidden' }]}>
                    {getNetworkLogo(item.id) ? (
                      <Image source={getNetworkLogo(item.id)} style={{ width: 24, height: 24 }} />
                    ) : (
                      <Ionicons name="wifi" size={18} color={primary} />
                    )}
                  </View>
                  <Text style={[styles.modalItemText, { color: colors.textPrimary }]}>{item.name}</Text>
                  {network === item.id && <Ionicons name="checkmark-circle" size={20} color={primary} />}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  heroFull: { paddingTop: 20, paddingBottom: 30, paddingHorizontal: 20, position: 'relative', overflow: 'hidden', minHeight: 180 },
  decoCircle1: { position: 'absolute', width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.1)', top: -30, right: -40 },
  decoCircle2: { position: 'absolute', width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.08)', bottom: -20, left: 10 },
  heroContent: { flexDirection: 'row', alignItems: 'center', gap: 16, zIndex: 1, marginBottom: 20 },
  heroIconBox: { width: 50, height: 50, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center' },
  heroTitle: { color: '#FFF', fontSize: 22, fontWeight: '900' },
  heroSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '600' },

  heroSelector: { zIndex: 1 },
  glassSelector: { flexDirection: 'row', alignItems: 'center', borderRadius: 18, padding: 12, backgroundColor: 'rgba(255,255,255,0.15)', borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
  glassNetIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  glassNetName: { color: '#FFF', fontSize: 17, fontWeight: '800' },
  glassNetRate: { color: 'rgba(255,255,255,0.8)', fontSize: 12, fontWeight: '700', marginTop: 1 },

  formContainer: { padding: 20, paddingBottom: 50 },
  modeTabs: { flexDirection: 'row', borderRadius: 16, padding: 6, marginBottom: 16, gap: 8 },
  modeTab: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 12, gap: 6 },
  modeTabText: { fontSize: 14, fontWeight: '800' },

  mainForm: { borderRadius: 24, padding: 20, marginBottom: 20, elevation: 2, shadowColor: '#000', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  fieldLabel: { fontSize: 12, fontWeight: '700', marginBottom: 8, paddingLeft: 4 },
  amountInputBlock: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 16, height: 58, overflow: 'hidden' },
  amountPrefixIcon: { width: 48, height: '100%', justifyContent: 'center', alignItems: 'center' },
  amountPrefixText: { color: '#FFF', fontSize: 20, fontWeight: '900' },
  bigValueInput: { flex: 1, fontSize: 22, fontWeight: '800', paddingHorizontal: 14 },

  cashoutBanner: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, marginTop: 12 },
  cashoutText: { fontSize: 14, fontWeight: '800' },
  divider: { height: 1, marginVertical: 20 },

  autoSubSection: {},
  modernInputBox: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 16, height: 54, paddingHorizontal: 14, marginBottom: 14 },
  inputField: { flex: 1, fontSize: 15, fontWeight: '600' },

  primaryActionBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 52, borderRadius: 14, marginTop: 8, gap: 6 },
  primaryActionText: { color: '#FFF', fontSize: 15, fontWeight: '800' },
  successBadge: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: '#10B98115' },
  successBadgeText: { color: '#10B981', fontSize: 14, fontWeight: '700' },

  conversionCard: { borderRadius: 16, padding: 16, borderWidth: 1, marginBottom: 16 },
  conversionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  conversionLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4 },
  conversionVal: { fontSize: 20, fontWeight: '900' },
  conversionRateRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  conversionRateText: { fontSize: 12, fontWeight: '600' },

  howCard: { borderRadius: 16, padding: 16, gap: 10 },
  howTitle: { fontSize: 14, fontWeight: '800', marginBottom: 2 },
  howRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  howBadge: { width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
  howBadgeText: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  howText: { flex: 1, fontSize: 13, fontWeight: '500', lineHeight: 18 },

  mainSubmitBtn: { marginBottom: 20 },
  submitGradient: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 60, borderRadius: 18, paddingHorizontal: 20 },
  submitText: { color: '#FFF', fontSize: 16, fontWeight: '900' },
  submitIconBox: { width: 36, height: 36, borderRadius: 12, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center' },

  // Transfer Instructions Bottom Sheet
  sheetOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.55)', justifyContent: 'flex-end' },
  sheetPanel: { borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingTop: 12, maxHeight: '88%' },
  sheetDragBar: { width: 42, height: 5, borderRadius: 3, alignSelf: 'center', marginBottom: 14 },
  sheetInfoCircle: { width: 58, height: 58, borderRadius: 29, justifyContent: 'center', alignItems: 'center', alignSelf: 'center', marginBottom: 12 },
  sheetHeading: { fontSize: 20, fontWeight: '900', textAlign: 'center', marginBottom: 16 },
  sheetBox: { borderRadius: 18, padding: 16, marginBottom: 14 },
  sheetRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 6 },
  sheetLabel: { fontSize: 13, fontWeight: '600' },
  sheetValue: { fontSize: 15, fontWeight: '800' },
  receiverHeaderRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  stepCaption: { fontSize: 12, fontWeight: '600' },
  copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 5, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 8 },
  copyText: { fontSize: 12, fontWeight: '800' },
  receiverBig: { fontSize: 22, fontWeight: '900', letterSpacing: 0.6 },
  instructionInnerBox: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 12 },
  instructionText: { flex: 1, fontSize: 13, fontWeight: '600', lineHeight: 19 },
  sheetFootnote: { fontSize: 12, textAlign: 'center', lineHeight: 18, marginBottom: 18, paddingHorizontal: 8 },
  sheetActions: { flexDirection: 'row', gap: 12 },
  sheetCancelBtn: { flex: 0.9, minHeight: 52, borderRadius: 14, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 12 },
  sheetCancelTxt: { fontSize: 15, fontWeight: '700' },
  sheetConfirmBtn: { flex: 1.4, minHeight: 52, borderRadius: 14, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 14, paddingVertical: 8 },
  sheetConfirmTxt: { color: '#FFF', fontSize: 14, fontWeight: '800', textAlign: 'center', lineHeight: 18 },

  // Network Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', padding: 24 },
  modalContent: { borderRadius: 24, padding: 20, maxHeight: '70%' },
  modalTitle: { fontSize: 18, fontWeight: '800', marginBottom: 14 },
  modalItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, gap: 12 },
  modalIcon: { width: 38, height: 38, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  modalItemText: { flex: 1, fontSize: 16, fontWeight: '700' },
});
