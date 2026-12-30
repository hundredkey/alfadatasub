import { Ionicons } from '@expo/vector-icons';
import { runWithoutAppLock } from '../../utils/appLockGuard';
import DateTimePicker, { DateTimePickerAndroid } from '@react-native-community/datetimepicker';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Animated,
  AppState,
  Clipboard,
  Dimensions,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import apiClient from '../../api/client';
import { Config } from '../../constants/Config';
import { useAlertStore } from '../../store/useAlertStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

// ─── Types ────────────────────────────────────────────────────────────────────
type PaymentSettings = { auto: string; manual: string; onetime: string; card: string; coupon: string };
type VirtualAccount = {
  name: string;
  charge: string;
  status: string;
  kyc: string;
  number: string | null;
  amount?: string | number | null;
  require_amount?: boolean;
};
type DynamicGeneratedAccount = {
  accountNumber: string;
  bankName: string;
  amount?: number | null;
  charge?: string;
};
type ManualAccount = { name: string; number: string; charge: string };
type AccountDetails = {
  virtual_accounts: Record<string, VirtualAccount>;
  onetime_accounts: Record<string, VirtualAccount>;
  manual_accounts: Record<string, ManualAccount>;
};

const TABS = [
  { key: 'Virtual', icon: 'business', label: 'Virtual' },
  { key: 'Manual', icon: 'swap-horizontal', label: 'Manual' },
  { key: 'Card', icon: 'card', label: 'Card' },
  { key: 'Coupon', icon: 'pricetag', label: 'Coupon' },
] as const;

type TabKey = 'Virtual' | 'Manual' | 'Card' | 'Coupon';
const PAYMENT_METHODS = ['Bank Transfer', 'POS', 'Cash', 'Online'];

