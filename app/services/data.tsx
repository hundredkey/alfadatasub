import { Ionicons } from '@expo/vector-icons';
import { normalizeNigerianPhone } from '../../utils/phone';
import { useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Image, Modal, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View,
  DeviceEventEmitter,
} from 'react-native';
import apiClient from '../../api/client';
import { BeneficiaryDropdown, BeneficiaryManageModal } from '../../components/BeneficiaryComponents';
import ClipboardSuggestion from '../../components/ClipboardSuggestion';
import ContactPickerButton from '../../components/ContactPickerButton';
import TransactionModal from '../../components/TransactionModal';
import { useBeneficiaries } from '../../hooks/useBeneficiaries';
import { useAlertStore } from '../../store/useAlertStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useThemeStore } from '../../store/useThemeStore';


type Network = { id: string, name: string, color?: string, prefix?: string };
type DataType = { id: string, name: string };
type DataPlan = { id: string, plan_id: string, name: string, datasize: string, day: string | number, price: string, amount: string, cashback?: string | number | null, note?: string | null };

export default function DataScreen() {
  const router = useRouter();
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

  // Selections
  const [network, setNetwork] = useState('MTN');
  const [type, setType] = useState('');
  const [planId, setPlanId] = useState('');

  const [phone, setPhone] = useState('');

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener('REPEAT_TRANSACTION_PREFILL', (payload: any) => {
      const svc = String(payload?.service || '').toLowerCase();
      if (payload?.phone && (!svc || svc.includes('data'))) {
        setPhone(String(payload.phone));
      }
    });
    return () => sub.remove();
  }, []);
  const [pin, setPin] = useState('');
  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [saveBeneficiary, setSaveBeneficiary] = useState(false);
  const [showNameInput, setShowNameInput] = useState(false);
  const [showBeneficiaryModal, setShowBeneficiaryModal] = useState(false);
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);

  const { beneficiaries, isLoading: isFetchingBen, addBeneficiary, deleteBeneficiary } = useBeneficiaries('topup');
  const isUserPhone = user?.phone === phone.replace(/\s+/g, '');

  const isBeneficiary = beneficiaries.some(b => b.phone === phone.replace(/\s+/g, ''));

  // API State
  const [networks, setNetworks] = useState<Network[]>([]);
  const [types, setTypes] = useState<DataType[]>([]);
  const [plans, setPlans] = useState<DataPlan[]>([]);

  const [loadingConfig, setLoadingConfig] = useState({ nets: true, types: false, plans: false });
  const [isProcessing, setIsProcessing] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showNetworkModal, setShowNetworkModal] = useState(false);

  const selectedPlan = plans.find(p => p.id === planId || p.plan_id === planId);

  const getNetworkColor = (networkId: string) => {
    const netObj = networks.find(n => n.id === networkId);
    if (netObj && netObj.color) return netObj.color;

    if (!networkId) return '#E5E7EB';
    const lower = networkId.toLowerCase();
    if (lower.includes('mtn')) return '#FBBF24';
    if (lower.includes('glo')) return '#10B981';
    if (lower.includes('airtel')) return '#EF4444';
    if (lower.includes('9mobile')) return '#047857';
    return '#FF6E30';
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
    fetchNetworks();
  }, []);

  const fetchNetworks = async () => {
    try {
      const res = await apiClient.get('/get-data-networks');
      const data = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : ['MTN', 'GLO', 'AIRTEL', '9MOBILE'];
      const nets = data.map((n: any) => ({
        id: n?.network || n?.id || (typeof n === 'string' ? n : null),
        name: n?.name || n?.network || (typeof n === 'string' ? n : 'Unknown'),
        color: n?.color || n?.network_color || null,
        prefix: n?.prefix || null
      }));
      setNetworks(nets);
      if (nets.length > 0 && !network) setNetwork(nets[0].id);
    } catch (err) {
      setNetworks(['MTN', 'GLO', 'AIRTEL', '9MOBILE'].map(n => ({ id: n, name: n })));
    } finally {
      setLoadingConfig(prev => ({ ...prev, nets: false }));
    }
  };

  useEffect(() => {
    if (!network) return;
    setTypes([]); setPlans([]); setType(''); setPlanId('');

    const fetchTypes = async () => {
      setLoadingConfig(prev => ({ ...prev, types: true }));
      try {
        const res = await apiClient.get(`/get-data-types/${network}`);
        const data = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : ['SME', 'CG', 'Direct'];
        const parsed = data.map((t: any) => typeof t === 'string' ? { id: t, name: t } : { id: t.type || t.id, name: t.name || t.type });
        setTypes(parsed);
        if (parsed.length > 0) setType(parsed[0].id);
      } catch (err) {
        setTypes(['SME', 'CG', 'Gifting'].map(t => ({ id: t, name: t })));
        setType('SME');
      } finally {
        setLoadingConfig(prev => ({ ...prev, types: false }));
      }
    };
    fetchTypes();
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

  useEffect(() => {
    if (!network || !type) return;
    setPlans([]); setPlanId('');

    const fetchPlans = async () => {
      setLoadingConfig(prev => ({ ...prev, plans: true }));
      try {
        const res = await apiClient.get(`/get-data-plans/${network}/${type}`);
        const data = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : [];
        setPlans(data.map((p: any) => ({
          id: p.id?.toString() || p.plan_id?.toString() || Math.random().toString(),
          plan_id: p.plan_id?.toString() || p.id?.toString(),
          name: p.name || p.plan_name || p.datasize || p.data_size || 'Plan',
          datasize: p.datasize || p.data_size || p.name || p.plan_name || 'Plan',
          day: p.day || p.validity || '30',
          price: p.price || p.amount || '0',
          amount: p.amount || p.price || '0',
          cashback: p.cashback || p.discount || null,
          note: p.name || null
        })));
      } catch (err) {
        setPlans([]);
      } finally {
        setLoadingConfig(prev => ({ ...prev, plans: false }));
      }
    };
    fetchPlans();
  }, [type, network]);

  const handlePurchase = async (pinValue?: string, onResult?: (success: boolean, message?: string) => void) => {
    const finalPin = pinValue || pin;
    if (!finalPin) {
      showAlert({ title: 'Error', message: 'Transaction PIN required.', type: 'warning' });
      return;
    }

    setIsProcessing(true);
    try {
      const payload = {
        network: network,
        type: type,
        plan: selectedPlan?.plan_id || selectedPlan?.id,
        phone: phone.replace(/\s+/g, ''),
        amount: selectedPlan?.price || selectedPlan?.amount,
        pin: finalPin,
        service: "data"
      };

      const res = await apiClient.post('/purchase', payload);
      const apiData = res.data || {};
      const status = apiData.status?.toLowerCase();
      const requestId = apiData['request-id'];

      // If status is missing, it's a failure according to user requirements
      // But we allow it if requestId is present and valid as a fallback
      const isActuallySuccess = (status === 'success' || status === 'completed' || status === 'processing');

      if (!isActuallySuccess) {
        setIsProcessing(false);
        const msg = apiData.message || 'Transaction could not be processed.';
        onResult?.(false, msg);
        showAlert({ title: 'Transaction Failed', message: msg, type: 'error' });
        return;
      }

      onResult?.(true, apiData.message);

      setIsProcessing(false);
      setShowPinModal(false);

      router.push({
        pathname: '/pages/transaction-status',
        params: {
          ...apiData,
          status: apiData.status || 'success',
          message: apiData.message || `Data sent to ${phone} successfully.`,
          amount: apiData.amount || selectedPlan?.price || selectedPlan?.amount,
          service: apiData.service || 'Data',
          phone,
        }
      } as any);
      // Reset form after successful transaction
      setPhone('');
      setPlanId('');
      setPin('');
      setBeneficiaryName('');
      setShowNameInput(false);
      setIsDropdownVisible(false);

    } catch (err: any) {
      setIsProcessing(false);
      const errorData = err.response?.data || {};
      const msg = errorData.message || (err.message === 'Network Error' ? 'Network error. Please check your internet or check history to see if successful.' : 'An error occurred.');
      onResult?.(false, msg);
      showAlert({ title: 'Failed', message: msg, type: 'error' });
    }
  };

  const handlePlanSelect = (id: string) => {
    if (phone.length < 10) {
      showAlert({
        title: 'Phone Number Required',
        message: 'Please enter a valid phone number before selecting a plan.',
        type: 'warning'
      });
      return;
    }
    setPlanId(id);
    setShowPinModal(true);
  };

  const dataStyles = StyleSheet.create({
    container: { padding: 16, paddingBottom: 40 },
    labelBold: { fontSize: 18, fontWeight: '800', marginBottom: 12, fontFamily: fonts.extraBold },
    inputContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, borderWidth: 1, borderRadius: 16, padding: 4, shadowColor: '#000', shadowOpacity: 0.02, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 },
    networkSelector: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 8, paddingVertical: 6, borderRadius: 14, borderWidth: 1 },
    networkCircle: { width: 36, height: 36, borderRadius: 18, justifyContent: 'center', alignItems: 'center' },
    networkLetter: { color: '#FFF', fontSize: 18, fontWeight: '800', fontFamily: fonts.extraBold },
    phoneInput: { flex: 1, fontSize: 22, fontWeight: '700', marginLeft: 16, letterSpacing: 1, fontFamily: fonts.bold },
    doneBtn: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8 },
    doneBtnText: { color: '#FFF', fontWeight: '800', fontSize: 12, fontFamily: fonts.bold },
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
    gridContainer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-start', gap: 10 },
    planCard: { width: '31%', borderRadius: 12, borderWidth: 1, alignItems: 'center', paddingTop: 16, paddingBottom: 0, overflow: 'hidden', marginBottom: 12 },
    planValidity: { fontSize: 12, fontWeight: '700', marginBottom: 12, fontFamily: fonts.bold },
    planDataVolume: { fontSize: 18, fontWeight: '800', marginBottom: 4, fontFamily: fonts.extraBold },
    planPriceText: { fontSize: 14, fontWeight: '700', marginBottom: 16, fontFamily: fonts.bold },
    planFooter: { width: '100%', paddingVertical: 6, alignItems: 'center' },
    planFooterTxt: { fontSize: 8, fontWeight: '800', letterSpacing: 1, fontFamily: fonts.extraBold },
    serviceItem: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 16, marginBottom: 8, shadowColor: '#000', shadowOpacity: 0.01, shadowRadius: 4, shadowOffset: { width: 0, height: 2 }, elevation: 1 },
    serviceIconWrap: { width: 40, height: 40, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
    serviceListTitle: { fontSize: 14, fontWeight: '600', marginBottom: 2, fontFamily: fonts.bold },
    serviceListSub: { fontSize: 12, fontFamily: fonts.regular },
    modalBg: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'center', alignItems: 'center', padding: 20 },
    networkSheet: { borderRadius: 24, padding: 20, width: '100%', maxWidth: 300 },
    sheetTitle: { fontSize: 16, fontWeight: '700', marginBottom: 16, fontFamily: fonts.extraBold },
    sheetItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F3F4F6' },
    sheetItemTxt: { fontSize: 15, fontWeight: '600', marginLeft: 16, fontFamily: fonts.bold }
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={dataStyles.container} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        <ClipboardSuggestion onSelect={setPhone} type="phone" />

        {/* Phone Input Box */}
        <Text style={[dataStyles.labelBold, { color: colors.textPrimary }]}>Enter Phone Number</Text>
        <View style={[dataStyles.inputContainer, { backgroundColor: colors.inputBg, borderColor: colors.border, zIndex: 10, elevation: 10 }]}>
          <TouchableOpacity style={[dataStyles.networkSelector, { backgroundColor: colors.surface, borderColor: colors.border, padding: 4, borderRadius: 20, borderWidth: 1 }]} onPress={() => setShowNetworkModal(true)}>
            <View style={[dataStyles.networkCircle, { backgroundColor: getNetworkColor(network), overflow: 'hidden' }]}>
              {getNetworkLogo(network) ? (
                <Image source={getNetworkLogo(network)} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              ) : (
                <Text style={dataStyles.networkLetter}>{network ? network.charAt(0).toUpperCase() : 'N'}</Text>
              )}
            </View>
            <Ionicons name="caret-down" size={14} color={colors.textPrimary} style={{ marginLeft: 4, marginRight: 4 }} />
          </TouchableOpacity>

          <TextInput
            style={[dataStyles.phoneInput, { color: colors.textPrimary }]}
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
            onSelect={(b: any) => {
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



        {showNameInput && (
          <View style={[dataStyles.inputContainer, { backgroundColor: colors.inputBg, borderColor: colors.border, marginTop: -8, marginBottom: 20 }]}>
            <View style={[dataStyles.networkCircle, { backgroundColor: primary + '15' }]}>
              <Ionicons name="person-add" size={16} color={primary} />
            </View>
            <TextInput
              style={[dataStyles.phoneInput, { color: colors.textPrimary, fontSize: 16 }]}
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
              style={[dataStyles.doneBtn, { backgroundColor: primary }]}
            >
              <Text style={dataStyles.doneBtnText}>Done</Text>
            </TouchableOpacity>
          </View>
        )}



        {beneficiaryName && !showNameInput && saveBeneficiary && (
          <Text style={{ color: isDarkMode ? '#FFFFFF' : primary, fontSize: 13, fontWeight: '700', marginTop: -16, marginBottom: 20, marginLeft: 4, fontFamily: fonts.bold }}>
            <Ionicons name="checkmark-circle" size={14} color={isDarkMode ? '#FFFFFF' : primary} /> Saving as: {beneficiaryName}
          </Text>
        )}


        {/* USSD Wrapper */}
        <View style={[dataStyles.ussdBox, { borderColor: primary }]}>
          <View style={[dataStyles.ussdLeft, { backgroundColor: primary }]}>
            <Text style={dataStyles.ussdLeftTop}>Balance?</Text>
            <Text style={dataStyles.ussdLeftBot}>Dial code</Text>
          </View>
          <View style={[dataStyles.ussdRight, { backgroundColor: colors.surface }]}>
            <Text style={[dataStyles.ussdDialCode, { color: isDarkMode ? '#F87171' : '#E11D48' }]}>*323*4# <Text style={{ color: colors.textSecondary, fontWeight: '400', fontFamily: fonts.regular }}>OR</Text> *323#</Text>
          </View>
        </View>

        {/* Dynamic Types Wrapper */}
        {loadingConfig.types ? (
          <ActivityIndicator color={primary} style={{ marginVertical: 20 }} />
        ) : types.length > 0 ? (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={dataStyles.tabsRow}>
            {types.map(t => (
              <TouchableOpacity key={t.id} onPress={() => setType(t.id)} style={dataStyles.typeTabBtn}>
                <Text style={[dataStyles.typeTabTxt, { color: colors.textSecondary }, type === t.id && { color: isDarkMode ? '#FFFFFF' : primary }]}>{t.name}</Text>
                {type === t.id && <View style={[dataStyles.typeTabIndicator, { backgroundColor: isDarkMode ? '#FFFFFF' : primary }]} />}
              </TouchableOpacity>
            ))}
          </ScrollView>
        ) : null}

        {/* 3-Column Plan Grid */}
        {loadingConfig.plans ? (
          <ActivityIndicator color={primary} style={{ marginVertical: 40 }} />
        ) : plans.length > 0 ? (
          <View style={dataStyles.gridContainer}>
            {plans.map(p => (
              <TouchableOpacity
                key={p.id}
                style={[dataStyles.planCard, { backgroundColor: colors.surface, borderColor: isDarkMode ? colors.border : primary }]}
                onPress={() => handlePlanSelect(p.id)}
              >
                <Text style={[dataStyles.planValidity, { color: isDarkMode ? '#FFFFFF' : primary }]}>{p.day} days</Text>

                <Text style={[dataStyles.planDataVolume, { color: colors.textPrimary }]}>{p.datasize}</Text>

                <Text style={[dataStyles.planPriceText, { color: colors.textSecondary }]}>₦{p.price}</Text>

                <View style={[dataStyles.planFooter, { backgroundColor: isDarkMode ? colors.inputBg : '#ECFDF5' }]}>
                  <Text style={[dataStyles.planFooterTxt, { color: isDarkMode ? colors.textPrimary : '#059669' }]}>{type.toUpperCase() || 'DATA'}</Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>
        ) : (
          <View style={{ backgroundColor: colors.surface, padding: 32, borderRadius: 16, alignItems: 'center', marginVertical: 12, borderWidth: 1, borderColor: colors.border, shadowColor: '#000', shadowOpacity: 0.02, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 2 }}>
            <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: primary + '15', justifyContent: 'center', alignItems: 'center', marginBottom: 16 }}>
              <Ionicons name="cellular-outline" size={32} color={primary} />
            </View>
            <Text style={{ fontSize: 16, fontWeight: '700', color: colors.textPrimary, marginBottom: 6, fontFamily: fonts.bold }}>No plans available</Text>
            <Text style={{ fontSize: 13, color: colors.textSecondary, textAlign: 'center', lineHeight: 20, fontFamily: fonts.regular }}>No data plans exist for the selected network or type.</Text>
          </View>
        )}

        <TouchableOpacity
          style={[dataStyles.serviceItem, { backgroundColor: colors.surface }]}
          onPress={() => router.push({
            pathname: '/services/scheduler',
            params: { service: 'Data', network, dataType: type, planId, phone }
          })}
        >
          <View style={[dataStyles.serviceIconWrap, { backgroundColor: primary + '15' }]}>
            <Ionicons name="calendar" size={20} color={primary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[dataStyles.serviceListTitle, { color: colors.textPrimary }]}>Schedule Top-up</Text>
            <Text style={[dataStyles.serviceListSub, { color: colors.textSecondary }]}>Auto-send data on a schedule</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
        </TouchableOpacity>

        <TouchableOpacity
          style={[dataStyles.serviceItem, { backgroundColor: colors.surface }]}
          onPress={() => router.push({
            pathname: '/services/bulk',
            params: { service: 'Data', network, dataType: type, planId, phone }
          })}
        >
          <View style={[dataStyles.serviceIconWrap, { backgroundColor: '#3B82F615' }]}>
            <Ionicons name="layers" size={20} color="#3B82F6" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[dataStyles.serviceListTitle, { color: colors.textPrimary }]}>Bulk Purchase</Text>
            <Text style={[dataStyles.serviceListSub, { color: colors.textSecondary }]}>Send to multiple contacts at once</Text>
          </View>
          <Ionicons name="chevron-forward" size={16} color={colors.textSecondary} />
        </TouchableOpacity>

        {/* Network Selection Modal */}
        <Modal visible={showNetworkModal} animationType="fade" transparent>
          <TouchableOpacity style={dataStyles.modalBg} onPress={() => setShowNetworkModal(false)} activeOpacity={1}>
            <View style={[dataStyles.networkSheet, { backgroundColor: colors.surface }]}>
              <Text style={[dataStyles.sheetTitle, { color: colors.textPrimary }]}>Select Network</Text>
              {loadingConfig.nets ? <ActivityIndicator color={primary} /> : networks.map(net => (
                <TouchableOpacity
                  key={net.id}
                  style={[dataStyles.sheetItem, { borderBottomColor: colors.border }]}
                  onPress={() => { setNetwork(net.id); setShowNetworkModal(false); }}
                >
                  <View style={[dataStyles.networkCircle, { backgroundColor: getNetworkColor(net.id), overflow: 'hidden' }]}>
                    {getNetworkLogo(net.id) ? (
                      <Image source={getNetworkLogo(net.id)} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
                    ) : (
                      <Text style={dataStyles.networkLetter}>{net.name.charAt(0)}</Text>
                    )}
                  </View>
                  <Text style={[dataStyles.sheetItemTxt, { color: colors.textPrimary }]}>{net.name}</Text>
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
          isLoading={isProcessing}
          amount={selectedPlan?.price || 0}
          title="Confirm Data Topup"
          details={[
            { label: 'Service', value: 'Data Topup' },
            { label: 'Plan', value: selectedPlan?.datasize },
            { label: 'Plan Note', value: selectedPlan?.name },
            { label: 'Phone Number', value: phone },
            { label: 'Amount', value: `₦${Number(selectedPlan?.price || 0).toLocaleString()}` },
          ]}
          note={selectedPlan?.note || undefined}
        />

        <BeneficiaryManageModal
          visible={showBeneficiaryModal}
          onClose={() => setShowBeneficiaryModal(false)}
          beneficiaries={beneficiaries}
          isLoading={isFetchingBen}
          onDelete={deleteBeneficiary}
          onSelect={(b: any) => setPhone(b.phone)}
        />


      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  // Legacy styles
});

