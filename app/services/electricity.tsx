import { normalizeNigerianPhone } from '../../utils/phone';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Platform, StatusBar, ScrollView, ActivityIndicator, Alert, Modal, Switch, Image,
  DeviceEventEmitter,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import apiClient from '../../api/client';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';
import TransactionModal from '../../components/TransactionModal';
import ClipboardSuggestion from '../../components/ClipboardSuggestion';
import ContactPickerButton from '../../components/ContactPickerButton';
import { useBeneficiaries } from '../../hooks/useBeneficiaries';
import { BeneficiaryDropdown, BeneficiaryManageModal, Beneficiary } from '../../components/BeneficiaryComponents';
import { useAlertStore } from '../../store/useAlertStore';

const BILLER_LOGOS: { [key: string]: any } = {
  ikeja: require('../../assets/images/electricity/ikeja.jpg'),
  eko: require('../../assets/images/electricity/eko.jpg'),
  ibadan: require('../../assets/images/electricity/ibadan.jpg'),
  abuja: require('../../assets/images/electricity/abuja.jpg'),
  phdc: require('../../assets/images/electricity/phdc.jpg'),
  kaduna: require('../../assets/images/electricity/kaduna.jpg'),
  jos: require('../../assets/images/electricity/jos.jpg'),
  enugu: require('../../assets/images/electricity/enugu.jpg'),
  benin: require('../../assets/images/electricity/benin.jpg'),
  yola: require('../../assets/images/electricity/yola.jpg'),
  aba: require('../../assets/images/electricity/aba.jpg'),
  kano: require('../../assets/images/electricity/kano.jpg'),
};

const getBillerLogo = (name: string): any => {
  const n = name.toLowerCase();
  if (n.includes('ikeja')) return BILLER_LOGOS.ikeja;
  if (n.includes('eko')) return BILLER_LOGOS.eko;
  if (n.includes('ibadan')) return BILLER_LOGOS.ibadan;
  if (n.includes('abuja')) return BILLER_LOGOS.abuja;
  if (n.includes('port harcourt') || n.includes('ph')) return BILLER_LOGOS.phdc;
  if (n.includes('kaduna')) return BILLER_LOGOS.kaduna;
  if (n.includes('jos')) return BILLER_LOGOS.jos;
  if (n.includes('enugu')) return BILLER_LOGOS.enugu;
  if (n.includes('benin')) return BILLER_LOGOS.benin;
  if (n.includes('yola')) return BILLER_LOGOS.yola;
  if (n.includes('aba')) return BILLER_LOGOS.aba;
  if (n.includes('kano')) return BILLER_LOGOS.kano;
  return null;
};


type Biller = { id: string, name: string, color?: string, logo?: any, discount?: number, minAmount?: number };

const getBillerColor = (name: string): string => {
  const n = name.toLowerCase();
  if (n.includes('ikeja')) return '#EF4444';
  if (n.includes('eko')) return '#10B981';
  if (n.includes('kano')) return '#F59E0B';
  if (n.includes('port harcourt') || n.includes('portharcourt')) return '#8B5CF6';
  if (n.includes('jos')) return '#EC4899';
  if (n.includes('ibadan')) return '#F97316';
  if (n.includes('kaduna')) return '#14B8A6';
  if (n.includes('abuja')) return '#3B82F6';
  if (n.includes('enugu')) return '#6366F1';
  if (n.includes('benin')) return '#84CC16';
  if (n.includes('yola')) return '#8B5CF6';
  if (n.includes('aba')) return '#06B6D4';
  return '#6B7280';
};

const BASE_AMOUNTS = ['500', '2000', '5000', '10000', '15000', '20000'];