export default function PaymentScreen() {
  const router = useRouter();
  const { getColors, primary, secondary, fonts: storeFonts } = useThemeStore();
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

  const [activeTab, setActiveTab] = useState<TabKey>('Virtual');
  const [settings, setSettings] = useState<PaymentSettings | null>(null);
  const [details, setDetails] = useState<AccountDetails | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [generatingType, setGeneratingType] = useState<string | null>(null);
  const [dynamicAmounts, setDynamicAmounts] = useState<Record<string, string>>({});
  const [forceAmountRequired, setForceAmountRequired] = useState<Record<string, boolean>>({});
  const [generatedDynamic, setGeneratedDynamic] = useState<Record<string, DynamicGeneratedAccount>>({});
  const [refreshingWalletKey, setRefreshingWalletKey] = useState<string | null>(null);
  const [manualAmount, setManualAmount] = useState('');
  const [manualDate, setManualDate] = useState('');
  const [manualPaymentMethod, setManualPaymentMethod] = useState('Bank Transfer');
  const [selectedManualAccount, setSelectedManualAccount] = useState<string | null>(null);
  const [isSubmittingManual, setIsSubmittingManual] = useState(false);
  const [cardAmount, setCardAmount] = useState('');
  const [isSubmittingCard, setIsSubmittingCard] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [isSubmittingCoupon, setIsSubmittingCoupon] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [dateObj, setDateObj] = useState(new Date());
  const [isManualModalVisible, setIsManualModalVisible] = useState(false);

  const slideAnim = useRef(new Animated.Value(0)).current;
  const tabIndex = TABS.findIndex(t => t.key === activeTab);

  useEffect(() => {
    Animated.spring(slideAnim, {
      toValue: tabIndex,
      useNativeDriver: true,
      tension: 80,
      friction: 12,
    }).start();
  }, [tabIndex]);

  const fetchAll = useCallback(async () => {
    try {
      const [sRes, dRes] = await Promise.all([
        apiClient.get('/payment-settings'),
        apiClient.get('/get-account-details'),
      ]);
      setSettings(sRes.data);
      setDetails(dRes.data);
    } catch (e) {
      console.error(e);
    } finally {
      setIsLoading(false);
      setRefreshing(false);
    }
  }, []);

  const refreshWalletBalance = useCallback(async (key?: string, showFeedback = false) => {
    if (key) setRefreshingWalletKey(key);
    try {
      const res = await apiClient.get('/get-user');
      const nextUser = res.data?.user || res.data?.data || res.data;
      if (nextUser && typeof nextUser === 'object' && nextUser.wallet !== undefined) {
        setUser(nextUser);
      }
      if (showFeedback) {
        showAlert({
          title: 'Balance Refreshed',
          message: 'Your wallet balance has been updated.',
          type: 'success',
        });
      }
    } catch {
      if (showFeedback) {
        showAlert({
          title: 'Refresh Failed',
          message: 'Could not refresh balance right now. Please pull down to refresh.',
          type: 'warning',
        });
      }
    } finally {
      if (key) setRefreshingWalletKey(null);
    }
  }, [setUser, showAlert]);

  useEffect(() => { fetchAll(); }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (nextState) => {
      if (nextState === 'active' && Object.keys(generatedDynamic).length > 0) {
        refreshWalletBalance();
      }
    });
    return () => sub.remove();
  }, [generatedDynamic, refreshWalletBalance]);

  const onRefresh = () => { setRefreshing(true); fetchAll(); refreshWalletBalance(); };

  const needsDynamicAmount = (key: string, acct?: VirtualAccount) =>
    Boolean(
      forceAmountRequired[key] ||
      acct?.require_amount === true ||
      String(acct?.amount || '').trim().toLowerCase() === 'required'
    );

  const copyToClipboard = (text: string, label: string) => {
    Clipboard.setString(text);
    showAlert({ title: '✓ Copied', message: `${label} copied to clipboard.`, type: 'success' });
  };

  const generateAccount = async (type: string, isOnetime = false) => {
    const acct = isOnetime ? details?.onetime_accounts?.[type] : details?.virtual_accounts?.[type];
    const requireAmount = isOnetime && needsDynamicAmount(type, acct);
    const rawAmt = (dynamicAmounts[type] || '').replace(/[^0-9.]/g, '');
    const numericAmount = rawAmt ? Number(rawAmt) : 0;

    if (requireAmount && (!numericAmount || numericAmount < 100)) {
      showAlert({
        title: 'Amount Required',
        message: 'Please enter an amount of at least ₦100 to generate this one-time account.',
        type: 'warning',
      });
      return;
    }

    setGeneratingType(type);
    try {
      const payload: Record<string, any> = { accountType: type };
      if (isOnetime && numericAmount > 0) {
        payload.amount = numericAmount;
      }

      const res = await apiClient.post('/generate-account', payload);
      const data = res.data || {};

      if (data.link) {
        const url = String(data.link).startsWith('http')
          ? String(data.link)
          : `https://${Config.WEBSITE_URL}${data.link}`;
        await runWithoutAppLock(() => WebBrowser.openBrowserAsync(url, {
          presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
          enableBarCollapsing: true,
        }));
        refreshWalletBalance();
        return;
      }

      if (
        isOnetime &&
        data.icon === 'error' &&
        /amount\s*required/i.test(String(data.title || ''))
      ) {
        setForceAmountRequired((prev) => ({ ...prev, [type]: true }));
        showAlert({
          title: data.title || 'Amount Required',
          message: data.message || 'Please enter a valid amount (minimum ₦100) to generate this one-time account.',
          type: 'warning',
        });
        return;
      }

      if (data.icon === 'error') {
        showAlert({
          title: data.title || 'Error',
          message: data.message || 'Failed to generate account.',
          type: 'error',
        });
        return;
      }

      const message = data.message || 'Account generated.';
      const extractedNum =
        data.accountNumber ||
        data.account_number ||
        data.number ||
        (message.match(/\b\d{10}\b/)?.[0] ?? null);

      if (isOnetime && extractedNum) {
        setGeneratedDynamic((prev) => ({
          ...prev,
          [type]: {
            accountNumber: String(extractedNum),
            bankName: data.bankName || data.bank_name || acct?.name || type,
            amount: data.amount ? Number(data.amount) : (numericAmount > 0 ? numericAmount : null),
            charge: acct?.charge,
          },
        }));
        return;
      }

      showAlert({
        title: data.title || 'Done',
        message: message,
        type: 'success',
        copyableValue: extractedNum ? String(extractedNum) : null,
        buttons: [{ text: 'OK', style: 'default', onPress: fetchAll }],
      });
    } catch (err: any) {
      const errData = err?.response?.data || {};
      if (isOnetime && /amount\s*required/i.test(String(errData.title || errData.message || ''))) {
        setForceAmountRequired((prev) => ({ ...prev, [type]: true }));
      }
      showAlert({ title: errData.title || 'Error', message: errData.message || 'Failed.', type: 'error' });
    } finally {
      setGeneratingType(null);
    }
  };

  const openDatePicker = () => {
    if (Platform.OS === 'android') {
      // On Android, use the imperative API — never render inside a Modal
      DateTimePickerAndroid.open({
        value: dateObj,
        mode: 'date',
        maximumDate: new Date(),
        onChange: (event, selectedDate) => {
          if (event.type !== 'set' || !selectedDate) return;
          // After picking date, open time picker
          DateTimePickerAndroid.open({
            value: selectedDate,
            mode: 'time',
            onChange: (timeEvent, finalDate) => {
              if (timeEvent.type !== 'set' || !finalDate) return;
              setDateObj(finalDate);
              const y = finalDate.getFullYear();
              const m = String(finalDate.getMonth() + 1).padStart(2, '0');
              const d = String(finalDate.getDate()).padStart(2, '0');
              const h = String(finalDate.getHours()).padStart(2, '0');
              const min = String(finalDate.getMinutes()).padStart(2, '0');
              const s = String(finalDate.getSeconds()).padStart(2, '0');
              setManualDate(`${y}-${m}-${d} ${h}:${min}:${s}`);
            },
          });
        },
      });
    } else {
      setShowDatePicker(true);
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    // iOS only — on Android we use DateTimePickerAndroid.open()
    setShowDatePicker(false);
    if (!selectedDate) return;
    setDateObj(selectedDate);
    const y = selectedDate.getFullYear();
    const m = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const d = String(selectedDate.getDate()).padStart(2, '0');
    const h = String(selectedDate.getHours()).padStart(2, '0');
    const min = String(selectedDate.getMinutes()).padStart(2, '0');
    const s = String(selectedDate.getSeconds()).padStart(2, '0');
    setManualDate(`${y}-${m}-${d} ${h}:${min}:${s}`);
  };

  const submitManual = async () => {
    if (!manualAmount || !selectedManualAccount || !manualDate) {
      showAlert({ title: 'Incomplete', message: 'Fill in all fields and select a bank account.', type: 'warning' });
      return;
    }
    const acct = details?.manual_accounts?.[selectedManualAccount];
    if (!acct) return;
    setIsSubmittingManual(true);
    try {
      const res = await apiClient.post('/manual-payment', {
        amount: Number(manualAmount), selectedAccount: acct.number,
        accountName: acct.name, paymentMethod: manualPaymentMethod, date: manualDate,
      });
      showAlert({ title: res.data?.title || '✓ Submitted', message: res.data?.message || 'Payment submitted for review.', type: 'success' });
      setManualAmount(''); setManualDate(''); setSelectedManualAccount(null);
      setIsManualModalVisible(false);
    } catch (err: any) {
      showAlert({ title: 'Error', message: err?.response?.data?.message || 'Submission failed.', type: 'error' });
    } finally {
      setIsSubmittingManual(false);
    }
  };

  const submitCard = async () => {
    if (!cardAmount || Number(cardAmount) < 100) {
      showAlert({ title: 'Invalid', message: 'Enter an amount of at least ₦100.', type: 'warning' });
      return;
    }
    setIsSubmittingCard(true);
    try {
      const res = await apiClient.post('/card-payment', { amount: Number(cardAmount) });
      if (res.data?.status === 'inactive') {
        showAlert({ title: 'Unavailable', message: 'Card payment is currently inactive.', type: 'warning' });
      } else if (res.data?.link) {
        const url = res.data.link.startsWith('http') ? res.data.link : `https://${Config.WEBSITE_URL}${res.data.link}`;

        showAlert({
          title: 'Secure Checkout',
          message: res.data?.message || 'Proceed to the secure payment gateway to complete your transaction.',
          type: 'info',
          buttons: [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Proceed to Pay',
              onPress: () => {
                runWithoutAppLock(() => WebBrowser.openBrowserAsync(url, {
                  presentationStyle: WebBrowser.WebBrowserPresentationStyle.PAGE_SHEET,
                  enableBarCollapsing: true,
                }));
              }
            }
          ]
        });
      }
    } catch (err: any) {
      showAlert({ title: 'Error', message: err?.response?.data?.message || 'Card payment failed.', type: 'error' });
    } finally {
      setIsSubmittingCard(false);
    }
  };

  const submitCoupon = async () => {
    if (!couponCode.trim()) {
      showAlert({ title: 'Empty', message: 'Please enter a coupon code.', type: 'warning' });
      return;
    }
    setIsSubmittingCoupon(true);
    try {
      const res = await apiClient.post('/coupon-payment', { coupon_code: couponCode.trim() });
      showAlert({
        title: res.data?.title || '✓ Applied',
        message: res.data?.message || 'Coupon applied!',
        type: res.data?.status === 'success' ? 'success' : 'error',
        buttons: [{ text: 'OK', style: 'default', onPress: () => setCouponCode('') }],
      });
    } catch (err: any) {
      showAlert({ title: 'Error', message: err?.response?.data?.message || 'Invalid code.', type: 'error' });
    } finally {
      setIsSubmittingCoupon(false);
    }
  };

  const wallet = Number(user?.wallet || 0);
  const cashback = Number(user?.cashback || 0);
  const tabSlide = slideAnim.interpolate({
    inputRange: [0, 1, 2, 3],
    outputRange: [0, (SCREEN_WIDTH - 64) / 4, ((SCREEN_WIDTH - 64) / 4) * 2, ((SCREEN_WIDTH - 64) / 4) * 3],
  });

  const styles = StyleSheet.create({
    root: { flex: 1 },
    hero: { paddingBottom: 40, borderBottomLeftRadius: 40, borderBottomRightRadius: 40, position: 'relative', overflow: 'hidden' },
    deco1: { position: 'absolute', width: 240, height: 240, borderRadius: 120, backgroundColor: 'rgba(255,255,255,0.1)', top: -80, right: -40 },
    deco2: { position: 'absolute', width: 180, height: 180, borderRadius: 90, backgroundColor: 'rgba(255,255,255,0.06)', bottom: -40, left: -20 },
    heroContent: { paddingHorizontal: 24, paddingTop: 60 },
    balanceRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 30, gap: 16 },
    balCard: { flex: 1.2, backgroundColor: 'rgba(255,255,255,0.15)', padding: 16, borderRadius: 24, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
    balCardRight: { flex: 0.8 },
    balLabel: { color: 'rgba(255,255,255,0.8)', fontSize: 13, fontWeight: '700', marginBottom: 4, fontFamily: fonts.bold },
    balAmount: { color: '#FFF', fontSize: 26, fontWeight: '800', fontFamily: fonts.extraBold },
    heroTitle: { color: '#FFF', fontSize: 28, fontWeight: '900', marginBottom: 8, fontFamily: fonts.extraBold },
    heroSub: { color: 'rgba(255,255,255,0.8)', fontSize: 15, fontWeight: '600', fontFamily: fonts.semiBold },
    tabContainer: { flexDirection: 'row', marginHorizontal: 24, marginTop: -32, padding: 8, borderRadius: 24, height: 64, elevation: 4, shadowColor: '#000', shadowOpacity: 0.1, shadowOffset: { width: 0, height: 4 }, shadowRadius: 10, position: 'relative' },
    tabPill: { position: 'absolute', width: (SCREEN_WIDTH - 64) / 4, height: 48, borderRadius: 16, margin: 8 },
    tabBtn: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 4 },
    tabLabel: { fontSize: 11, fontWeight: '800', fontFamily: fonts.extraBold },
    scroll: { padding: 24, paddingBottom: 60 },
    loadingBox: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 40 },
    loadingText: { marginTop: 16, fontSize: 16, fontWeight: '600', fontFamily: fonts.semiBold },
    banner: { flexDirection: 'row', padding: 16, borderRadius: 20, marginBottom: 24, alignItems: 'center', gap: 12 },
    bannerIcon: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    bannerTitle: { fontSize: 17, fontWeight: '800', marginBottom: 2, fontFamily: fonts.extraBold },
    bannerDesc: { fontSize: 13, fontWeight: '600', lineHeight: 18, fontFamily: fonts.semiBold },
    vCard: { borderRadius: 24, marginBottom: 20, overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 4 }, shadowRadius: 8 },
    vCardGrad: { padding: 20 },
    vCardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 16 },
    vCardIcon: { width: 48, height: 48, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    vCardName: { fontSize: 18, fontWeight: '800', marginBottom: 2, fontFamily: fonts.extraBold },
    vCardCharge: { fontSize: 13, fontWeight: '600', fontFamily: fonts.semiBold },
    vCardStatus: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 6, borderRadius: 12, gap: 6 },
    statusDot: { width: 6, height: 6, borderRadius: 3 },
    statusLabel: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', fontFamily: fonts.extraBold },
    acctNumRow2: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, borderRadius: 18, borderWidth: 1 },
    acctNumSmall: { fontSize: 12, fontWeight: '700', marginBottom: 2, fontFamily: fonts.bold },
    acctNumBig: { fontSize: 22, fontWeight: '900', letterSpacing: 1, fontFamily: fonts.extraBold },
    copyBtn2: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 12, gap: 6 },
    copyBtn2Text: { color: '#FFF', fontSize: 13, fontWeight: '800', fontFamily: fonts.extraBold },
    genBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', padding: 16, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', gap: 10 },
    genBtnText: { fontSize: 15, fontWeight: '800', fontFamily: fonts.extraBold },
    sectionHeader: { flexDirection: 'row', alignItems: 'center', marginVertical: 20, gap: 12 },
    sectionLine: { flex: 1, height: 1, backgroundColor: 'rgba(0,0,0,0.05)' },
    sectionLabel: { fontSize: 14, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, fontFamily: fonts.extraBold },
    importantNote: { flexDirection: 'row', padding: 16, borderRadius: 20, marginBottom: 24, borderWidth: 1, gap: 12 },
    noteIconIcon: { width: 36, height: 36, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    noteTitle: { fontSize: 15, fontWeight: '800', marginBottom: 4, fontFamily: fonts.extraBold },
    noteDesc: { fontSize: 13, fontWeight: '600', lineHeight: 18, fontFamily: fonts.semiBold },
    noteAction: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, marginTop: 12, gap: 8 },
    noteActionText: { color: '#FFF', fontSize: 12, fontWeight: '800', fontFamily: fonts.extraBold },
    manualBankCard: { borderRadius: 24, marginBottom: 16, overflow: 'hidden' },
    manualBankGrad: { padding: 16, flexDirection: 'row', alignItems: 'center', gap: 12 },
    bankIconWrap: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    bankName: { fontSize: 16, fontWeight: '800', fontFamily: fonts.extraBold },
    bankHolder: { fontSize: 13, fontWeight: '600', fontFamily: fonts.semiBold },
    selectedBadge: { width: 22, height: 22, borderRadius: 11, justifyContent: 'center', alignItems: 'center' },
    acctNumRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 12, marginHorizontal: 16, marginBottom: 16, borderRadius: 16, borderWidth: 1 },
    acctNum: { fontSize: 18, fontWeight: '800', letterSpacing: 1, fontFamily: fonts.extraBold },
    copyBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 8, gap: 4 },
    copyLabel: { fontSize: 11, fontWeight: '800', fontFamily: fonts.extraBold },
    confirmBtnBox: { marginTop: 8 },
    openModalBtn: { borderRadius: 20, overflow: 'hidden', elevation: 4 },
    openModalGrad: { padding: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
    openModalBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800', fontFamily: fonts.extraBold },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    modalContent: { borderTopLeftRadius: 32, borderTopRightRadius: 32, maxHeight: '90%' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 24, borderBottomWidth: 1, borderBottomColor: 'rgba(0,0,0,0.05)' },
    modalTitle: { fontSize: 20, fontWeight: '900', fontFamily: fonts.extraBold },
    closeBtn: { padding: 4 },
    modalSub: { fontSize: 14, fontWeight: '600', marginBottom: 24, textAlign: 'center', fontFamily: fonts.semiBold },
    inputLabel: { fontSize: 14, fontWeight: '800', marginBottom: 8, marginLeft: 4, fontFamily: fonts.extraBold },
    modernInput: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 56, borderRadius: 18, borderWidth: 1.5 },
    inputPrefix: { fontSize: 18, fontWeight: '800', marginRight: 8, fontFamily: fonts.extraBold },
    inputField: { flex: 1, fontSize: 16, fontWeight: '700', fontFamily: fonts.bold },
    modalAcctChip: { flexDirection: 'row', alignItems: 'center', padding: 12, borderRadius: 16, borderWidth: 1.5, marginBottom: 12, gap: 12 },
    modalAcctDot: { width: 20, height: 20, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
    modalAcctBank: { fontSize: 15, fontWeight: '800', fontFamily: fonts.extraBold },
    modalAcctNum: { fontSize: 12, fontWeight: '600', fontFamily: fonts.semiBold },
    methodChips: { flexDirection: 'row', gap: 8 },
    methodChip: { paddingHorizontal: 16, paddingVertical: 10, borderRadius: 14, borderWidth: 1.5 },
    methodChipText: { fontSize: 13, fontWeight: '800', fontFamily: fonts.extraBold },
    cardVisual: { padding: 24, borderRadius: 32, marginBottom: 24, position: 'relative', overflow: 'hidden' },
    cardDecoCircle: { position: 'absolute', width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(255,255,255,0.1)', top: -40, right: -40 },
    cardVisualLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 14, fontWeight: '700', marginBottom: 8, fontFamily: fonts.bold },
    cardAmountRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 24 },
    cardCurrency: { color: '#FFF', fontSize: 32, fontWeight: '900', marginRight: 8, fontFamily: fonts.extraBold },
    cardAmountInput: { color: '#FFF', fontSize: 44, fontWeight: '900', flex: 1, fontFamily: fonts.extraBold },
    cardChips: { flexDirection: 'row', gap: 10 },
    cardChip: { backgroundColor: 'rgba(255,255,255,0.15)', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 12, borderWidth: 1, borderColor: 'rgba(255,255,255,0.2)' },
    cardChipText: { color: '#FFF', fontSize: 13, fontWeight: '800', fontFamily: fonts.extraBold },
    securityRow: { flexDirection: 'row', padding: 16, borderRadius: 20, marginBottom: 24, alignItems: 'center', gap: 12 },
    securityText: { fontSize: 12, fontWeight: '600', lineHeight: 18, flex: 1, fontFamily: fonts.semiBold },
    couponCenter: { padding: 32, borderRadius: 32, alignItems: 'center', marginBottom: 24 },
    couponIconWrap: { width: 90, height: 90, borderRadius: 45, justifyContent: 'center', alignItems: 'center', marginBottom: 20 },
    couponTitle: { fontSize: 22, fontWeight: '900', marginBottom: 8, fontFamily: fonts.extraBold },
    couponSub: { fontSize: 15, fontWeight: '600', marginBottom: 24, fontFamily: fonts.semiBold },
    couponField: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 60, borderRadius: 20, borderWidth: 1.5, width: '100%' },
    couponInput: { flex: 1, fontSize: 18, fontWeight: '800', letterSpacing: 2, textAlign: 'center', fontFamily: fonts.extraBold },
    actionBtn: { borderRadius: 20, overflow: 'hidden', elevation: 6, shadowColor: '#000', shadowOpacity: 0.2, shadowOffset: { width: 0, height: 8 }, shadowRadius: 16 },
    actionGrad: { padding: 18, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12 },
    actionLabel: { color: '#FFF', fontSize: 18, fontWeight: '900', fontFamily: fonts.extraBold },
    actionIconBox: { width: 32, height: 32, borderRadius: 10, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center' }
  });

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* ── Hero Banner ───────────────────────────────────────────────── */}
      <LinearGradient colors={[primary, secondary, primary + 'CC']} style={styles.hero}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        {/* Decorative circles */}
        <View style={styles.deco1} />
        <View style={styles.deco2} />

        <View style={styles.heroContent}>
          <View style={styles.balanceRow}>
            <View style={styles.balCard}>
              <Text style={styles.balLabel}>Wallet Balance</Text>
              <Text style={styles.balAmount}>₦{wallet.toLocaleString()}</Text>
            </View>
            <View style={[styles.balCard, styles.balCardRight]}>
              <Text style={styles.balLabel}>Cashback</Text>
              <Text style={[styles.balAmount, { fontSize: 20 }]}>₦{cashback.toLocaleString()}</Text>
            </View>
          </View>

          <Text style={styles.heroTitle}>Fund Your Wallet</Text>
          <Text style={styles.heroSub}>Choose your preferred payment method below</Text>
        </View>
      </LinearGradient>

      {/* ── Tab Selector ──────────────────────────────────────────────── */}
      <View style={[styles.tabContainer, { backgroundColor: colors.surface }]}>
        {/* Sliding pill */}
        <Animated.View style={[styles.tabPill, { backgroundColor: primary, transform: [{ translateX: tabSlide }] }]} />
        {TABS.map((tab) => {
          const isActive = tab.key === activeTab;
          const isOff =
            (tab.key === 'Manual' && settings?.manual === 'off') ||
            (tab.key === 'Card' && settings?.card === 'off') ||
            (tab.key === 'Coupon' && settings?.coupon === 'off');
          return (
            <TouchableOpacity key={tab.key} style={styles.tabBtn} onPress={() => !isOff && setActiveTab(tab.key)} disabled={isOff}>
              <Ionicons name={isActive ? tab.icon as any : `${tab.icon}-outline` as any} size={18}
                color={isActive ? '#FFF' : isOff ? colors.border : colors.textSecondary} />
              <Text style={[styles.tabLabel, { color: isActive ? '#FFF' : isOff ? colors.border : colors.textSecondary }]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {isLoading ? (
        <View style={styles.loadingBox}>
          <ActivityIndicator color={primary} size="large" />
          <Text style={[styles.loadingText, { color: colors.textSecondary }]}>Loading payment options…</Text>
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.scroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={primary} />}
        >
          {/* ── VIRTUAL ───────────────────────────────────────────────── */}
          {activeTab === 'Virtual' && (
            <>
              <InfoBanner
                icon="flash"
                title="Instant Funding"
                desc="Transfer to any virtual account below and your wallet is credited automatically."
                color="#6366F1" bg="#6366F115"
              />

              {Object.entries(details?.virtual_accounts ?? {}).map(([key, acct]) => (
                <VirtualCard
                  key={key}
                  id={key}
                  acct={acct}
                  primary={primary}
                  colors={colors}
                  isGenerating={generatingType === key}
                  onGenerate={() => generateAccount(key)}
                  onCopy={copyToClipboard}
                  onGoKyc={() => router.push('/pages/kyc')}
                />
              ))}

              {settings?.onetime !== 'off' &&
                Object.entries(details?.onetime_accounts ?? {}).filter(
                  ([, acct]) => String(acct?.status || '').trim().toLowerCase() === 'on'
                ).length > 0 && (
                <>
                  <SectionHeader label="One-Time Accounts" colors={colors} />
                  {Object.entries(details?.onetime_accounts ?? {})
                    .filter(([, acct]) => String(acct?.status || '').trim().toLowerCase() === 'on')
                    .map(([key, acct]) => (
                    <VirtualCard
                      key={key}
                      id={key}
                      acct={acct}
                      primary="#F59E0B"
                      colors={colors}
                      isGenerating={generatingType === key}
                      requireAmount={needsDynamicAmount(key, acct)}
                      amountValue={dynamicAmounts[key] || ''}
                      onChangeAmount={(val: string) =>
                        setDynamicAmounts((prev) => ({ ...prev, [key]: val }))
                      }
                      generatedAccount={generatedDynamic[key] || null}
                      onDismissGenerated={() =>
                        setGeneratedDynamic((prev) => {
                          const next = { ...prev };
                          delete next[key];
                          return next;
                        })
                      }
                      onHavePaid={() => refreshWalletBalance(key, true)}
                      isRefreshingWallet={refreshingWalletKey === key}
                      onGenerate={() => generateAccount(key, true)}
                      onCopy={copyToClipboard}
                      isOnetime
                      onGoKyc={() => router.push('/pages/kyc')}
                    />
                  ))}
                </>
              )}
            </>
          )}

          {/* ── MANUAL ────────────────────────────────────────────────── */}
          {activeTab === 'Manual' && (
            <>
              <InfoBanner icon="swap-horizontal" title="Manual Transfer" desc="Transfer to one of our bank accounts below, then submit payment details for review." color="#10B981" bg="#10B98115" />

              <View style={[styles.importantNote, { backgroundColor: primary + '08', borderColor: primary + '20' }]}>
                <View style={[styles.noteIconIcon, { backgroundColor: primary + '15' }]}>
                  <Ionicons name="notifications" size={18} color={primary} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={[styles.noteTitle, { color: primary }]}>Important Information</Text>
                  <Text style={[styles.noteDesc, { color: colors.textSecondary }]}>
                    Manual funding may be credited immediately upon verification, but can take up to 24 hours. If you don't receive funds within a few minutes, please contact the admin.
                  </Text>
                  <TouchableOpacity
                    style={[styles.noteAction, { backgroundColor: primary }]}
                    onPress={() => setIsManualModalVisible(true)}
                  >
                    <Ionicons name="document-text-outline" size={14} color="#FFF" />
                    <Text style={styles.noteActionText}>Already sent money? Fill form here</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <SectionHeader label="Pay To" colors={colors} />
              {Object.entries(details?.manual_accounts ?? {}).map(([bank, acct]) => (
                <TouchableOpacity key={bank}
                  style={[styles.manualBankCard, { backgroundColor: colors.surface, borderColor: selectedManualAccount === bank ? primary : 'transparent', borderWidth: 2 }]}
                  onPress={() => setSelectedManualAccount(bank)}
                  activeOpacity={0.8}
                >
                  <LinearGradient colors={selectedManualAccount === bank ? [primary + '20', primary + '05'] : ['transparent', 'transparent']}
                    style={styles.manualBankGrad}>
                    <View style={[styles.bankIconWrap, { backgroundColor: selectedManualAccount === bank ? primary : '#10B98120' }]}>
                      <Ionicons name="business" size={20} color={selectedManualAccount === bank ? '#FFF' : '#10B981'} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[styles.bankName, { color: colors.textPrimary }]}>{bank}</Text>
                      <Text style={[styles.bankHolder, { color: colors.textSecondary }]}>{acct.name}</Text>
                    </View>
                    {selectedManualAccount === bank ? (
                      <View style={[styles.selectedBadge, { backgroundColor: primary }]}>
                        <Ionicons name="checkmark" size={14} color="#FFF" />
                      </View>
                    ) : (
                      <View style={[styles.selectedBadge, { backgroundColor: colors.border }]}>
                        <Ionicons name="ellipse-outline" size={14} color={colors.textSecondary} />
                      </View>
                    )}
                  </LinearGradient>
                  {/* Account number row */}
                  <TouchableOpacity
                    style={[styles.acctNumRow, { backgroundColor: colors.background, borderColor: colors.border }]}
                    onPress={() => copyToClipboard(acct.number, bank)}
                  >
                    <Text style={[styles.acctNum, { color: colors.textPrimary }]}>{acct.number}</Text>
                    <View style={[styles.copyBadge, { backgroundColor: primary + '15' }]}>
                      <Ionicons name="copy-outline" size={14} color={primary} />
                      <Text style={[styles.copyLabel, { color: primary }]}>Copy</Text>
                    </View>
                  </TouchableOpacity>
                </TouchableOpacity>
              ))}

              <View style={styles.confirmBtnBox}>
                <TouchableOpacity
                  style={[styles.openModalBtn, { backgroundColor: primary }]}
                  onPress={() => setIsManualModalVisible(true)}
                >
                  <LinearGradient colors={[primary, secondary]} style={styles.openModalGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                    <Ionicons name="document-text" size={20} color="#FFF" style={{ marginRight: 10 }} />
                    <Text style={styles.openModalBtnText}>Fill Confirmation Form</Text>
                  </LinearGradient>
                </TouchableOpacity>
              </View>

              {/* Modal form */}
              <Modal
                visible={isManualModalVisible}
                transparent={true}
                animationType="slide"
                onRequestClose={() => setIsManualModalVisible(false)}
                statusBarTranslucent
              >
                <KeyboardAvoidingView
                  style={{ flex: 1 }}
                  behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
                >
                  <Pressable style={styles.modalOverlay} onPress={() => setIsManualModalVisible(false)}>
                    <Pressable style={[styles.modalContent, { backgroundColor: colors.background }]}>
                      <View style={styles.modalHeader}>
                        <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Payment Confirmation</Text>
                        <TouchableOpacity onPress={() => setIsManualModalVisible(false)} style={styles.closeBtn}>
                          <Ionicons name="close" size={24} color={colors.textSecondary} />
                        </TouchableOpacity>
                      </View>

                      <ScrollView
                        showsVerticalScrollIndicator={false}
                        contentContainerStyle={{ padding: 20 }}
                        keyboardShouldPersistTaps="always"
                      >
                        <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                          Fill in the details of your manual transfer for verification.
                        </Text>

                        {/* Account selector inside modal */}
                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Which account did you send to?</Text>
                        {Object.entries(details?.manual_accounts ?? {}).map(([bank, acct]) => {
                          const sel = selectedManualAccount === bank;
                          return (
                            <TouchableOpacity
                              key={bank}
                              style={[styles.modalAcctChip, {
                                borderColor: sel ? primary : colors.border,
                                backgroundColor: sel ? primary + '12' : colors.surface,
                              }]}
                              onPress={() => setSelectedManualAccount(bank)}
                            >
                              <View style={[styles.modalAcctDot, { backgroundColor: sel ? primary : colors.border }]}>
                                {sel && <Ionicons name="checkmark" size={12} color="#FFF" />}
                              </View>
                              <View style={{ flex: 1 }}>
                                <Text style={[styles.modalAcctBank, { color: colors.textPrimary }]}>{bank}</Text>
                                <Text style={[styles.modalAcctNum, { color: colors.textSecondary }]}>{acct.number} · {acct.name}</Text>
                              </View>
                            </TouchableOpacity>
                          );
                        })}

                        {/* Amount input — standalone, not wrapped in anything that could block touches */}
                        <Text style={[styles.inputLabel, { color: colors.textSecondary, marginTop: 8 }]}>Amount Transferred</Text>
                        <View style={[styles.modernInput, {
                          backgroundColor: colors.surface,
                          borderColor: manualAmount ? primary : colors.border,
                          marginBottom: 16,
                        }]}>
                          <Text style={[styles.inputPrefix, { color: primary }]}>₦</Text>
                          <TextInput
                            style={[styles.inputField, { color: colors.textPrimary }]}
                            placeholder="e.g. 5,000"
                            placeholderTextColor={colors.textSecondary}
                            value={manualAmount}
                            onChangeText={setManualAmount}
                            keyboardType="numeric"
                          />
                        </View>

                        {/* Date picker trigger */}
                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Payment Date & Time</Text>
                        <TouchableOpacity
                          activeOpacity={0.7}
                          onPress={openDatePicker}
                          style={[styles.modernInput, {
                            backgroundColor: colors.surface,
                            borderColor: manualDate ? primary : colors.border,
                            marginBottom: 16,
                          }]}
                        >
                          <Ionicons name="calendar-outline" size={20} color={manualDate ? primary : colors.textSecondary} style={{ marginRight: 10 }} />
                          <Text style={{ flex: 1, fontSize: 16, fontWeight: '600', color: manualDate ? colors.textPrimary : colors.textSecondary }}>
                            {manualDate || 'Tap to select date & time'}
                          </Text>
                        </TouchableOpacity>

                        {/* iOS only inline picker */}
                        {showDatePicker && Platform.OS === 'ios' && (
                          <DateTimePicker
                            value={dateObj}
                            mode="datetime"
                            display="spinner"
                            onChange={onDateChange}
                            maximumDate={new Date()}
                          />
                        )}

                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Payment Method</Text>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 20 }}>
                          <View style={styles.methodChips}>
                            {PAYMENT_METHODS.map(m => {
                              const active = manualPaymentMethod === m;
                              return (
                                <TouchableOpacity key={m} onPress={() => setManualPaymentMethod(m)}
                                  style={[styles.methodChip, { borderColor: active ? primary : colors.border, backgroundColor: active ? primary : colors.surface }]}>
                                  <Text style={[styles.methodChipText, { color: active ? '#FFF' : colors.textSecondary }]}>{m}</Text>
                                </TouchableOpacity>
                              );
                            })}
                          </View>
                        </ScrollView>

                        <ActionButton label="Submit Payment" icon="paper-plane" loading={isSubmittingManual}
                          onPress={submitManual} primary={primary} secondary={secondary} />
                      </ScrollView>
                    </Pressable>
                  </Pressable>
                </KeyboardAvoidingView>
              </Modal>
            </>
          )}

          {/* ── CARD ──────────────────────────────────────────────────── */}
          {activeTab === 'Card' && (
            <>
              <InfoBanner icon="card" title="Card Payment" desc="Fund instantly using your debit/credit card. You'll be redirected to a secure checkout page." color="#3B82F6" bg="#3B82F615" />

              {/* Card visual */}
              <LinearGradient colors={[primary, secondary]} style={styles.cardVisual} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                <View style={styles.cardDecoCircle} />
                <Text style={styles.cardVisualLabel}>Enter Amount</Text>
                <View style={styles.cardAmountRow}>
                  <Text style={styles.cardCurrency}>₦</Text>
                  <TextInput
                    style={styles.cardAmountInput}
                    placeholder="0.00"
                    placeholderTextColor="rgba(255,255,255,0.5)"
                    value={cardAmount}
                    onChangeText={setCardAmount}
                    keyboardType="numeric"
                    selectionColor="#FFF"
                  />
                </View>
                <View style={styles.cardChips}>
                  {[500, 1000, 2000, 5000].map(q => (
                    <TouchableOpacity key={q} style={styles.cardChip} onPress={() => setCardAmount(String(q))}>
                      <Text style={styles.cardChipText}>+₦{(q / 1000).toFixed(q < 1000 ? 1 : 0)}k</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </LinearGradient>

              <View style={[styles.securityRow, { backgroundColor: colors.surface }]}>
                <Ionicons name="shield-checkmark" size={20} color="#10B981" />
                <Text style={[styles.securityText, { color: colors.textSecondary }]}>
                  Powered by a PCI-DSS compliant payment gateway. Your card details are never stored.
                </Text>
              </View>

              <ActionButton label="Proceed to Payment" icon="arrow-forward-circle" loading={isSubmittingCard}
                onPress={submitCard} primary={primary} secondary={secondary} />
            </>
          )}

          {/* ── COUPON ────────────────────────────────────────────────── */}
          {activeTab === 'Coupon' && (
            <>
              <InfoBanner icon="pricetag" title="Redeem Coupon" desc="Have a coupon code? Paste it below to receive instant wallet credit." color="#F59E0B" bg="#F59E0B15" />

              <View style={[styles.couponCenter, { backgroundColor: colors.surface }]}>
                <LinearGradient colors={[primary + '20', secondary + '10']} style={styles.couponIconWrap}>
                  <Ionicons name="gift" size={44} color={primary} />
                </LinearGradient>
                <Text style={[styles.couponTitle, { color: colors.textPrimary }]}>Enter Your Code</Text>
                <Text style={[styles.couponSub, { color: colors.textSecondary }]}>Codes start with CPN-</Text>

                <View style={[styles.couponField, { borderColor: couponCode ? primary : colors.border, backgroundColor: colors.background }]}>
                  <Ionicons name="ticket-outline" size={22} color={couponCode ? primary : colors.textSecondary} style={{ marginRight: 10 }} />
                  <TextInput
                    style={[styles.couponInput, { color: colors.textPrimary }]}
                    placeholder="CPN-XXXXXX"
                    placeholderTextColor={colors.textSecondary}
                    value={couponCode}
                    onChangeText={setCouponCode}
                    autoCapitalize="characters"
                    returnKeyType="done"
                    onSubmitEditing={submitCoupon}
                  />
                  {couponCode.length > 0 && (
                    <TouchableOpacity onPress={() => setCouponCode('')}>
                      <Ionicons name="close-circle" size={20} color={colors.textSecondary} />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              <ActionButton label="Redeem Coupon" icon="checkmark-circle" loading={isSubmittingCoupon}
                onPress={submitCoupon} primary={primary} secondary={secondary} />
            </>
          )}
        </ScrollView>
      )}
    </View>
  );
}

// ─── Sub-components ───────────────────────────────────────────────────────────

function VirtualCard({
  id,
  acct,
  primary,
  colors,
  isGenerating,
  onGenerate,
  onCopy,
  isOnetime,
  onGoKyc,
  requireAmount,
  amountValue,
  onChangeAmount,
  generatedAccount,
  onDismissGenerated,
  onHavePaid,
  isRefreshingWallet,
}: any) {
  const bankColors: Record<string, string> = {
    VFD: '#7C3AED', Palmpay1: '#10B981', Kuda: '#7C3AED',
    Paga2: '#F59E0B', '9psb': '#3B82F6', '9payment2': '#EF4444',
    '9payment Onetime': '#F97316',
  };
  const color = isOnetime ? '#F59E0B' : (bankColors[id] ?? primary);
  const kycValue = (acct.kyc || '').trim().toLowerCase();
  const needsKyc = !isOnetime && !acct.number && kycValue !== '' && kycValue !== 'verified';
  const isStatusOn = String(acct.status || '').trim().toLowerCase() === 'on';
  const displayNumber = isOnetime ? generatedAccount?.accountNumber : acct.number;
  const displayBankName = (isOnetime && generatedAccount?.bankName) ? generatedAccount.bankName : acct.name;

  return (
    <View style={[styles.vCard, { backgroundColor: colors.surface }]}>
      <LinearGradient colors={[color + '15', color + '05']} style={styles.vCardGrad}>
        <View style={styles.vCardTop}>
          <View style={[styles.vCardIcon, { backgroundColor: color + '20' }]}>
            <Ionicons name="business" size={20} color={color} />
          </View>
          <View style={{ flex: 1, marginLeft: 12 }}>
            <Text style={[styles.vCardName, { color: colors.textPrimary }]}>{displayBankName}</Text>
            <Text style={[styles.vCardCharge, { color: colors.textSecondary }]}>Charge: {acct.charge}</Text>
          </View>
          <View style={[styles.vCardStatus, { backgroundColor: isStatusOn ? '#10B98120' : '#EF444420' }]}>
            <View style={[styles.statusDot, { backgroundColor: isStatusOn ? '#10B981' : '#EF4444' }]} />
            <Text style={[styles.statusLabel, { color: isStatusOn ? '#10B981' : '#EF4444' }]}>{acct.status}</Text>
          </View>
        </View>

        {needsKyc ? (
          <TouchableOpacity style={[styles.genBtn, { borderColor: '#F59E0B', backgroundColor: '#F59E0B10' }]} onPress={onGoKyc}>
            <Ionicons name="shield-checkmark-outline" size={18} color="#F59E0B" />
            <Text style={[styles.genBtnText, { color: '#F59E0B' }]}>Submit KYC to Get Account</Text>
          </TouchableOpacity>
        ) : displayNumber ? (
          <>
            {isOnetime && generatedAccount?.amount ? (
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingHorizontal: 4 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary }}>Exact Amount to Transfer</Text>
                <Text style={{ fontSize: 16, fontWeight: '900', color }}>₦{Number(generatedAccount.amount).toLocaleString()}</Text>
              </View>
            ) : null}

            <TouchableOpacity style={[styles.acctNumRow2, { backgroundColor: color + '10', borderColor: color + '30' }]}
              onPress={() => onCopy(displayNumber, displayBankName)}>
              <View>
                <Text style={[styles.acctNumSmall, { color: colors.textSecondary }]}>Account Number</Text>
                <Text style={[styles.acctNumBig, { color: colors.textPrimary }]}>{displayNumber}</Text>
              </View>
              <View style={[styles.copyBtn2, { backgroundColor: color }]}>
                <Ionicons name="copy-outline" size={14} color="#FFF" />
                <Text style={styles.copyBtn2Text}>Copy</Text>
              </View>
            </TouchableOpacity>

            {isOnetime ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, marginBottom: 12, paddingHorizontal: 4 }}>
                  <Ionicons name="time-outline" size={14} color={color} />
                  <Text style={{ flex: 1, fontSize: 11, color: colors.textSecondary, lineHeight: 16 }}>
                    One-time account: transfer the exact amount. Expires after use or timeout.
                  </Text>
                </View>

                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <TouchableOpacity
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 11, borderRadius: 12, backgroundColor: '#10B981', gap: 6 }}
                    onPress={onHavePaid}
                    disabled={isRefreshingWallet}
                  >
                    {isRefreshingWallet ? (
                      <ActivityIndicator size="small" color="#FFF" />
                    ) : (
                      <>
                        <Ionicons name="checkmark-circle-outline" size={16} color="#FFF" />
                        <Text style={{ color: '#FFF', fontSize: 13, fontWeight: '800' }}>I have paid</Text>
                      </>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 11, borderRadius: 12, borderWidth: 1.5, borderColor: color, backgroundColor: color + '10', gap: 6 }}
                    onPress={onGenerate}
                    disabled={isGenerating}
                  >
                    {isGenerating ? (
                      <ActivityIndicator size="small" color={color} />
                    ) : (
                      <>
                        <Ionicons name="refresh" size={16} color={color} />
                        <Text style={{ color, fontSize: 13, fontWeight: '800' }}>Generate New</Text>
                      </>
                    )}
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={{ width: 42, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: colors.border + '50' }}
                    onPress={onDismissGenerated}
                  >
                    <Ionicons name="close" size={18} color={colors.textSecondary} />
                  </TouchableOpacity>
                </View>
              </>
            ) : null}
          </>
        ) : (
          <>
            {isOnetime && requireAmount ? (
              <View style={{ marginBottom: 12 }}>
                <Text style={{ fontSize: 12, fontWeight: '700', color: colors.textSecondary, marginBottom: 6 }}>
                  Amount (₦) — min ₦100
                </Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderColor: amountValue ? color : colors.border, borderRadius: 14, paddingHorizontal: 14, height: 48, backgroundColor: colors.background }}>
                  <Text style={{ fontSize: 16, fontWeight: '800', color, marginRight: 6 }}>₦</Text>
                  <TextInput
                    style={{ flex: 1, fontSize: 16, fontWeight: '700', color: colors.textPrimary }}
                    placeholder="Enter amount (e.g. 5000)"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="numeric"
                    value={amountValue}
                    onChangeText={onChangeAmount}
                  />
                </View>
              </View>
            ) : null}

            <TouchableOpacity style={[styles.genBtn, { borderColor: color }]} onPress={onGenerate} disabled={isGenerating}>
              {isGenerating ? (
                <ActivityIndicator size="small" color={color} />
              ) : (
                <>
                  <Ionicons name="add-circle" size={18} color={color} />
                  <Text style={[styles.genBtnText, { color }]}>Generate Account Number</Text>
                </>
              )}
            </TouchableOpacity>
          </>
        )}
      </LinearGradient>
    </View>
  );
}

