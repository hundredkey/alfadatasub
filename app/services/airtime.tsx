import { Ionicons } from '@expo/vector-icons';
import { normalizeNigerianPhone } from '../../utils/phone';
import { useNavigation, useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, Platform, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
  DeviceEventEmitter,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import apiClient from '../../api/client';
import { BeneficiaryDropdown, BeneficiaryManageModal, Beneficiary } from '../../components/BeneficiaryComponents';
import ClipboardSuggestion from '../../components/ClipboardSuggestion';
import ContactPickerButton from '../../components/ContactPickerButton';
import TransactionModal from '../../components/TransactionModal';
import { useBeneficiaries } from '../../hooks/useBeneficiaries';
import { useAlertStore } from '../../store/useAlertStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';
import {
  CallSubPlan,
  extractCallSubTypes,
  fetchCallSubPlansByNetwork,
  getCallSubPlanType,
  formatCallSubValidity,
  useCallSubAvailability,
} from '../../utils/callSub';


type Network = { id: string, name: string, color?: string, prefix?: string };

export interface AirtimeScreenProps {
  initialMode?: 'airtime' | 'call_sub';
  hideModeSwitcher?: boolean;
}

export default function AirtimeScreen({
  initialMode = 'airtime',
  hideModeSwitcher = false,
}: AirtimeScreenProps = {}) {
  const router = useRouter();
  const navigation = useNavigation();
  const { user } = useAuthStore();
  const { primary, isDarkMode, getColors, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const { showAlert } = useAlertStore();
  const colors = getColors();
  const [network, setNetwork] = useState('MTN');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('REPEAT_TRANSACTION_PREFILL', (payload: any) => {
      const svc = String(payload?.service || '').toLowerCase();
      if (payload?.phone && (!svc || svc.includes('airtime') || svc.includes('call'))) {
        setPhone(String(payload.phone));
      }
    });
    return () => sub.remove();
  }, []);
  const [amount, setAmount] = useState('');
  const [pin, setPin] = useState('');

  const [networks, setNetworks] = useState<Network[]>([]);
  const [isFetchingNet, setIsFetchingNet] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showNetworkModal, setShowNetworkModal] = useState(false);
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);

  const [discount, setDiscount] = useState<number>(2);
  const [airtimeType, setAirtimeType] = useState('VTU');
  const [types, setTypes] = useState<any[]>([]);
  const [saveBeneficiary, setSaveBeneficiary] = useState(false);
  const [showNameInput, setShowNameInput] = useState(false);
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [showBeneficiaryModal, setShowBeneficiaryModal] = useState(false);

  const [mode, setMode] = useState<'airtime' | 'call_sub'>(initialMode);
  const { hasCallSubPlans } = useCallSubAvailability();
  const [callSubPlans, setCallSubPlans] = useState<CallSubPlan[]>([]);
  const [isFetchingCallSub, setIsFetchingCallSub] = useState(false);
  const [selectedCallSubPlan, setSelectedCallSubPlan] = useState<CallSubPlan | null>(null);
  const [selectedCallSubType, setSelectedCallSubType] = useState<string>('');

  const { beneficiaries, isLoading: isFetchingBen, addBeneficiary, deleteBeneficiary } = useBeneficiaries('topup');
  const isBeneficiary = beneficiaries.some(b => b.phone === phone.replace(/\s+/g, ''));
  const isUserPhone = user?.phone === phone.replace(/\s+/g, '');
  const callSubTypes = extractCallSubTypes(callSubPlans);
  const filteredCallSubPlans = selectedCallSubType
    ? callSubPlans.filter((p) => getCallSubPlanType(p) === selectedCallSubType)
    : callSubPlans;


  const baseAmounts = [
    { amt: '50', badge: '' },
    { amt: '100', badge: '' },
    { amt: '200', badge: '' },
    { amt: '500', badge: 'HOT!' },
    { amt: '1000', badge: '' },
  ];

  const getPayAmount = (amt: string) => {
    const num = parseFloat(amt) || 0;
    const pay = num - (num * (discount / 100));
    return Number.isInteger(pay) ? pay.toString() : pay.toFixed(0);
  };

  const getCashbackAmount = (amt: string) => {
    const num = parseFloat(amt) || 0;
    const cashback = num * (discount / 100);
    return Number.isInteger(cashback) ? cashback.toString() : cashback.toFixed(0);
  };

  const getNetworkColor = (networkId: string) => {
    const netObj = networks.find(n => n.id === networkId);
    if (netObj && netObj.color) return netObj.color;

    if (!networkId) return '#E5E7EB';
    const lower = networkId.toLowerCase();
    if (lower.includes('mtn')) return '#FBBF24';
    if (lower.includes('glo')) return '#10B981';
    if (lower.includes('airtel')) return '#EF4444';
    if (lower.includes('9mobile')) return '#047857';
    return '#6B7280';
  };

  const getNetworkLogo = (networkId: string) => {
    if (!networkId) return null;
    const lower = networkId.toLowerCase();
    if (lower.includes('mtn')) return require('../../assets/images/networks/mtn.png');
    if (lower.includes('glo')) return require('../../assets/images/networks/glo.png');
    if (lower.includes('airtel')) return require('../../assets/images/networks/airtel.png');
    if (lower.includes('9mobile')) return require('../../assets/images/networks/9mobile.png');
    return null;
  };

  useEffect(() => {
    navigation.setOptions({
      title: mode === 'call_sub' ? 'Call Subscription' : 'Airtime',
    });
  }, [mode, navigation]);

  useEffect(() => {
    if (mode !== 'call_sub' || !network) {
      return;
    }

    let cancelled = false;
    setSelectedCallSubPlan(null);
    setSelectedCallSubType('');
    setIsFetchingCallSub(true);

    fetchCallSubPlansByNetwork(network)
      .then((plans) => {
        if (!cancelled) {
          setCallSubPlans(plans);
          const types = extractCallSubTypes(plans);
          setSelectedCallSubType(types[0] || '');
        }
      })
      .catch((err) => {
        console.log('Error fetching call sub plans', err);
        if (!cancelled) {
          setCallSubPlans([]);
          setSelectedCallSubType('');
        }
      })
      .finally(() => {
        if (!cancelled) {
          setIsFetchingCallSub(false);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [mode, network]);

  useEffect(() => {
    fetchNetworks();
  }, []);

  useEffect(() => {
    if (network) {
      fetchTypes();
    }
  }, [network]);

  useEffect(() => {
    if (phone.length >= 4 && networks.length > 0) {
      const cleanPhone = phone.replace(/\s+/g, '');
      const normalizedPhone = cleanPhone.startsWith('+234') ? '0' + cleanPhone.slice(4) : cleanPhone;

      if (normalizedPhone.length >= 4) {
        const p4 = normalizedPhone.substring(0, 4);
        const p5 = normalizedPhone.substring(0, 5);

        const matched = networks.find(n => n.prefix?.split('|').includes(p4) || n.prefix?.split('|').includes(p5));

        if (matched && matched.id !== network) {
          setNetwork(matched.id);
        }
      }
    }
  }, [phone, networks]);

  const fetchTypes = async () => {
    try {
      const res = await apiClient.get(`/get-airtime-type?network=${network}`);
      const data = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : [res.data];

      let matchingTypes = data.filter((d: any) => {
        const netName = (d.network || d.network_id || '').toLowerCase();
        const target = network.toLowerCase();
        return netName === target || netName.includes(target) || target.includes(netName) || !d.network;
      });

      setTypes(matchingTypes);

      if (matchingTypes.length > 0) {
        const vtu = matchingTypes.find((t: any) => (t.type || t.name || '').toLowerCase() === 'vtu');
        const selected = vtu || matchingTypes[0];
        handleSelectType(selected);
      }

    } catch (err) {
      console.log('Error fetching airtime types', err);
    }
  };

  const handleSelectType = (t: any) => {
    if (!t) return;
    if (t.type || t.name) setAirtimeType(t.type || t.name);
    const rateStr = t.discount ?? t.cashback ?? '2';
    const rate = parseFloat(String(rateStr).replace(/[^\d.]/g, '')) || 2;
    setDiscount(rate);
  };

  const fetchNetworks = async () => {
    try {
      const netRes = await apiClient.get('/get-airtime-networks');
      const nets = Array.isArray(netRes.data?.data) ? netRes.data.data :
        Array.isArray(netRes.data) ? netRes.data :
          ['MTN', 'GLO', 'AIRTEL', '9MOBILE'];

      setNetworks(nets.map((n: any) => ({
        id: n?.network || n?.id || n,
        name: n?.name || n?.network || n,
        color: n?.color || n?.network_color || null,
        prefix: n?.prefix || null
      })));

      if (nets.length > 0 && !network) setNetwork(typeof nets[0] === 'string' ? nets[0] : (nets[0].network || nets[0].id));
    } catch (err) {
      setNetworks(['MTN', 'GLO', 'AIRTEL', '9MOBILE'].map(n => ({ id: n, name: n })));
    } finally {
      setIsFetchingNet(false);
    }
  };

  const handleSelectCallSubPlan = (plan: CallSubPlan) => {
    const cleanPhone = phone.replace(/\s+/g, '');
    if (!/^\d{11}$/.test(cleanPhone)) {
      showAlert({
        title: 'Invalid Phone Number',
        message: 'Please enter a valid 11-digit phone number before selecting a plan.',
        type: 'warning',
      });
      return;
    }
    setSelectedCallSubPlan(plan);
    setShowPinModal(true);
  };

  const handlePurchase = async (pinValue?: string, onResult?: (success: boolean, message?: string) => void) => {
    const finalPin = pinValue || pin;
    if (!finalPin) {
      showAlert({ title: 'Error', message: 'Please enter your Transaction PIN.', type: 'warning' });
      return;
    }
    if (!network) {
      showAlert({ title: 'Error', message: 'Please select a network provider.', type: 'warning' });
      return;
    }

    const cleanPhone = phone.replace(/\s+/g, '');

    if (mode === 'call_sub') {
      if (!selectedCallSubPlan) {
        showAlert({ title: 'Error', message: 'Please select a call subscription plan.', type: 'warning' });
        return;
      }
      if (!/^\d{11}$/.test(cleanPhone)) {
        showAlert({ title: 'Invalid Phone Number', message: 'Please enter a valid 11-digit phone number.', type: 'warning' });
        return;
      }

      setIsLoading(true);
      try {
        const payload = {
          service: 'data',
          network: network,
          type: 'CALL_SUB',
          plan: selectedCallSubPlan.id,
          call_sub_id: selectedCallSubPlan.id,
          amount: selectedCallSubPlan.price,
          phone: cleanPhone,
          pin: finalPin,
        };

        const response = await apiClient.post('/purchase', payload);
        const apiData = response.data || {};
        const status = apiData.status?.toLowerCase();
        const isActuallySuccess = status === 'success' || status === 'completed' || status === 'processing';

        if (!isActuallySuccess) {
          setIsLoading(false);
          setPin('');
          const msg = apiData.message || 'Transaction could not be processed.';
          onResult?.(false, msg);
          showAlert({ title: 'Transaction Failed', message: msg, type: 'error' });
          return;
        }

        onResult?.(true, apiData.message);
        setIsLoading(false);
        setShowPinModal(false);

        router.push({
          pathname: '/pages/transaction-status',
          params: {
            ...apiData,
            status: apiData.status || 'success',
            message: apiData.message || `${selectedCallSubPlan.name} subscribed for ${cleanPhone}.`,
            amount: apiData.amount || selectedCallSubPlan.price,
            service: 'Call Subscription',
            phone: cleanPhone,
          },
        } as any);
      // Reset form after successful transaction
      setPhone('');
      setAmount('');
      setSelectedCallSubPlan(null);
      setPin('');
      setBeneficiaryName('');
      setShowNameInput(false);
      setIsDropdownVisible(false);
      } catch (err: any) {
        setIsLoading(false);
        setPin('');
        const errorData = err.response?.data || {};
        const msg = errorData.message || (err.message === 'Network Error' ? 'Network error. Please check your internet or check history to see if successful.' : 'An error occurred.');
        onResult?.(false, msg);
        showAlert({ title: 'Failed', message: msg, type: 'error' });
      }
      return;
    }

    setIsLoading(true);
    try {
      const payload = {
        network: network,
        type: airtimeType || "VTU",
        amount: parseInt(amount),
        phone: cleanPhone,
        pin: finalPin,
        service: "airtime"
      };

      const response = await apiClient.post('/purchase', payload);
      const apiData = response.data || {};
      const status = apiData.status?.toLowerCase();
      
      // If status is missing, it's a failure according to user requirements
      const isActuallySuccess = (status === 'success' || status === 'completed' || status === 'processing');

      if (!isActuallySuccess) {
        setIsLoading(false);
        setPin('');
        const msg = apiData.message || 'Transaction could not be processed.';
        onResult?.(false, msg);
        showAlert({ title: 'Transaction Failed', message: msg, type: 'error' });
        return;
      }

      onResult?.(true, apiData.message);

      setIsLoading(false);
      setShowPinModal(false);

      router.push({
        pathname: '/pages/transaction-status',
        params: {
          ...apiData,
          status: apiData.status || 'success',
          message: apiData.message || `₦${amount} Airtime sent to ${phone}.`,
          amount: apiData.amount || amount,
          service: apiData.service || 'Airtime',
          phone,
        }
      } as any);
      // Reset form after successful transaction
      setPhone('');
      setAmount('');
      setSelectedCallSubPlan(null);
      setPin('');
      setBeneficiaryName('');
      setShowNameInput(false);
      setIsDropdownVisible(false);

    } catch (err: any) {
      setIsLoading(false);
      setPin('');
      const errorData = err.response?.data || {};
      const msg = errorData.message || (err.message === 'Network Error' ? 'Network error. Please check your internet or check history to see if successful.' : 'An error occurred.');
      onResult?.(false, msg);
      showAlert({ title: 'Failed', message: msg, type: 'error' });
    }
  };

  const airtimeStyles = StyleSheet.create({
    container: { padding: 16, paddingBottom: 10 },
    ussdBox: { flexDirection: 'row', borderRadius: 8, overflow: 'hidden', marginBottom: 20, borderWidth: 1 },
    ussdLeft: { paddingVertical: 10, paddingHorizontal: 12, justifyContent: 'center', alignItems: 'center' },
    ussdLeftTop: { color: '#FFFFFF', fontWeight: '700', fontSize: 12, fontFamily: fonts.bold },
    ussdLeftBot: { color: '#FFE4E6', fontSize: 10, fontFamily: fonts.regular },
    ussdRight: { flex: 1, justifyContent: 'center', paddingHorizontal: 16 },
    ussdDialCode: { fontSize: 16, fontWeight: '800', letterSpacing: 0.5, fontFamily: fonts.extraBold },
    tabsRow: { flexDirection: 'row', marginBottom: 20, gap: 24, paddingVertical: 8 },
    typeTabBtn: { alignItems: 'center', position: 'relative' },
    typeTabTxt: { fontSize: 16, fontWeight: '600', fontFamily: fonts.bold },
    typeTabIndicator: { position: 'absolute', bottom: -8, width: 24, height: 3, borderRadius: 2 },
    inputContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, borderWidth: 1, borderRadius: 16, padding: 4 },
    networkSelector: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 6, borderRadius: 14, borderWidth: 1 },
    networkCircle: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center', marginRight: 4 },
    networkLetter: { color: '#FFF', fontSize: 16, fontWeight: '800', fontFamily: fonts.extraBold },
    phoneInput: { flex: 1, fontSize: 22, fontWeight: '700', marginLeft: 16, letterSpacing: 1, fontFamily: fonts.bold },
    doneBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, justifyContent: 'center', alignItems: 'center' },
    topUpLabel: { fontSize: 14, fontWeight: '600', marginBottom: 12, fontFamily: fonts.semiBold },
    pillsGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 10, marginBottom: 24 },
    amtPill: { width: '31%', borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, position: 'relative' },
    pillMainAmt: { fontSize: 14, fontWeight: '700', marginBottom: 2, fontFamily: fonts.bold },
    pillPayAmt: { fontSize: 11, fontWeight: '500', fontFamily: fonts.medium },
    hotBadge: { position: 'absolute', top: -8, right: -6, backgroundColor: '#F59E0B', paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4, transform: [{ rotate: '5deg' }] },
    hotBadgeTxt: { color: '#FFF', fontSize: 8, fontWeight: '800', fontFamily: fonts.extraBold },
    autoTopupPill: { width: '31%', borderRadius: 12, paddingVertical: 14, alignItems: 'center', borderWidth: 1, position: 'relative' },
    autoTopTitle: { fontSize: 13, fontWeight: '700', marginBottom: 2, fontFamily: fonts.bold },
    limitedBadge: { position: 'absolute', top: -8, right: -6, backgroundColor: '#EF4444', paddingHorizontal: 4, paddingVertical: 2, borderRadius: 4, transform: [{ rotate: '-5deg' }] },
    mainCard: { borderRadius: 24, padding: 20, shadowColor: '#000', shadowOpacity: 0.02, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2, marginBottom: 24 },
    customAmtWrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    currencySymbol: { fontSize: 18, fontWeight: '800', marginRight: 8, fontFamily: fonts.extraBold },
    customAmtInput: { flex: 1, fontSize: 16, fontWeight: '500', fontFamily: fonts.medium },
    payButton: { paddingHorizontal: 24, paddingVertical: 10, borderRadius: 20 },
    payButtonTxt: { color: '#FFFFFF', fontWeight: '700', fontSize: 14, fontFamily: fonts.bold },
    servicesLabel: { fontSize: 14, fontWeight: '700', marginBottom: 12, marginLeft: 4, fontFamily: fonts.bold },
    serviceItem: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 16, marginBottom: 8, shadowColor: '#000', shadowOpacity: 0.01, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
    serviceIconWrap: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
    serviceListTitle: { fontSize: 14, fontWeight: '600', marginBottom: 2, fontFamily: fonts.bold },
    serviceListSub: { fontSize: 12, fontFamily: fonts.regular },
    modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    networkSheet: { borderRadius: 24, padding: 20, width: '100%', maxWidth: 300 },
    sheetTitle: { fontSize: 16, fontWeight: '700', marginBottom: 16, fontFamily: fonts.extraBold },
    sheetItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1 },
    sheetItemTxt: { fontSize: 15, fontWeight: '600', marginLeft: 16, fontFamily: fonts.bold },
    modeSwitcher: {
      flexDirection: 'row',
      borderRadius: 14,
      padding: 4,
      marginBottom: 16,
      borderWidth: 1,
    },
    modeTab: {
      flex: 1,
      paddingVertical: 10,
      borderRadius: 10,
      alignItems: 'center',
      justifyContent: 'center',
    },
    modeTabTxt: {
      fontSize: 13,
      fontWeight: '700',
      fontFamily: fonts.bold,
    },
    callSubHeader: {
      marginBottom: 16,
    },
    callSubTitle: {
      fontSize: 20,
      fontWeight: '800',
      fontFamily: fonts.extraBold,
      marginBottom: 2,
    },
    callSubSubtitle: {
      fontSize: 13,
      fontFamily: fonts.regular,
    },
    callSubGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      gap: 10,
      marginBottom: 24,
    },
    callSubCard: {
      width: '48.5%',
      borderRadius: 16,
      padding: 14,
      borderWidth: 1,
      justifyContent: 'space-between',
      minHeight: 112,
    },
    callSubPlanName: {
      fontSize: 14,
      fontWeight: '700',
      fontFamily: fonts.bold,
      marginBottom: 8,
    },
    callSubMetaRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginTop: 'auto',
      gap: 6,
    },
    callSubValidityBadge: {
      paddingHorizontal: 8,
      paddingVertical: 3,
      borderRadius: 6,
    },
    callSubValidityTxt: {
      fontSize: 11,
      fontWeight: '700',
      fontFamily: fonts.semiBold,
    },
    callSubPrice: {
      fontSize: 16,
      fontWeight: '800',
      fontFamily: fonts.extraBold,
    },
    emptyPlansBox: {
      padding: 28,
      borderRadius: 16,
      alignItems: 'center',
      marginVertical: 12,
      borderWidth: 1,
    },
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={airtimeStyles.container} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        {hasCallSubPlans && !hideModeSwitcher && (
          <View style={[airtimeStyles.modeSwitcher, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
            <TouchableOpacity
              style={[
                airtimeStyles.modeTab,
                mode === 'airtime' && { backgroundColor: primary },
              ]}
              onPress={() => setMode('airtime')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  airtimeStyles.modeTabTxt,
                  { color: mode === 'airtime' ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                Airtime
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                airtimeStyles.modeTab,
                mode === 'call_sub' && { backgroundColor: primary },
              ]}
              onPress={() => setMode('call_sub')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  airtimeStyles.modeTabTxt,
                  { color: mode === 'call_sub' ? '#FFFFFF' : colors.textSecondary },
                ]}
              >
                Call Subscription
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {mode === 'call_sub' && (
          <View style={airtimeStyles.callSubHeader}>
            <Text style={[airtimeStyles.callSubTitle, { color: colors.textPrimary }]}>Call Subscription</Text>
            <Text style={[airtimeStyles.callSubSubtitle, { color: colors.textSecondary }]}>Subscribe to call bundles instantly</Text>
          </View>
        )}

        <ClipboardSuggestion onSelect={setPhone} type="phone" />

        <View style={[airtimeStyles.inputContainer, { backgroundColor: colors.inputBg, borderColor: colors.border, zIndex: 10, elevation: 10 }]}>
          <TouchableOpacity style={[airtimeStyles.networkSelector, { backgroundColor: colors.surface, borderColor: colors.border }]} onPress={() => setShowNetworkModal(true)}>
            <View style={[airtimeStyles.networkCircle, { backgroundColor: getNetworkColor(network || 'MTN'), overflow: 'hidden' }]}>
              {getNetworkLogo(network) ? (
                <Image source={getNetworkLogo(network)} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              ) : (
                <Text style={airtimeStyles.networkLetter}>{network ? network.charAt(0).toUpperCase() : 'N'}</Text>
              )}
            </View>
            <Ionicons name="caret-down" size={14} color={colors.textPrimary} />
          </TouchableOpacity>

          <TextInput
            style={[airtimeStyles.phoneInput, { color: colors.textPrimary }]}
            placeholder="090 0000 0000"
            placeholderTextColor={colors.textSecondary}
            keyboardType="phone-pad"
            maxLength={18}
            value={phone}
            onChangeText={(text) => {
              const normalized = normalizeNigerianPhone(text);
              setPhone(normalized);
              setIsDropdownVisible(normalized.length > 2);
            }}
            onFocus={() => setIsDropdownVisible(phone.length > 2)}
            onBlur={() => setTimeout(() => setIsDropdownVisible(false), 500)}
          />

          <BeneficiaryDropdown
            visible={isDropdownVisible}
            beneficiaries={beneficiaries}
            searchText={phone}
            onViewAll={() => setShowBeneficiaryModal(true)}
            onSelect={(b: Beneficiary) => {
              setPhone(b.phone);
              setIsDropdownVisible(false);
            }}
          />

          {!beneficiaries.some(b => b.phone === phone.replace(/\s+/g, '')) && phone.replace(/\s+/g, '').length === 11 && !showNameInput && (
            <TouchableOpacity
              style={{
                backgroundColor: primary,
                paddingHorizontal: 12,
                paddingVertical: 6,
                borderRadius: 8,
                marginRight: 8
              }}
              onPress={() => setShowNameInput(true)}
            >
              <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 12, fontFamily: fonts.bold }}>Save</Text>
            </TouchableOpacity>
          )}

          <ContactPickerButton onSelect={(num) => setPhone(num)} color={primary} />
        </View>

        {/* Beneficiary Name Input (Conditional) */}
        {showNameInput && (
          <View style={[airtimeStyles.inputContainer, { backgroundColor: colors.inputBg, borderColor: colors.border, marginTop: -8, marginBottom: 20 }]}>
            <View style={[airtimeStyles.networkCircle, { backgroundColor: primary + '15' }]}>
              <Ionicons name="person-add" size={16} color={primary} />
            </View>
            <TextInput
              style={[airtimeStyles.phoneInput, { color: colors.textPrimary, fontSize: 16 }]}
              placeholder="Beneficiary Name"
              placeholderTextColor={colors.textSecondary}
              value={beneficiaryName}
              onChangeText={setBeneficiaryName}
              autoFocus
            />
            <TouchableOpacity
              onPress={async () => {
                if (beneficiaryName) {
                  await addBeneficiary(beneficiaryName, phone);
                }
                setShowNameInput(false);
                setSaveBeneficiary(true);
              }}
              style={[airtimeStyles.doneBtn, { backgroundColor: primary }]}
            >
              <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 12, fontFamily: fonts.bold }}>Done</Text>
            </TouchableOpacity>
          </View>
        )}



        {beneficiaryName && !showNameInput && saveBeneficiary && (
          <Text style={{ color: isDarkMode ? '#FFFFFF' : primary, fontSize: 13, fontWeight: '700', marginTop: -16, marginBottom: 20, marginLeft: 4, fontFamily: fonts.bold }}>
            <Ionicons name="checkmark-circle" size={14} color={isDarkMode ? '#FFFFFF' : primary} /> Saving as: {beneficiaryName}
          </Text>
        )}

        {mode === 'call_sub' ? (
          <View style={{ marginTop: 8 }}>
            <Text style={[airtimeStyles.topUpLabel, { color: colors.textPrimary }]}>Select Call Plan</Text>
            {isFetchingCallSub ? (
              <ActivityIndicator color={primary} style={{ marginVertical: 32 }} />
            ) : callSubPlans.length > 0 ? (
              <>
                {callSubTypes.length > 0 && (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={{ gap: 8, paddingBottom: 14 }}
                  >
                    {callSubTypes.map((planType) => {
                      const active = selectedCallSubType === planType;
                      return (
                        <TouchableOpacity
                          key={planType}
                          onPress={() => {
                            setSelectedCallSubType(planType);
                            setSelectedCallSubPlan(null);
                          }}
                          activeOpacity={0.8}
                          style={{
                            paddingHorizontal: 14,
                            paddingVertical: 8,
                            borderRadius: 999,
                            borderWidth: 1,
                            borderColor: active ? primary : colors.border,
                            backgroundColor: active ? primary : colors.surface,
                          }}
                        >
                          <Text
                            style={{
                              fontSize: 13,
                              fontWeight: '700',
                              color: active ? '#FFFFFF' : colors.textPrimary,
                              fontFamily: fonts.bold,
                            }}
                          >
                            {planType}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                )}
                <View style={airtimeStyles.callSubGrid}>
                  {filteredCallSubPlans.map((plan) => {
                  const validityText = formatCallSubValidity(plan.days);
                  const isSelected = selectedCallSubPlan?.id === plan.id && showPinModal;
                  return (
                    <TouchableOpacity
                      key={String(plan.id)}
                      style={[
                        airtimeStyles.callSubCard,
                        { backgroundColor: colors.surface, borderColor: colors.border },
                        isSelected && { borderColor: primary, borderWidth: 1.5, backgroundColor: isDarkMode ? `${primary}20` : `${primary}10` },
                      ]}
                      onPress={() => handleSelectCallSubPlan(plan)}
                      activeOpacity={0.8}
                    >
                      <Text style={[airtimeStyles.callSubPlanName, { color: colors.textPrimary }]} numberOfLines={2}>
                        {plan.name}
                      </Text>
                      <View style={airtimeStyles.callSubMetaRow}>
                        <Text style={[airtimeStyles.callSubPrice, { color: isDarkMode ? '#FFFFFF' : primary }]}>
                          ₦{plan.price}
                        </Text>
                        {validityText ? (
                          <View style={[airtimeStyles.callSubValidityBadge, { backgroundColor: primary + '15' }]}>
                            <Text style={[airtimeStyles.callSubValidityTxt, { color: isDarkMode ? '#FFFFFF' : primary }]}>
                              {validityText}
                            </Text>
                          </View>
                        ) : null}
                      </View>
                    </TouchableOpacity>
                  );
                })}

                  </View>

                </>

                ) : (

                  <View style={[airtimeStyles.emptyPlansBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <View style={{ width: 56, height: 56, borderRadius: 28, backgroundColor: primary + '15', justifyContent: 'center', alignItems: 'center', marginBottom: 12 }}>
                  <Ionicons name="call-outline" size={28} color={primary} />
                </View>
                <Text style={{ fontSize: 14, fontWeight: '600', color: colors.textSecondary, textAlign: 'center', fontFamily: fonts.medium }}>
                  {`No call subscription plans available for ${network}.`}
                </Text>
              </View>
            )}
          </View>
        ) : (
          <>
            {/* USSD Wrapper */}
            <View style={[airtimeStyles.ussdBox, { borderColor: primary }]}>
              <View style={[airtimeStyles.ussdLeft, { backgroundColor: primary }]}>
                <Text style={airtimeStyles.ussdLeftTop}>Balance?</Text>
                <Text style={airtimeStyles.ussdLeftBot}>Dial code</Text>
              </View>
              <View style={[airtimeStyles.ussdRight, { backgroundColor: colors.surface }]}>
                <Text style={[airtimeStyles.ussdDialCode, { color: isDarkMode ? '#F87171' : '#E11D48' }]}>*310# <Text style={{ color: colors.textSecondary, fontWeight: '400', fontFamily: fonts.regular }}>OR</Text> **310*1#</Text>
              </View>
            </View>

            {types.length > 1 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={airtimeStyles.tabsRow}>
                {types.map((t, idx) => {
                  const tId = t.id || t.type || t.name || idx.toString();
                  const tName = t.name || t.type || 'VTU';
                  const isSelected = airtimeType === tName || airtimeType === t.type || airtimeType === t.name;
                  return (
                    <TouchableOpacity key={tId} onPress={() => handleSelectType(t)} style={airtimeStyles.typeTabBtn}>
                      <Text style={[airtimeStyles.typeTabTxt, { color: colors.textSecondary }, isSelected && { color: isDarkMode ? '#FFFFFF' : primary }]}>{tName.toUpperCase()}</Text>
                      {isSelected && <View style={[airtimeStyles.typeTabIndicator, { backgroundColor: isDarkMode ? '#FFFFFF' : primary }]} />}
                    </TouchableOpacity>
                  )
                })}
              </ScrollView>
            )}

            <Text style={airtimeStyles.topUpLabel}>Select Amount</Text>

            <View style={airtimeStyles.pillsGrid}>
              {baseAmounts.map((item, index) => (
                <TouchableOpacity
                  key={index}
                  style={[
                    airtimeStyles.amtPill,
                    { backgroundColor: colors.inputBg, borderColor: colors.border },
                    amount === item.amt && { borderColor: primary, backgroundColor: isDarkMode ? `${primary}20` : `${primary}10` }
                  ]}
                  onPress={() => setAmount(item.amt)}
                >
                  {item.badge ? <View style={airtimeStyles.hotBadge}><Text style={airtimeStyles.hotBadgeTxt}>{item.badge}</Text></View> : null}
                  <Text style={[airtimeStyles.pillMainAmt, { color: colors.textPrimary }, amount === item.amt && { color: primary }]}>₦<Text style={{ fontSize: 22, fontFamily: fonts.extraBold }}>{item.amt}</Text></Text>
                  {parseFloat(getCashbackAmount(item.amt)) > 0 && (
                    <Text style={[airtimeStyles.pillPayAmt, { color: '#059669', fontWeight: '800' }]}>₦{getCashbackAmount(item.amt)} Cashback</Text>
                  )}
                </TouchableOpacity>
              ))}

              <TouchableOpacity style={[airtimeStyles.autoTopupPill, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
                <View style={airtimeStyles.limitedBadge}><Text style={airtimeStyles.hotBadgeTxt}>Limited</Text></View>
                <Text style={[airtimeStyles.autoTopTitle, { color: isDarkMode ? '#FFFFFF' : primary }]}>Auto Top-up</Text>
                <Text style={[airtimeStyles.pillPayAmt, { color: isDarkMode ? colors.textSecondary : primary, fontFamily: fonts.medium }]}><Text style={{ textDecorationLine: 'line-through' }}>₦0</Text> Buy ₦200</Text>
              </TouchableOpacity>
            </View>

            {/* Custom Amount Field (Wrapped in Card) */}
            <View style={[airtimeStyles.mainCard, { backgroundColor: colors.surface, marginTop: 8, paddingHorizontal: 16, paddingVertical: 12 }]}>
              <View style={airtimeStyles.customAmtWrap}>
                <Text style={[airtimeStyles.currencySymbol, { color: colors.textPrimary }]}>₦</Text>
                <TextInput
                  style={[airtimeStyles.customAmtInput, { color: colors.textPrimary }]}
                  placeholder="50-50,000"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="numeric"
                  value={amount}
                  onChangeText={setAmount}
                />
                <TouchableOpacity
                  style={[airtimeStyles.payButton, { backgroundColor: primary }, (!amount || phone.length < 10) && { backgroundColor: isDarkMode ? '#1E293B' : `${primary}20` }]}
                  onPress={() => setShowPinModal(true)}
                  disabled={!amount || phone.length < 10}
                >
                  <Text style={airtimeStyles.payButtonTxt}>Pay</Text>
                </TouchableOpacity>
              </View>
            </View>

            <View style={{ height: 16 }} />

            {/* Extra Services List */}
            <Text style={airtimeStyles.servicesLabel}>Airtime Services</Text>

            <TouchableOpacity
              style={[airtimeStyles.serviceItem, { backgroundColor: colors.surface }]}
              onPress={() => router.push({
                pathname: '/services/scheduler',
                params: { service: 'Airtime', network, amount, phone }
              })}
            >
              <View style={[airtimeStyles.serviceIconWrap, { backgroundColor: primary + '15' }]}>
                <Ionicons name="calendar" size={20} color={primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[airtimeStyles.serviceListTitle, { color: colors.textPrimary }]}>Schedule Top-up</Text>
                <Text style={[airtimeStyles.serviceListSub, { color: colors.textSecondary }]}>Auto-send airtime on a schedule</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </TouchableOpacity>

            <TouchableOpacity
              style={[airtimeStyles.serviceItem, { backgroundColor: colors.surface }]}
              onPress={() => router.push({
                pathname: '/services/bulk',
                params: { service: 'Airtime', network, amount, phone }
              })}
            >
              <View style={[airtimeStyles.serviceIconWrap, { backgroundColor: '#10B98115' }]}>
                <Ionicons name="layers" size={20} color="#10B981" />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={[airtimeStyles.serviceListTitle, { color: colors.textPrimary }]}>Bulk Purchase</Text>
                <Text style={[airtimeStyles.serviceListSub, { color: colors.textSecondary }]}>Send to multiple contacts at once</Text>
              </View>
              <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
            </TouchableOpacity>
          </>
        )}


        {/* Network Selection Sheet */}
        <Modal visible={showNetworkModal} animationType="fade" transparent>
          <TouchableOpacity style={airtimeStyles.modalBg} onPress={() => setShowNetworkModal(false)} activeOpacity={1}>
            <View style={[airtimeStyles.networkSheet, { backgroundColor: colors.surface }]}>
              <Text style={[airtimeStyles.sheetTitle, { color: colors.textPrimary }]}>Select Network</Text>
              {isFetchingNet ? <ActivityIndicator color={primary} /> : networks.map(net => (
                <TouchableOpacity
                  key={net.id}
                  style={[airtimeStyles.sheetItem, { borderBottomColor: colors.border }]}
                  onPress={() => { setNetwork(net.id); setShowNetworkModal(false); }}
                >
                  <View style={[airtimeStyles.networkCircle, { backgroundColor: getNetworkColor(net.name), overflow: 'hidden' }]}>
                    {getNetworkLogo(net.name) ? (
                      <Image source={getNetworkLogo(net.name)} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                    ) : (
                      <Text style={airtimeStyles.networkLetter}>{net.name.charAt(0)}</Text>
                    )}
                  </View>
                  <Text style={[airtimeStyles.sheetItemTxt, { color: colors.textPrimary }]}>{net.name}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </TouchableOpacity>
        </Modal>

        {/* Universal Transaction Modal */}
        <TransactionModal
          visible={showPinModal}
          onClose={() => setShowPinModal(false)}
          onConfirm={(pinValue, onResult) => {
            setPin(pinValue);
            setTimeout(() => handlePurchase(pinValue, onResult), 100);
          }}
          isLoading={isLoading}
          title={mode === 'call_sub' ? 'Confirm Call Subscription' : 'Confirm Transaction'}
          amount={
            mode === 'call_sub'
              ? String(selectedCallSubPlan?.price ?? '0').replace(/,/g, '')
              : getPayAmount(amount) || amount
          }
          details={
            mode === 'call_sub'
              ? [
                  { label: 'Recipient', value: phone.replace(/\s+/g, '') || phone },
                  { label: 'Network', value: network },
                  { label: 'Plan', value: selectedCallSubPlan?.name },
                  ...(formatCallSubValidity(selectedCallSubPlan?.days)
                    ? [{ label: 'Validity', value: formatCallSubValidity(selectedCallSubPlan?.days) }]
                    : []),
                  { label: 'Price', value: selectedCallSubPlan ? `₦${selectedCallSubPlan.price}` : undefined },
                ]
              : [
                  { label: 'Service', value: 'Airtime' },
                  { label: 'Phone Number', value: phone },
                  { label: 'Airtime Value', value: `₦${Number(amount || 0).toLocaleString()}` },
                  { label: 'You Pay', value: `₦${Number(getPayAmount(amount) || amount || 0).toLocaleString()}` },
                ]
          }
        />

        <BeneficiaryManageModal
          visible={showBeneficiaryModal}
          onClose={() => setShowBeneficiaryModal(false)}
          beneficiaries={beneficiaries}
          isLoading={isFetchingBen}
          onDelete={deleteBeneficiary}
          onSelect={(b: Beneficiary) => setPhone(b.phone)}
        />


      </ScrollView>
    </View>
  );
}