export default function ElectricityScreen() {
  const router = useRouter();
  const { primary, accent, isDarkMode, getColors, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const colors = getColors();

  const { user } = useAuthStore();
  const { showAlert } = useAlertStore();
  const { beneficiaries, isLoading: isFetchingBen, addBeneficiary, deleteBeneficiary } = useBeneficiaries('electricity');

  const [biller, setBiller] = useState('');
  const [meter, setMeter] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('REPEAT_TRANSACTION_PREFILL', (payload: any) => {
      const svc = String(payload?.service || '').toLowerCase();
      if (payload?.phone && (!svc || svc.includes('electric'))) {
        setPhone(String(payload.phone));
      }
    });
    return () => sub.remove();
  }, []);
  const [meterType, setMeterType] = useState<'prepaid' | 'postpaid'>('prepaid');
  const [amount, setAmount] = useState('2000');
  const [pin, setPin] = useState('');

  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [showNameInput, setShowNameInput] = useState(false);
  const [showBeneficiaryModal, setShowBeneficiaryModal] = useState(false);
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);

  const isBeneficiary = beneficiaries.some(b => b.phone === meter.replace(/\s+/g, ''));
  const isUserPhone = user?.phone === meter.replace(/\s+/g, '');

  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingBillers, setIsFetchingBillers] = useState(true);
  const [billers, setBillers] = useState<Biller[]>([]);
  const [isVerifying, setIsVerifying] = useState(false);
  const [customerName, setCustomerName] = useState<string | null>(null);
  const [customerAddress, setCustomerAddress] = useState<string | null>(null);
  const [hasVerified, setHasVerified] = useState(false);

  const [showBillerModal, setShowBillerModal] = useState(false);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);

  const selectedBiller = billers.find(b => b.id === biller) || billers[0];

  const getCashbackAmount = (amt: string) => {
    const a = parseFloat(amt) || 0;
    const d = selectedBiller?.discount || 0;
    const cashback = a * (d / 100);
    return cashback.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: 0 });
  };

  useEffect(() => {
    fetchBillers();
  }, []);

  const fetchBillers = async () => {
    try {
      const res = await apiClient.get('/get-electricity');
      const data = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : [];
      const parsed = data
        .filter((b: any) => b.status === 'On' || b.status === 'on')
        .map((b: any) => ({
          id: b.id,
          name: b.name,
          color: getBillerColor(b.name),
          logo: getBillerLogo(b.name),
          discount: parseFloat(b.smartdiscount) || 0,
          minAmount: parseFloat(b.minAmount) || 1000
        }));
      setBillers(parsed);
      if (parsed.length > 0 && !biller) {
        const ibadan = parsed.find((b: Biller) => b.name.toLowerCase().includes('ibadan'));
        setBiller(ibadan ? ibadan.id : parsed[0].id);
      }
    } catch (err) {
      const defaultBillers = [
        { id: '1', name: 'Ikeja Electric', color: '#EF4444', discount: 0.20, minAmount: 1000 },
        { id: '2', name: 'Eko Electric', color: '#10B981', discount: 0.20, minAmount: 1000 },
        { id: '6', name: 'Ibadan Electric', color: '#F97316', discount: 0.20, minAmount: 2000 },
        { id: '8', name: 'Abuja Electric', color: '#3B82F6', discount: 0.20, minAmount: 1000 },
        { id: '4', name: 'Port Harcourt Electric', color: '#8B5CF6', discount: 0.20, minAmount: 1000 },
        { id: '7', name: 'Kaduna Electric', color: '#14B8A6', discount: 0.20, minAmount: 1000 },
        { id: '5', name: 'Jos Electric', color: '#EC4899', discount: 0.15, minAmount: 1000 },
        { id: '9', name: 'Enugu Electric', color: '#6366F1', discount: 0.20, minAmount: 1000 },
        { id: '10', name: 'Benin Electric', color: '#84CC16', discount: 0.20, minAmount: 1000 },
        { id: '11', name: 'Yola Electric', color: '#8B5CF6', discount: 0.20, minAmount: 1000 },
        { id: '12', name: 'Aba Electric', color: '#06B6D4', discount: 0.50, minAmount: 1000 },
        { id: '3', name: 'Kano Electric', color: '#F59E0B', discount: 0.20, minAmount: 1000 },
      ];
      setBillers(defaultBillers);
      if (!biller) setBiller('6');
    } finally {
      setIsFetchingBillers(false);
    }
  };

  const verifyMeter = async (num: string) => {
    if (num.length >= 10 && biller) {
      setIsVerifying(true);
      setHasVerified(true);
      setCustomerName(null);
      setCustomerAddress(null);
      try {
        const res = await apiClient.post('/validate-electricity', {
          provider: biller,
          type: meterType,
          meter: num
        });
        setCustomerName(
          res.data?.data?.Customer_Name ||
          res.data?.data?.name ||
          res.data?.name ||
          'NAME VERIFIED'
        );
        const findAddress = (obj: any): string | null => {
          if (!obj || typeof obj !== 'object') return null;
          for (const k of Object.keys(obj)) {
            const v = obj[k];
            if (/address/i.test(k) && typeof v === 'string' && v.trim()) return v.trim();
          }
          for (const k of Object.keys(obj)) {
            if (obj[k] && typeof obj[k] === 'object') {
              const found = findAddress(obj[k]);
              if (found) return found;
            }
          }
          return null;
        };
        setCustomerAddress(findAddress(res.data));
      } catch (err: any) {
        setCustomerName(null);
        setCustomerAddress(null);
      } finally {
        setIsVerifying(false);
      }
    } else {
      setCustomerName(null);
      setCustomerAddress(null);
      setHasVerified(false);
    }
  };

  const handlePurchase = async (pinValue?: string, onResult?: (success: boolean, message?: string) => void) => {
    const finalPin = pinValue || pin;
    if (!finalPin) return;
    setIsLoading(true);
    try {
      const payload = {
        provider: biller,
        type: meterType,
        meter: meter,
        amount: parseFloat(amount),
        pin: finalPin,
        phone: phone,
        service: "electricity"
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
          message: apiData.message || `₦${amount} Electricity token purchased successfully for ${meter}.`,
          amount: apiData.amount || amount,
          service: apiData.service || 'Electricity',
          phone,
          customer_name: apiData.customer_name || apiData.customerName || apiData.Customer_Name || customerName || '',
          customer_address: apiData.customer_address || apiData.address || apiData.Customer_Address || customerAddress || '',
        }
      } as any);
      // Reset form after successful transaction
      setMeter('');
      setPhone('');
      setAmount('');
      setCustomerName(null);
      setCustomerAddress(null);
      setHasVerified(false);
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

  const dashboardStyles = StyleSheet.create({
    container: { padding: 16, paddingBottom: 40 },
    providerCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 18, marginBottom: 16 },
    providerInfo: { flexDirection: 'row', alignItems: 'center' },
    logoWrap: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
    providerName: { fontSize: 17, fontWeight: '800', fontFamily: fonts.bold },
    providerSub: { fontSize: 12, marginTop: 2, fontFamily: fonts.regular },
    sectionCard: { padding: 20, borderRadius: 24, marginBottom: 16 },
    label: { fontSize: 13, fontWeight: '700', fontFamily: fonts.semiBold },
    selectorRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 8 },
    selectedValue: { fontSize: 20, fontWeight: '900', fontFamily: fonts.extraBold },
    divider: { height: 1.5, opacity: 0.5 },
    inputRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    mainInput: { flex: 1, fontSize: 24, fontWeight: '900', letterSpacing: 1, fontFamily: fonts.extraBold },
    contactBtn: { width: 32, height: 32, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    verifyBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
    verifyText: { fontSize: 12, fontWeight: '600', fontFamily: fonts.medium },
    verifiedBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, padding: 12, borderRadius: 12 },
    verifiedName: { fontSize: 13, fontWeight: '800', letterSpacing: 0.5, fontFamily: fonts.bold },

    labelBold: { fontSize: 18, fontWeight: '800', marginBottom: 12, fontFamily: fonts.extraBold },
    mainCard: { borderRadius: 24, padding: 20, shadowColor: '#000', shadowOpacity: 0.02, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2, marginBottom: 24 },

    amountGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginBottom: 12, justifyContent: 'flex-start' },
    amountItem: { width: '31%', paddingVertical: 14, borderRadius: 16, alignItems: 'center', borderWidth: 1.5, marginBottom: 4 },
    gridAmt: { fontSize: 16, fontWeight: '900', marginBottom: 2, fontFamily: fonts.extraBold },
    gridPay: { fontSize: 10, fontWeight: '600', fontFamily: fonts.bold },
    customAmtWrap: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, height: 64, paddingHorizontal: 16 },
    currencySymbol: { fontSize: 22, fontWeight: '900', marginRight: 12, fontFamily: fonts.extraBold },
    customAmtInput: { flex: 1, fontSize: 22, fontWeight: '800', fontFamily: fonts.bold },
    inlinePayBtn: { marginLeft: 12 },
    payBtn: { paddingHorizontal: 24, paddingVertical: 12, borderRadius: 12, alignItems: 'center' },
    payBtnText: { color: '#FFF', fontSize: 14, fontWeight: '800', fontFamily: fonts.bold },

    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalContent: { borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, maxHeight: '80%' },
    modalTitle: { fontSize: 20, fontWeight: '900', marginBottom: 24, textAlign: 'center', fontFamily: fonts.extraBold },
    modalItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1 },
    modalIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
    modalItemText: { flex: 1, fontSize: 16, fontWeight: '700', fontFamily: fonts.bold },
    logoImage: { width: '80%', height: '80%' },
    modalLogoImage: { width: '80%', height: '80%' }
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={dashboardStyles.container} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        <ClipboardSuggestion 
          onSelect={(val) => {
            setMeter(val);
            verifyMeter(val);
          }} 
          type="meter" 
        />

        {/* Provider Selection Card */}
        <TouchableOpacity
          style={[dashboardStyles.providerCard, { backgroundColor: colors.surface }]}
          onPress={() => setShowBillerModal(true)}
        >
          {isFetchingBillers ? (
            <ActivityIndicator color={primary} size="small" />
          ) : (
            <View style={dashboardStyles.providerInfo}>
              <View style={[dashboardStyles.logoWrap, { backgroundColor: isDarkMode ? colors.border : '#F8FAFC', overflow: 'hidden' }]}>
                {selectedBiller?.logo ? (
                  <Image source={selectedBiller.logo} style={dashboardStyles.logoImage} resizeMode="contain" />
                ) : (
                  <Ionicons name="flash" size={20} color={selectedBiller?.color || primary} />
                )}
              </View>
              <View>
                <Text style={[dashboardStyles.providerName, { color: colors.textPrimary }]}>{selectedBiller?.name}</Text>
                <Text style={[dashboardStyles.providerSub, { color: colors.textSecondary }]}>
                  Discount: {selectedBiller?.discount || 0}%
                </Text>
              </View>
            </View>
          )}
          <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
        </TouchableOpacity>

        {/* Payment Item Selection */}
        <View style={[dashboardStyles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text style={[dashboardStyles.label, { color: colors.textSecondary }]}>Meter Type</Text>
          <TouchableOpacity
            style={dashboardStyles.selectorRow}
            onPress={() => setShowTypeModal(true)}
          >
            <Text style={[dashboardStyles.selectedValue, { color: colors.textPrimary }]}>
              {meterType === 'prepaid' ? 'Prepaid Token' : 'Postpaid Bill'}
            </Text>
            <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={[dashboardStyles.divider, { backgroundColor: colors.border, marginVertical: 16 }]} />

          <Text style={[dashboardStyles.label, { color: colors.textSecondary }]}>Meter / Account Number</Text>
          <View style={[dashboardStyles.inputRow, { zIndex: 10, elevation: 10 }]}>
            <TextInput
              style={[dashboardStyles.mainInput, { color: colors.textPrimary }]}
              placeholder="0000 0000 000"
              placeholderTextColor={colors.textSecondary}
              value={meter}
              onChangeText={(text) => {
                setMeter(text);
                setIsDropdownVisible(text.length > 2);
                if (text.length >= 10) verifyMeter(text);
                else setCustomerName(null);
              }}
              onFocus={() => setIsDropdownVisible(meter.length > 2)}
              onBlur={() => setTimeout(() => setIsDropdownVisible(false), 500)}
              keyboardType="numeric"
            />

            {!beneficiaries.some(b => b.phone === meter.replace(/\s+/g, '')) && !isUserPhone && meter.replace(/\s+/g, '').length >= 10 && !showNameInput && (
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

            <View style={dashboardStyles.contactBtn}>
              <ContactPickerButton
                onSelect={(num) => {
                  setMeter(num);
                  if (num.length >= 10) verifyMeter(num);
                }}
                color={primary}
              />
            </View>

            <BeneficiaryDropdown
              visible={isDropdownVisible}
              beneficiaries={beneficiaries}
              searchText={meter}
              onViewAll={() => setShowBeneficiaryModal(true)}
              onSelect={(b: Beneficiary) => {
                setMeter(b.phone);
                setIsDropdownVisible(false);
                verifyMeter(b.phone);
              }}
            />
          </View>

          {showNameInput && (
            <View style={[dashboardStyles.inputRow, { marginTop: 12, borderTopWidth: 1, borderTopColor: colors.border, paddingTop: 12 }]}>
              <Ionicons name="person-add" size={18} color={primary} style={{ marginRight: 12 }} />
              <TextInput
                style={[dashboardStyles.mainInput, { color: colors.textPrimary, fontSize: 16 }]}
                placeholder="Beneficiary Name"
                placeholderTextColor={colors.textSecondary}
                value={beneficiaryName}
                onChangeText={setBeneficiaryName}
                autoFocus
              />
              <TouchableOpacity
                onPress={async () => {
                  if (beneficiaryName) {
                    await addBeneficiary(beneficiaryName, meter);
                  }
                  setShowNameInput(false);
                }}
                style={{ backgroundColor: primary, paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 }}
              >
                <Text style={{ color: '#FFF', fontWeight: '800', fontSize: 12, fontFamily: fonts.bold }}>Done</Text>
              </TouchableOpacity>
            </View>
          )}

          {beneficiaryName && !showNameInput && (
            <Text style={{ color: isDarkMode ? '#FFFFFF' : primary, fontSize: 13, fontWeight: '700', marginTop: 12, marginLeft: 4, fontFamily: fonts.bold }}>
              <Ionicons name="checkmark-circle" size={14} color={isDarkMode ? '#FFFFFF' : primary} /> Saving as: {beneficiaryName}
            </Text>
          )}

          {/* Verification Status */}
          {isVerifying ? (
            <View style={dashboardStyles.verifyBox}>
              <ActivityIndicator color={primary} size="small" />
              <Text style={[dashboardStyles.verifyText, { color: colors.textSecondary }]}>Verifying meter...</Text>
            </View>
          ) : (hasVerified && meter.length >= 10) ? (
            <View style={[dashboardStyles.verifiedBox, { backgroundColor: customerName ? primary + '10' : '#EF444410', justifyContent: 'space-between' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <Ionicons
                  name={customerName ? "checkmark-circle" : "alert-circle"}
                  size={18}
                  color={customerName ? primary : '#EF4444'}
                />
                <View style={{ flex: 1 }}>
                  <Text style={[dashboardStyles.verifiedName, { color: customerName ? colors.textPrimary : '#EF4444' }]} numberOfLines={1}>
                    {customerName || "Verification Failed"}
                  </Text>
                  {customerName && customerAddress ? (
                    <Text style={{ fontSize: 12, marginTop: 2, color: colors.textSecondary, fontFamily: fonts.medium }} numberOfLines={2}>
                      {customerAddress}
                    </Text>
                  ) : null}
                </View>
              </View>
              <TouchableOpacity onPress={() => verifyMeter(meter)} style={{ marginLeft: 8 }}>
                <Ionicons name="refresh-circle" size={24} color={customerName ? primary : '#EF4444'} />
              </TouchableOpacity>
            </View>
          ) : null}

          <View style={[dashboardStyles.divider, { backgroundColor: colors.border, marginVertical: 16 }]} />

          <Text style={[dashboardStyles.label, { color: colors.textSecondary }]}>Phone Number</Text>
          <View style={dashboardStyles.inputRow}>
            <TextInput
              style={[dashboardStyles.mainInput, { color: colors.textPrimary, fontSize: 18 }]}
              placeholder="080 0000 0000"
              placeholderTextColor={colors.textSecondary}
              value={phone}
              onChangeText={(text) => setPhone(normalizeNigerianPhone(text))}
              keyboardType="phone-pad"
              maxLength={18}
            />
            <ContactPickerButton onSelect={(num) => setPhone(num)} color={primary} />
          </View>
        </View>

        {/* Amount Selection Grid */}
        <Text style={[dashboardStyles.labelBold, { color: colors.textPrimary, marginBottom: 12 }]}>Select Amount</Text>
        <View style={dashboardStyles.amountGrid}>
          {BASE_AMOUNTS.map((val, idx) => (
            <TouchableOpacity
              key={idx}
              style={[
                dashboardStyles.amountItem,
                { backgroundColor: colors.inputBg, borderColor: colors.border },
                amount === val && { borderColor: primary, borderWidth: 2, backgroundColor: primary + '08' }
              ]}
              onPress={() => setAmount(val)}
            >
              <Text style={[dashboardStyles.gridAmt, { color: colors.textPrimary }]}>₦{val}</Text>
              <Text style={[dashboardStyles.gridPay, { color: '#059669', fontWeight: '800' }]}>₦{getCashbackAmount(val)} Cashback</Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Custom Amount (Wrapped in Card) */}
        <View style={[dashboardStyles.mainCard, { backgroundColor: colors.surface, marginTop: 12, paddingVertical: 12 }]}>
          <View style={[dashboardStyles.customAmtWrap, { backgroundColor: colors.inputBg, borderColor: colors.border, borderWidth: 1 }]}>
            <Text style={[dashboardStyles.currencySymbol, { color: colors.textPrimary }]}>₦</Text>
            <TextInput
              style={[dashboardStyles.customAmtInput, { color: colors.textPrimary }]}
              placeholder="500 - 50,000"
              placeholderTextColor={colors.textSecondary}
              keyboardType="numeric"
              value={amount}
              onChangeText={setAmount}
            />
            <TouchableOpacity
              onPress={() => setShowPinModal(true)}
              disabled={!amount || !meter || !customerName || !phone}
              style={dashboardStyles.inlinePayBtn}
            >
              <LinearGradient
                colors={(!amount || !meter || !customerName || !phone) ? [colors.border, colors.border] : [primary, primary]}
                style={dashboardStyles.payBtn}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Text style={dashboardStyles.payBtnText}>
                  Pay Now
                </Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </View>

        <TransactionModal
          visible={showPinModal}
          onClose={() => setShowPinModal(false)}
          onConfirm={handlePurchase}
          isLoading={isLoading}
          amount={amount}
          title="Confirm Purchase"
          details={[
            { label: 'Service', value: 'Electricity' },
            { label: 'Provider', value: selectedBiller?.name },
            { label: 'Meter Type', value: meterType },
            { label: 'Meter Number', value: meter },
            { label: 'Customer Name', value: customerName },
            { label: 'Customer Address', value: customerAddress },
            { label: 'Amount', value: `₦${Number(amount || 0).toLocaleString()}` },
          ]}
        />

        {/* Biller Modal */}
        <Modal visible={showBillerModal} transparent animationType="fade">
          <TouchableOpacity
            style={dashboardStyles.modalOverlay}
            activeOpacity={1}
            onPress={() => setShowBillerModal(false)}
          >
            <View style={[dashboardStyles.modalContent, { backgroundColor: colors.surface }]}>
              <Text style={[dashboardStyles.modalTitle, { color: colors.textPrimary }]}>Select Provider</Text>
              <ScrollView>
                {billers.map((item) => (
                  <TouchableOpacity
                    key={item.id}
                    style={[dashboardStyles.modalItem, { borderBottomColor: colors.border }]}
                    onPress={() => { setBiller(item.id); setShowBillerModal(false); setCustomerName(null); if (meter.length >= 10) verifyMeter(meter); }}
                  >
                    <View style={[dashboardStyles.modalIcon, { backgroundColor: isDarkMode ? colors.border : '#F8FAFC', overflow: 'hidden' }]}>
                      {item.logo ? (
                        <Image source={item.logo} style={dashboardStyles.modalLogoImage} resizeMode="contain" />
                      ) : (
                        <Ionicons name="flash" size={18} color={item.color || primary} />
                      )}
                    </View>
                    <Text style={[dashboardStyles.modalItemText, { color: colors.textPrimary }]}>{item.name}</Text>
                    {biller === item.id && <Ionicons name="checkmark-circle" size={20} color={primary} />}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            </View>
          </TouchableOpacity>
        </Modal>

        {/* Meter Type Modal */}
        <Modal visible={showTypeModal} transparent animationType="fade">
          <TouchableOpacity
            style={dashboardStyles.modalOverlay}
            activeOpacity={1}
            onPress={() => setShowTypeModal(false)}
          >
            <View style={[dashboardStyles.modalContent, { backgroundColor: colors.surface, paddingBottom: 32 }]}>
              <Text style={[dashboardStyles.modalTitle, { color: colors.textPrimary }]}>Select Meter Type</Text>
              <TouchableOpacity
                style={[dashboardStyles.modalItem, { borderBottomColor: colors.border }]}
                onPress={() => { setMeterType('prepaid'); setShowTypeModal(false); setCustomerName(null); if (meter.length >= 10) verifyMeter(meter); }}
              >
                <View style={[dashboardStyles.modalIcon, { backgroundColor: primary + '20' }]}>
                  <Ionicons name="timer-outline" size={18} color={primary} />
                </View>
                <Text style={[dashboardStyles.modalItemText, { color: colors.textPrimary }]}>Prepaid Token</Text>
                {meterType === 'prepaid' && <Ionicons name="checkmark-circle" size={20} color={primary} />}
              </TouchableOpacity>
              <TouchableOpacity
                style={dashboardStyles.modalItem}
                onPress={() => { setMeterType('postpaid'); setShowTypeModal(false); setCustomerName(null); if (meter.length >= 10) verifyMeter(meter); }}
              >
                <View style={[dashboardStyles.modalIcon, { backgroundColor: accent + '20' }]}>
                  <Ionicons name="document-text-outline" size={18} color={accent} />
                </View>
                <Text style={[dashboardStyles.modalItemText, { color: colors.textPrimary }]}>Postpaid Bill</Text>
                {meterType === 'postpaid' && <Ionicons name="checkmark-circle" size={20} color={primary} />}
              </TouchableOpacity>
            </View>
          </TouchableOpacity>
        </Modal>

        <BeneficiaryManageModal
          visible={showBeneficiaryModal}
          onClose={() => setShowBeneficiaryModal(false)}
          beneficiaries={beneficiaries}
          isLoading={isFetchingBen}
          onDelete={deleteBeneficiary}
          onSelect={(b: Beneficiary) => {
            setMeter(b.phone);
            verifyMeter(b.phone);
            setShowBeneficiaryModal(false);
          }}
        />

      </ScrollView>
    </View>
  );
}