function InfoBanner({ icon, title, desc, color, bg }: any) {
  return (
    <View style={[styles.banner, { backgroundColor: bg }]}>
      <View style={[styles.bannerIcon, { backgroundColor: color + '25' }]}>
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.bannerTitle, { color }]}>{title}</Text>
        <Text style={[styles.bannerDesc, { color: color + 'CC' }]}>{desc}</Text>
      </View>
    </View>
  );
}

function SectionHeader({ label, colors }: any) {
  return (
    <View style={styles.sectionHeader}>
      <View style={styles.sectionLine} />
      <Text style={[styles.sectionLabel, { color: colors.textSecondary }]}>{label}</Text>
      <View style={styles.sectionLine} />
    </View>
  );
}

function ModernInput({ label, placeholder, value, onChangeText, keyboardType, icon, prefix, colors, primary, editable }: any) {
  const [focused, setFocused] = useState(false);
  const isEditable = editable !== false; // default to true
  return (
    <View style={{ marginBottom: 16 }}>
      <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>{label}</Text>
      <View style={[styles.modernInput, {
        backgroundColor: colors.surface,
        borderColor: focused ? primary : colors.border,
        shadowColor: focused ? primary : 'transparent',
        shadowOpacity: focused ? 0.15 : 0,
        shadowRadius: 8, elevation: focused ? 3 : 0,
        opacity: isEditable ? 1 : 0.7,
      }]}>
        {prefix ? <Text style={[styles.inputPrefix, { color: primary }]}>{prefix}</Text> : null}
        {icon && !prefix ? <Ionicons name={icon} size={20} color={focused ? primary : colors.textSecondary} style={{ marginRight: 10 }} /> : null}
        <TextInput
          style={[styles.inputField, { color: colors.textPrimary }]}
          placeholder={placeholder}
          placeholderTextColor={colors.textSecondary}
          value={value}
          onChangeText={onChangeText}
          keyboardType={keyboardType || 'default'}
          editable={isEditable}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
        />
      </View>
    </View>
  );
}

