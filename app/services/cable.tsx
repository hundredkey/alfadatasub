import { normalizeNigerianPhone } from '../../utils/phone';
import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, TextInput, Platform, StatusBar, ScrollView, ActivityIndicator, Alert, Switch, Modal, Image,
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

const PROVIDER_LOGOS: { [key: string]: any } = {
  DSTV: require('../../assets/images/cable/dstv.png'),
  GOTV: require('../../assets/images/cable/gotv.png'),
  STARTIMES: require('../../assets/images/cable/startimes.png'),
  SHOWMAX: require('../../assets/images/cable/showmax.png'),
  NETFLIX: require('../../assets/images/cable/netflix.png'),
};

type Provider = { id: string, name: string, color?: string, logo?: any };
type Plan = { id: string, name: string, price: string, pay: string, color: string, badge?: string };

const TABS = ['Hot Offers', '1 Month', '2 Months', '3 Months'];

export default function CableScreen() {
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
  const { beneficiaries, isLoading: isFetchingBen, addBeneficiary, deleteBeneficiary } = useBeneficiaries('cable');

  const [provider, setProvider] = useState('GOTV');
  const [smartcard, setSmartcard] = useState('');
  const [cableType, setCableType] = useState<'renew' | 'change'>('renew');
  const [activeTab, setActiveTab] = useState('Hot Offers');
  const [amount, setAmount] = useState('');
  const [phone, setPhone] = useState('');

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('REPEAT_TRANSACTION_PREFILL', (payload: any) => {
      const svc = String(payload?.service || '').toLowerCase();
      if (payload?.phone && (!svc || svc.includes('cable'))) {
        setPhone(String(payload.phone));
      }
    });
    return () => sub.remove();
  }, []);
  const [pin, setPin] = useState('');

  const [customerName, setCustomerName] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [hasVerified, setHasVerified] = useState(false);

  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [showNameInput, setShowNameInput] = useState(false);
  const [showBeneficiaryModal, setShowBeneficiaryModal] = useState(false);
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);

  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingPlans, setIsFetchingPlans] = useState(false);
  const [plans, setPlans] = useState<Plan[]>([]);
  const [selectedPlan, setSelectedPlan] = useState<Plan | null>(null);

  const [showProviderModal, setShowProviderModal] = useState(false);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);

  const providers: Provider[] = [
    { id: 'DSTV', name: 'DStv', color: '#00A8E0', logo: PROVIDER_LOGOS.DSTV },
    { id: 'GOTV', name: 'Gotv', color: '#E30016', logo: PROVIDER_LOGOS.GOTV },
    { id: 'STARTIMES', name: 'Startimes', color: '#F18F08', logo: PROVIDER_LOGOS.STARTIMES },
    { id: 'SHOWMAX', name: 'Showmax', color: '#E40082', logo: PROVIDER_LOGOS.SHOWMAX },
    { id: 'NETFLIX', name: 'Netflix', color: '#E50914', logo: PROVIDER_LOGOS.NETFLIX }
  ];

  const currentProvider = providers.find(p => p.id === provider) || providers[0];

  useEffect(() => {
    fetchPlans();
  }, [provider]);

  const fetchPlans = async () => {
    setIsFetchingPlans(true);
    try {
      const res = await apiClient.get(`/get-cable-plan/${provider.toUpperCase()}`);
      const data = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : [];
      setPlans(data.map((p: any) => ({
        id: p.id || p.plan_id,
        name: p.name,
        price: String(p.price || p.amount),
        pay: String(p.price || p.amount),
        color: currentProvider.color || primary
      })));
    } catch (err) {
      setPlans([]);
    } finally {
      setIsFetchingPlans(false);
    }
  };

  const verifySmartcard = async (num: string) => {
    if (num.length >= 9 && provider) {
      setIsVerifying(true);
      setHasVerified(true);
      setCustomerName(null);
      try {
        const res = await apiClient.post('/validate-cable', {
          provider: currentProvider.name,
          icu: num
        });
        setCustomerName(
          res.data?.data?.Customer_Name ||
          res.data?.data?.name ||
          res.data?.name ||
          'VERIFIED CUSTOMER'
        );
      } catch (err) {
        setCustomerName(null);
      } finally {
        setIsVerifying(false);
      }
    } else {
      setCustomerName(null);
      setHasVerified(false);
    }
  };

  const handlePurchase = async (pinValue?: string, onResult?: (success: boolean, message?: string) => void) => {
    const finalPin = pinValue || pin;
    if (!finalPin) return;

    if (cableType === 'change' && !selectedPlan) {
      showAlert({ title: 'Error', message: 'Please select a plan for this upgrade.', type: 'warning' });
      return;
    }

    setIsLoading(true);
    try {
      const payload = {
        provider: currentProvider.name,
        icu: smartcard,
        plan: selectedPlan?.id || null,
        amount: selectedPlan?.pay || amount,
        price: selectedPlan?.pay || amount,
        pin: finalPin,
        phone: phone,
        service: 'cable'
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
          message: apiData.message || `Subscription successful for ${smartcard} (Phone: ${phone}).`,
          amount: apiData.amount || selectedPlan?.pay || '0',
          service: 'Cable',
          customer_name: apiData.customer_name || apiData.customerName || apiData.Customer_Name || customerName || '',
        }
      } as any);
      // Reset form after successful transaction
      setSmartcard('');
      setPhone('');
      setAmount('');
      setSelectedPlan(null);
      setCustomerName(null);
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
    providerCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 20, marginBottom: 16 },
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
    saveBtn: { backgroundColor: '#000', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, marginRight: 8 },
    saveBtnText: { color: '#FFF', fontWeight: '800', fontSize: 12, fontFamily: fonts.bold },
    doneBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
    doneBtnText: { color: '#FFF', fontWeight: '800', fontSize: 12, fontFamily: fonts.bold },
    verifyBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 },
    verifyText: { fontSize: 12, fontWeight: '600', fontFamily: fonts.medium },
    verifiedBox: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12, padding: 12, borderRadius: 12 },
    verifiedName: { fontSize: 13, fontWeight: '800', letterSpacing: 0.5, fontFamily: fonts.bold },
    tabsScroll: { gap: 24, paddingBottom: 16, paddingHorizontal: 4 },
    tabBtn: { alignItems: 'center' },
    tabTxt: { fontSize: 15, fontWeight: '600', fontFamily: fonts.semiBold },
    tabIndicator: { width: 24, height: 3, borderRadius: 2, marginTop: 4 },
    planGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    planCard: { width: '31%', borderRadius: 16, overflow: 'hidden', marginBottom: 8, shadowColor: '#000', shadowOpacity: 0.02, shadowRadius: 10, elevation: 1 },
    planImgPlaceholder: { width: '100%', height: 60, justifyContent: 'center', alignItems: 'center' },
    badge: { position: 'absolute', top: 6, right: 6, backgroundColor: '#EF4444', paddingHorizontal: 6, paddingVertical: 2, borderRadius: 4 },
    badgeTxt: { color: '#FFF', fontSize: 8, fontWeight: '800', fontFamily: fonts.bold },
    planContent: { padding: 8 },
    planName: { fontSize: 10, fontWeight: '700', marginBottom: 2, fontFamily: fonts.bold },
    planPrice: { fontSize: 13, fontWeight: '900', marginBottom: 2, fontFamily: fonts.extraBold },
    renewBtn: { marginLeft: 12 },
    renewBtnGradient: { paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
    renewBtnText: { color: '#FFF', fontWeight: '800', fontSize: 14, fontFamily: fonts.bold },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalContent: { borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, maxHeight: '80%' },
    modalTitle: { fontSize: 20, fontWeight: '900', marginBottom: 24, textAlign: 'center', fontFamily: fonts.extraBold },
    modalItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1 },
    modalIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
    modalItemText: { flex: 1, fontSize: 16, fontWeight: '700', fontFamily: fonts.bold },
    logoImage: { width: '80%', height: '80%' },
    modalLogoImage: { width: '80%', height: '80%' }
  });

  const isBeneficiary = beneficiaries.some(b => b.phone === smartcard.replace(/\s+/g, ''));
  const isUserSmartcard = user?.phone === smartcard.replace(/\s+/g, '');

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={dashboardStyles.container} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        <ClipboardSuggestion 
          onSelect={(val) => {
            setSmartcard(val);
            verifySmartcard(val);
          }} 
          type="smartcard" 
        />

        {/* Provider Selection Card */}
        <TouchableOpacity
          style={[dashboardStyles.providerCard, { backgroundColor: colors.surface }]}
          onPress={() => setShowProviderModal(true)}
        >
          <View style={dashboardStyles.providerInfo}>
            <View style={[dashboardStyles.logoWrap, { backgroundColor: isDarkMode ? colors.border : '#F8FAFC', overflow: 'hidden' }]}>
              {currentProvider.logo ? (
                <Image source={currentProvider.logo} style={dashboardStyles.logoImage} resizeMode="contain" />
              ) : (
                <Ionicons name="tv" size={20} color={currentProvider.color || primary} />
              )}
            </View>
            <View>
              <Text style={[dashboardStyles.providerName, { color: colors.textPrimary }]}>{currentProvider.name}</Text>
              <Text style={[dashboardStyles.providerSub, { color: colors.textSecondary }]}>Click to change cable provider</Text>
            </View>
          </View>
          <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
        </TouchableOpacity>

        {/* Decoder Input Card */}
        <View style={[dashboardStyles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text style={[dashboardStyles.label, { color: colors.textSecondary }]}>Subscription Type</Text>
          <TouchableOpacity
            style={dashboardStyles.selectorRow}
            onPress={() => setShowTypeModal(true)}
          >
            <Text style={[dashboardStyles.selectedValue, { color: colors.textPrimary }]}>
              {cableType === 'renew' ? 'Renew Current Plan' : 'Topup / Change Plan'}
            </Text>
            <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          <View style={[dashboardStyles.divider, { backgroundColor: colors.border, marginVertical: 16 }]} />

          <Text style={[dashboardStyles.label, { color: colors.textSecondary }]}>Smartcard / IUC Number</Text>
          <View style={[dashboardStyles.inputRow, { zIndex: 10, elevation: 10 }]}>
            <TextInput
              style={[dashboardStyles.mainInput, { color: colors.textPrimary }]}
              placeholder="000 000 000 0"
              placeholderTextColor={colors.textSecondary}
              value={smartcard}
              onChangeText={(text) => {
                setSmartcard(text);
                setIsDropdownVisible(text.length > 2);
                if (text.length >= 9) verifySmartcard(text);
                else setCustomerName(null);
              }}
              onFocus={() => setIsDropdownVisible(smartcard.length > 2)}
              onBlur={() => setTimeout(() => setIsDropdownVisible(false), 500)}
              keyboardType="numeric"
            />

            {!beneficiaries.some(b => b.phone === smartcard.replace(/\s+/g, '')) && !isUserSmartcard && smartcard.replace(/\s+/g, '').length >= 9 && !showNameInput && (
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
                  setSmartcard(num);
                  if (num.length >= 9) verifySmartcard(num);
                }}
                color={primary}
              />
            </View>

            <BeneficiaryDropdown
              visible={isDropdownVisible}
              beneficiaries={beneficiaries}
              searchText={smartcard}
              onViewAll={() => setShowBeneficiaryModal(true)}
              onSelect={(b: Beneficiary) => {
                setSmartcard(b.phone);
                setIsDropdownVisible(false);
                verifySmartcard(b.phone);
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
                      await addBeneficiary(beneficiaryName, smartcard.replace(/\s+/g, ''));
                    }
                    setShowNameInput(false);
                  }}
                  style={[dashboardStyles.doneBtn, { backgroundColor: primary }]}
                >
                  <Text style={dashboardStyles.doneBtnText}>Done</Text>
                </TouchableOpacity>
            </View>
          )}

          {/* Verification Status */}
          {isVerifying ? (
            <View style={dashboardStyles.verifyBox}>
              <ActivityIndicator color={primary} size="small" />
              <Text style={[dashboardStyles.verifyText, { color: colors.textSecondary }]}>Verifying details...</Text>
            </View>
          ) : (hasVerified && smartcard.length >= 9) ? (
            <View style={[dashboardStyles.verifiedBox, { backgroundColor: customerName ? primary + '10' : '#EF444410' }]}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 }}>
                <Ionicons
                  name={customerName ? "checkmark-circle" : "alert-circle"}
                  size={18}
                  color={customerName ? primary : '#EF4444'}
                />
                <Text style={[dashboardStyles.verifiedName, { color: customerName ? colors.textPrimary : '#EF4444' }]} numberOfLines={1}>
                  {customerName || "Verification Failed"}
                </Text>
              </View>
              <TouchableOpacity onPress={() => verifySmartcard(smartcard)}>
                <Ionicons name="refresh-circle" size={24} color={primary} />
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

        {(cableType === 'change' || cableType === 'renew') && (
          <>
            {/* Plan Tabs */}
            <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={dashboardStyles.tabsScroll}>
              {TABS.map(tab => (
                <TouchableOpacity key={tab} onPress={() => setActiveTab(tab)} style={dashboardStyles.tabBtn}>
                  <Text style={[dashboardStyles.tabTxt, { color: colors.textSecondary }, activeTab === tab && { color: colors.textPrimary, fontWeight: '800' }]}>{tab}</Text>
                  {activeTab === tab && <View style={[dashboardStyles.tabIndicator, { backgroundColor: colors.textPrimary }]} />}
                </TouchableOpacity>
              ))}
            </ScrollView>

            {/* Plan Grid */}
            <View style={dashboardStyles.planGrid}>
              {isFetchingPlans ? (
                <View style={{ flex: 1, padding: 40, alignItems: 'center' }}>
                  <ActivityIndicator color={primary} />
                </View>
              ) : (
                plans.map((plan) => (
                  <TouchableOpacity
                    key={plan.id}
                    style={[
                      dashboardStyles.planCard,
                      { backgroundColor: colors.surface },
                      selectedPlan?.id === plan.id && { borderColor: primary, borderWidth: 2 }
                    ]}
                    onPress={() => { setSelectedPlan(plan); setShowPinModal(true); }}
                  >
                    <View style={[dashboardStyles.planImgPlaceholder, { backgroundColor: plan.color + '15' }]}>
                      {currentProvider.logo ? (
                        <Image source={currentProvider.logo} style={{ width: '60%', height: '60%' }} resizeMode="contain" />
                      ) : (
                        <Ionicons name="tv-outline" size={32} color={plan.color} />
                      )}
                    </View>
                    {plan.badge && (
                      <View style={dashboardStyles.badge}>
                        <Text style={dashboardStyles.badgeTxt}>{plan.badge}</Text>
                      </View>
                    )}
                    <View style={dashboardStyles.planContent}>
                      <Text style={[dashboardStyles.planName, { color: colors.textPrimary }]} numberOfLines={1}>{plan.name}</Text>
                      <Text style={[dashboardStyles.planPrice, { color: colors.textPrimary }]}>₦{parseFloat(plan.price).toLocaleString()}</Text>
                    </View>
                  </TouchableOpacity>
                ))
              )}
            </View>
          </>
        )}

        {cableType === 'renew' && (
          <View style={[dashboardStyles.sectionCard, { backgroundColor: colors.surface, marginTop: 4 }]}>
            <Text style={[dashboardStyles.label, { color: colors.textSecondary }]}>Custom Renewal Amount</Text>
            <View style={dashboardStyles.inputRow}>
              <TextInput
                style={[dashboardStyles.mainInput, { color: colors.textPrimary, fontSize: 24 }]}
                placeholder="0.00"
                placeholderTextColor={colors.textSecondary}
                value={amount}
                onChangeText={setAmount}
                keyboardType="numeric"
              />
              <TouchableOpacity
                onPress={() => setShowPinModal(true)}
                disabled={!amount || !smartcard || !customerName}
                style={dashboardStyles.renewBtn}
              >
                <LinearGradient
                  colors={(!amount || !smartcard || !customerName) ? [colors.border, colors.border] : [primary, primary]}
                  style={dashboardStyles.renewBtnGradient}
                >
                  <Text style={dashboardStyles.renewBtnText}>Renew</Text>
                </LinearGradient>
              </TouchableOpacity>
            </View>
            <Text style={{ fontSize: 11, color: colors.textSecondary, marginTop: 8, fontFamily: fonts.regular }}>Use this if you know your exact subscription price.</Text>
          </View>
        )}

      </ScrollView>

      {/* Provider Modal */}
      <Modal visible={showProviderModal} transparent animationType="fade">
        <TouchableOpacity style={dashboardStyles.modalOverlay} activeOpacity={1} onPress={() => setShowProviderModal(false)}>
          <View style={[dashboardStyles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[dashboardStyles.modalTitle, { color: colors.textPrimary }]}>Select Provider</Text>
            {providers.map((item) => (
              <TouchableOpacity
                key={item.id}
                style={[dashboardStyles.modalItem, { borderBottomColor: colors.border }]}
                onPress={() => { setProvider(item.id); setShowProviderModal(false); setCustomerName(null); setSelectedPlan(null); if (smartcard.length >= 9) verifySmartcard(smartcard); }}
              >
                <View style={[dashboardStyles.modalIcon, { backgroundColor: isDarkMode ? colors.border : '#F8FAFC', overflow: 'hidden' }]}>
                  {item.logo ? (
                    <Image source={item.logo} style={dashboardStyles.modalLogoImage} resizeMode="contain" />
                  ) : (
                    <Ionicons name="tv" size={18} color={item.color} />
                  )}
                </View>
                <Text style={[dashboardStyles.modalItemText, { color: colors.textPrimary }]}>{item.name}</Text>
                {provider === item.id && <Ionicons name="checkmark-circle" size={20} color={primary} />}
              </TouchableOpacity>
            ))}
          </View>
        </TouchableOpacity>
      </Modal>

      {/* Cable Type Modal (Renew/Change) */}
      <Modal visible={showTypeModal} transparent animationType="fade">
        <TouchableOpacity style={dashboardStyles.modalOverlay} activeOpacity={1} onPress={() => setShowTypeModal(false)}>
          <View style={[dashboardStyles.modalContent, { backgroundColor: colors.surface, paddingBottom: 32 }]}>
            <Text style={[dashboardStyles.modalTitle, { color: colors.textPrimary }]}>Choose Type</Text>
            <TouchableOpacity
              style={[dashboardStyles.modalItem, { borderBottomColor: colors.border }]}
              onPress={() => { setCableType('renew'); setShowTypeModal(false); if (smartcard.length >= 9) verifySmartcard(smartcard); }}
            >
              <View style={[dashboardStyles.modalIcon, { backgroundColor: primary + '20' }]}>
                <Ionicons name="refresh" size={18} color={primary} />
              </View>
              <Text style={[dashboardStyles.modalItemText, { color: colors.textPrimary }]}>Renew Current Plan</Text>
              {cableType === 'renew' && <Ionicons name="checkmark-circle" size={20} color={primary} />}
            </TouchableOpacity>
            <TouchableOpacity
              style={dashboardStyles.modalItem}
              onPress={() => { setCableType('change'); setShowTypeModal(false); if (smartcard.length >= 9) verifySmartcard(smartcard); }}
            >
              <View style={[dashboardStyles.modalIcon, { backgroundColor: accent + '20' }]}>
                <Ionicons name="options-outline" size={18} color={accent} />
              </View>
              <Text style={[dashboardStyles.modalItemText, { color: colors.textPrimary }]}>Topup / Change Plan</Text>
              {cableType === 'change' && <Ionicons name="checkmark-circle" size={20} color={primary} />}
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <TransactionModal
        visible={showPinModal}
        onClose={() => { setShowPinModal(false); setSelectedPlan(null); }}
        onConfirm={handlePurchase}
        isLoading={isLoading}
        amount={selectedPlan?.pay || amount || '0'}
        title="Confirm Subscription"
        details={[
          { label: 'Service', value: 'Cable TV' },
          { label: 'Provider', value: currentProvider.name },
          { label: 'Package', value: selectedPlan ? selectedPlan.name : cableType === 'renew' ? 'Renewal' : 'Upgrade' },
          { label: 'Smartcard', value: smartcard },
          { label: 'Customer Name', value: customerName },
          { label: 'Amount', value: `₦${Number(selectedPlan?.pay || amount || '0').toLocaleString()}` },
        ]}
      />

      <BeneficiaryManageModal
        visible={showBeneficiaryModal}
        onClose={() => setShowBeneficiaryModal(false)}
        beneficiaries={beneficiaries}
        isLoading={isFetchingBen}
        onDelete={deleteBeneficiary}
        onSelect={(b: Beneficiary) => {
          setSmartcard(b.phone);
          verifySmartcard(b.phone);
          setShowBeneficiaryModal(false);
        }}
      />
    </View>
  );
}