function ActionButton({ label, icon, loading, onPress, primary, secondary }: any) {
  const scale = useRef(new Animated.Value(1)).current;
  const press = () => {
    Animated.sequence([
      Animated.timing(scale, { toValue: 0.96, duration: 80, useNativeDriver: true }),
      Animated.spring(scale, { toValue: 1, useNativeDriver: true }),
    ]).start();
    onPress();
  };
  return (
    <Animated.View style={[styles.actionBtn, { transform: [{ scale }] }]}>
      <TouchableOpacity onPress={press} disabled={loading} activeOpacity={1}>
        <LinearGradient colors={[primary, secondary]} style={styles.actionGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
          {loading ? <ActivityIndicator color="#FFF" /> : (
            <>
              <Text style={styles.actionLabel}>{label}</Text>
              <View style={styles.actionIconBox}>
                <Ionicons name={icon as any} size={20} color={primary} />
              </View>
            </>
          )}
        </LinearGradient>
      </TouchableOpacity>
    </Animated.View>
  );
}

// ─── Styles ───────────────────────────────────────────────────────────────────
const styles = StyleSheet.create({
  root: { flex: 1 },

  // Hero
  hero: { paddingTop: 40, paddingBottom: 30, paddingHorizontal: 20, overflow: 'hidden' },
  deco1: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.08)', top: -50, right: -60,
  },
  deco2: {
    position: 'absolute', width: 120, height: 120, borderRadius: 60,
    backgroundColor: 'rgba(255,255,255,0.06)', bottom: -30, left: 20,
  },
  heroContent: { zIndex: 1 },
  balanceRow: { flexDirection: 'row', gap: 12, marginBottom: 20 },
  balCard: {
    flex: 1, backgroundColor: 'rgba(255,255,255,0.15)',
    borderRadius: 16, padding: 14,
  },
  balCardRight: { borderLeftWidth: 0 },
  balLabel: { color: 'rgba(255,255,255,0.75)', fontSize: 11, fontWeight: '700', textTransform: 'uppercase', marginBottom: 4 },
  balAmount: { color: '#FFF', fontSize: 24, fontWeight: '900' },
  heroTitle: { color: '#FFF', fontSize: 26, fontWeight: '900', marginBottom: 4 },
  heroSub: { color: 'rgba(255,255,255,0.75)', fontSize: 13, fontWeight: '500' },

  // Tabs
  tabContainer: {
    flexDirection: 'row', marginHorizontal: 16, marginVertical: 12,
    borderRadius: 16, padding: 4, position: 'relative', height: 58,
    shadowColor: '#000', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8, elevation: 2,
  },
  tabPill: {
    position: 'absolute', left: 4, top: 4,
    width: (SCREEN_WIDTH - 64) / 4, height: 50,
    borderRadius: 12,
  },
  tabBtn: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 2, zIndex: 1 },
  tabLabel: { fontSize: 11, fontWeight: '700' },

  // Scroll
  scroll: { paddingHorizontal: 16, paddingBottom: 50, paddingTop: 4 },

  // Loading
  loadingBox: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  loadingText: { fontSize: 14, fontWeight: '600' },

  // Banner
  banner: {
    flexDirection: 'row', alignItems: 'center', padding: 14, borderRadius: 16,
    marginBottom: 20, gap: 12,
  },
  bannerIcon: { width: 44, height: 44, borderRadius: 12, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  bannerTitle: { fontSize: 14, fontWeight: '800', marginBottom: 2 },
  bannerDesc: { fontSize: 12, lineHeight: 17, fontWeight: '500' },

  // Section header
  sectionHeader: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 12 },
  sectionLine: { flex: 1, height: 1, backgroundColor: 'rgba(150,150,150,0.2)' },
  sectionLabel: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 0.8 },

  // Virtual account card
  vCard: { borderRadius: 20, marginBottom: 12, overflow: 'hidden', elevation: 2, shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 3 }, shadowRadius: 10 },
  vCardGrad: { padding: 16 },
  vCardTop: { flexDirection: 'row', alignItems: 'center', marginBottom: 14 },
  vCardIcon: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  vCardName: { fontSize: 15, fontWeight: '800', marginBottom: 2 },
  vCardCharge: { fontSize: 12, fontWeight: '500' },
  vCardStatus: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 20, gap: 5 },
  statusDot: { width: 6, height: 6, borderRadius: 3 },
  statusLabel: { fontSize: 11, fontWeight: '800' },
  acctNumRow2: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 14, borderRadius: 14, borderWidth: 1 },
  acctNumSmall: { fontSize: 11, fontWeight: '600', marginBottom: 3 },
  acctNumBig: { fontSize: 18, fontWeight: '900', letterSpacing: 1.5 },
  copyBtn2: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, gap: 5 },
  copyBtn2Text: { color: '#FFF', fontSize: 12, fontWeight: '800' },
  genBtn: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    padding: 14, borderRadius: 14, borderWidth: 1.5, borderStyle: 'dashed', gap: 8,
  },
  genBtnText: { fontSize: 14, fontWeight: '700' },

  // Manual bank card
  manualBankCard: { borderRadius: 18, marginBottom: 12, overflow: 'hidden', elevation: 1, shadowColor: '#000', shadowOpacity: 0.04, shadowOffset: { width: 0, height: 2 }, shadowRadius: 8 },
  manualBankGrad: { flexDirection: 'row', alignItems: 'center', padding: 14, gap: 12 },
  bankIconWrap: { width: 44, height: 44, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  bankName: { fontSize: 15, fontWeight: '800', marginBottom: 2 },
  bankHolder: { fontSize: 12, fontWeight: '500' },
  selectedBadge: { width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  acctNumRow: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    marginHorizontal: 14, marginBottom: 14, padding: 12, borderRadius: 12, borderWidth: 1,
  },
  acctNum: { fontSize: 15, fontWeight: '800', letterSpacing: 1 },
  copyBadge: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8, gap: 4 },
  copyLabel: { fontSize: 12, fontWeight: '700' },

  // Form
  inputLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.4, marginBottom: 8 },
  modernInput: {
    flexDirection: 'row', alignItems: 'center', height: 54,
    borderWidth: 1.5, borderRadius: 14, paddingHorizontal: 14,
  },
  inputPrefix: { fontSize: 20, fontWeight: '900', marginRight: 8 },
  inputField: { flex: 1, fontSize: 16, fontWeight: '600' },
  methodChips: { flexDirection: 'row', gap: 8 },
  methodChip: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 20, borderWidth: 1.5 },
  methodChipText: { fontSize: 13, fontWeight: '700' },

  // Card payment
  cardVisual: {
    borderRadius: 24, padding: 24, marginBottom: 16, overflow: 'hidden',
    minHeight: 180, position: 'relative',
  },
  cardDecoCircle: {
    position: 'absolute', width: 200, height: 200, borderRadius: 100,
    backgroundColor: 'rgba(255,255,255,0.1)', right: -60, top: -60,
  },
  cardVisualLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 12, fontWeight: '700', textTransform: 'uppercase', marginBottom: 8 },
  cardAmountRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  cardCurrency: { color: 'rgba(255,255,255,0.8)', fontSize: 28, fontWeight: '800', marginRight: 8 },
  cardAmountInput: { color: '#FFF', fontSize: 40, fontWeight: '900', flex: 1 },
  cardChips: { flexDirection: 'row', gap: 8 },
  cardChip: { backgroundColor: 'rgba(255,255,255,0.2)', paddingHorizontal: 14, paddingVertical: 7, borderRadius: 20 },
  cardChipText: { color: '#FFF', fontSize: 13, fontWeight: '700' },
  securityRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14, borderRadius: 14, marginBottom: 24 },
  securityText: { flex: 1, fontSize: 12, lineHeight: 18, fontWeight: '500' },

  // Coupon
  couponCenter: { borderRadius: 24, padding: 28, alignItems: 'center', marginBottom: 20 },
  couponIconWrap: { width: 88, height: 88, borderRadius: 22, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  couponTitle: { fontSize: 20, fontWeight: '900', marginBottom: 4 },
  couponSub: { fontSize: 13, fontWeight: '500', marginBottom: 20 },
  couponField: {
    flexDirection: 'row', alignItems: 'center', borderWidth: 2,
    borderRadius: 16, paddingHorizontal: 16, height: 58, width: '100%',
  },
  couponInput: { flex: 1, fontSize: 20, fontWeight: '800', letterSpacing: 3, textAlign: 'center' },

  // Action button
  actionBtn: { marginTop: 8, marginBottom: 10 },
  actionGrad: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    height: 60, borderRadius: 18, paddingHorizontal: 20,
  },
  actionLabel: { color: '#FFF', fontSize: 16, fontWeight: '800', flex: 1 },
  actionIconBox: {
    width: 36, height: 36, borderRadius: 10,
    backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center',
  },

  // Manual Note
  importantNote: {
    flexDirection: 'row', padding: 16, borderRadius: 20, borderWidth: 1, marginBottom: 24, gap: 14,
  },
  noteIconIcon: { width: 36, height: 36, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  noteTitle: { fontSize: 13, fontWeight: '800', marginBottom: 2, textTransform: 'uppercase' },
  noteDesc: { fontSize: 12, lineHeight: 18, fontWeight: '500', marginBottom: 10 },
  noteAction: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, alignSelf: 'flex-start' },
  noteActionText: { color: '#FFF', fontSize: 12, fontWeight: '700' },

  confirmBtnBox: { marginTop: 10, marginBottom: 20 },
  openModalBtn: { borderRadius: 18, overflow: 'hidden', elevation: 3, shadowColor: '#000', shadowOpacity: 0.2, shadowOffset: { width: 0, height: 4 }, shadowRadius: 10 },
  openModalGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', height: 60 },
  openModalBtnText: { color: '#FFF', fontSize: 15, fontWeight: '800' },

  // Modal
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 30, borderTopRightRadius: 30, maxHeight: '85%' },
  modalHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 20, borderBottomWidth: 1, borderBottomColor: 'rgba(150,150,150,0.1)' },
  modalTitle: { fontSize: 18, fontWeight: '900' },
  modalSub: { fontSize: 13, fontWeight: '500', marginBottom: 20 },
  closeBtn: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(150,150,150,0.1)' },

  // Modal account selector
  modalAcctChip: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 14, padding: 12, marginBottom: 10, gap: 12 },
  modalAcctDot: { width: 22, height: 22, borderRadius: 11, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  modalAcctBank: { fontSize: 14, fontWeight: '800', marginBottom: 2 },
  modalAcctNum: { fontSize: 12, fontWeight: '500' },
});
