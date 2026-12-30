import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator, Image, Modal,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';
import apiClient from '../../api/client';
import TransactionModal from '../../components/TransactionModal';
import { useAlertStore } from '../../store/useAlertStore';
import { useThemeStore } from '../../store/useThemeStore';

type Network = { id: string; name: string; color?: string };
type DataType = { id: string; name: string };
type DataPlan = { id: string | number; name: string; price: number; size?: string; validity?: string };

export default function DataCardScreen() {
  const router = useRouter();
  const { primary, getColors, fonts: storeFonts } = useThemeStore();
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
  const [dataType, setDataType] = useState('');
  const [selectedPlan, setSelectedPlan] = useState<DataPlan | null>(null);
  const [quantity, setQuantity] = useState('1');
  const [businessName, setBusinessName] = useState('');

  const [networks, setNetworks] = useState<Network[]>([]);
  const [dataTypes, setDataTypes] = useState<DataType[]>([]);
  const [dataPlans, setDataPlans] = useState<DataPlan[]>([]);

  const [isFetchingNets, setIsFetchingNets] = useState(true);
  const [isFetchingTypes, setIsFetchingTypes] = useState(false);
  const [isFetchingPlans, setIsFetchingPlans] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showNetworkModal, setShowNetworkModal] = useState(false);
  const [showTypeModal, setShowTypeModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);

  const getNetworkLogo = (net: string) => {
    const lower = (net || '').toLowerCase();
    if (lower.includes('mtn')) return require('../../assets/images/networks/mtn.png');
    if (lower.includes('glo')) return require('../../assets/images/networks/glo.png');
    if (lower.includes('airtel')) return require('../../assets/images/networks/airtel.png');
    if (lower.includes('9mobile')) return require('../../assets/images/networks/9mobile.png');
    return null;
  };

  useEffect(() => { fetchNetworks(); }, []);
  useEffect(() => { if (network) fetchDataTypes(); }, [network]);
  useEffect(() => { if (network && dataType) fetchPlans(); }, [network, dataType]);

  const fetchNetworks = async () => {
    try {
      const res = await apiClient.get('/get-data-networks');
      const data = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : [];
      const nets = data.map((n: any) => ({
        id: String(n.network || n.id || ''),
        name: String(n.network || n.name || ''),
        color: n.color || null,
      }));
      setNetworks(nets);
      if (nets.length > 0) setNetwork(nets[0].id);
    } catch {
      setNetworks(['MTN', 'GLO', 'AIRTEL', '9MOBILE'].map(n => ({ id: n, name: n })));
    } finally {
      setIsFetchingNets(false);
    }
  };

  const fetchDataTypes = async () => {
    setIsFetchingTypes(true);
    setDataType('');
    setDataPlans([]);
    setSelectedPlan(null);
    try {
      const res = await apiClient.get(`/get-datapin-types/${network}`);
      const data = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : [];
      const types = data.map((t: any) => ({
        id: String(t.plan_type || t.id || t.name || t),
        name: String(t.plan_type || t.name || t.id || t),
      }));
      setDataTypes(types);
      if (types.length > 0) setDataType(types[0].id);
    } catch {
      const fallback = [{ id: 'Data Pin', name: 'Data Pin' }];
      setDataTypes(fallback);
      setDataType(fallback[0].id);
    } finally {
      setIsFetchingTypes(false);
    }
  };

  const fetchPlans = async () => {
    setIsFetchingPlans(true);
    setSelectedPlan(null);
    try {
      const res = await apiClient.get(`/get-data-plans/${network}/${dataType}`);
      const data = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : [];
      setDataPlans(data.map((p: any) => ({
        id: p.id,
        name: p.plan || p.name || `${p.datasize || ''} - ${p.validity || ''}`,
        price: parseFloat(p.plan_amount || p.price || p.amount || 0),
        size: p.datasize || p.plan_size || '',
        validity: p.month_validate || p.validity || '',
      })));
    } catch {
      setDataPlans([]);
    } finally {
      setIsFetchingPlans(false);
    }
  };

  const totalAmount = selectedPlan ? selectedPlan.price * parseInt(quantity || '1', 10) : 0;

  const handlePurchase = async (pinValue?: string) => {
    if (!pinValue) return;
    if (!selectedPlan) return showAlert({ title: 'Error', message: 'Select a data plan.', type: 'warning' });

    setIsLoading(true);
    try {
      const payload = {
        network,
        type: dataType,
        plan: selectedPlan.id,
        quantity: parseInt(quantity),
        amount: String(totalAmount),
        businessname: businessName || 'User',
        pin: pinValue,
        service: 'datapin',
      };
      const response = await apiClient.post('/purchase', payload);

      setIsLoading(false);
      setShowPinModal(false);
      router.push({
        pathname: '/pages/transaction-status',
        params: {
          ...response.data,
          status: response.data?.status || 'success',
          message: response.data?.message || `${quantity} Data Card PIN(s) purchased successfully.`,
          amount: response.data?.amount || totalAmount,
          service: response.data?.service || 'Data Card',
        },
      } as any);
      // Reset form after successful transaction
      setSelectedPlan(null);
      setQuantity('1');
      setBusinessName('');
    } catch (err: any) {
      setIsLoading(false);
      const errorData = err.response?.data || {};
      showAlert({ title: 'Failed', message: errorData.message || 'A network error occurred.', type: 'error' });
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>

        {/* Network Selector */}
        <TouchableOpacity
          style={[styles.selectorCard, { backgroundColor: colors.surface }]}
          onPress={() => setShowNetworkModal(true)}
        >
          <View style={styles.selectorLeft}>
            <View style={[styles.logoWrap, { backgroundColor: colors.inputBg, overflow: 'hidden' }]}>
              {getNetworkLogo(network) ? (
                <Image source={getNetworkLogo(network)} style={{ width: '100%', height: '100%' }} resizeMode="cover" />
              ) : (
                <Ionicons name="wifi" size={20} color={primary} />
              )}
            </View>
            <View>
              <Text style={[styles.selectorTitle, { color: colors.textPrimary }]}>{network || 'Select Network'}</Text>
              <Text style={[styles.selectorSub, { color: colors.textSecondary }]}>Tap to change network</Text>
            </View>
          </View>
          <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
        </TouchableOpacity>

        {/* Data Type Selector */}
        <TouchableOpacity
          style={[styles.selectorCard, { backgroundColor: colors.surface }]}
          onPress={() => setShowTypeModal(true)}
          disabled={isFetchingTypes || dataTypes.length === 0}
        >
          <View style={styles.selectorLeft}>
            <View style={[styles.iconWrap, { backgroundColor: primary + '15' }]}>
              <Ionicons name="layers-outline" size={20} color={primary} />
            </View>
            <View>
              <Text style={[styles.selectorTitle, { color: colors.textPrimary }]}>
                {isFetchingTypes ? 'Loading types...' : (dataType || 'Select Type')}
              </Text>
              <Text style={[styles.selectorSub, { color: colors.textSecondary }]}>Data card type</Text>
            </View>
          </View>
          {isFetchingTypes ? (
            <ActivityIndicator size="small" color={primary} />
          ) : (
            <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
          )}
        </TouchableOpacity>

        {/* Plans Grid */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.label, { color: colors.textSecondary, marginBottom: 16 }]}>Select Data Plan</Text>
          {isFetchingPlans ? (
            <ActivityIndicator color={primary} />
          ) : dataPlans.length === 0 ? (
            <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
              {dataType ? 'No plans available.' : 'Select a data type above.'}
            </Text>
          ) : (
            <View style={styles.plansGrid}>
              {dataPlans.map((plan) => (
                <TouchableOpacity
                  key={plan.id}
                  style={[
                    styles.planItem,
                    { backgroundColor: colors.inputBg },
                    selectedPlan?.id === plan.id && { borderColor: primary, borderWidth: 2, backgroundColor: primary + '10' },
                  ]}
                  onPress={() => setSelectedPlan(plan)}
                >
                  <Text style={[styles.planSize, { color: colors.textPrimary }]}>{plan.size || plan.name}</Text>
                  {plan.validity ? (
                    <Text style={[styles.planValidity, { color: colors.textSecondary }]}>{plan.validity}</Text>
                  ) : null}
                  <Text style={[styles.planPrice, { color: primary }]}>₦{plan.price.toLocaleString()}</Text>
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Quantity & Business Name */}
        <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Quantity</Text>
          <View style={styles.qtyRow}>
            <TouchableOpacity
              style={[styles.qtyBtn, { backgroundColor: colors.inputBg }]}
              onPress={() => setQuantity(prev => String(Math.max(1, parseInt(prev || '1') - 1)))}
            >
              <Ionicons name="remove" size={22} color={primary} />
            </TouchableOpacity>
            <TextInput
              style={[styles.qtyInput, { color: colors.textPrimary }]}
              keyboardType="numeric"
              value={quantity}
              onChangeText={setQuantity}
              textAlign="center"
            />
            <TouchableOpacity
              style={[styles.qtyBtn, { backgroundColor: colors.inputBg }]}
              onPress={() => setQuantity(prev => String(parseInt(prev || '0') + 1))}
            >
              <Ionicons name="add" size={22} color={primary} />
            </TouchableOpacity>
          </View>

          <View style={[styles.divider, { backgroundColor: colors.border, marginVertical: 16 }]} />

          <Text style={[styles.label, { color: colors.textSecondary }]}>Business Name (Printed on Card)</Text>
          <TextInput
            style={[styles.textInput, { color: colors.textPrimary, borderColor: colors.border }]}
            placeholder="e.g. My Business"
            placeholderTextColor={colors.textSecondary}
            value={businessName}
            onChangeText={setBusinessName}
          />
        </View>

        {/* Summary & Pay */}
        <View style={[styles.payCard, { backgroundColor: colors.surface }]}>
          <View style={styles.payRow}>
            <View>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Total Amount</Text>
              <Text style={[styles.totalAmt, { color: colors.textPrimary }]}>₦{totalAmount.toLocaleString()}.00</Text>
            </View>
            <Text style={[styles.qtyLabel, { color: colors.textSecondary }]}>{quantity} × Card(s)</Text>
          </View>
          <TouchableOpacity
            onPress={() => setShowPinModal(true)}
            disabled={!selectedPlan || !dataType}
            style={{ marginTop: 8 }}
          >
            <LinearGradient
              colors={!selectedPlan ? [colors.border, colors.border] : ['#3B82F6', '#6366F1']}
              style={styles.payBtn}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Text style={styles.payBtnText}>Purchase Data Card</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <TransactionModal
        visible={showPinModal}
        onClose={() => setShowPinModal(false)}
        onConfirm={handlePurchase}
        isLoading={isLoading}
        amount={totalAmount}
        title="Confirm Data Card Purchase"
        details={[
          { label: 'Service', value: 'Data Card' },
          { label: 'Network', value: network },
          { label: 'Type', value: dataType },
          { label: 'Quantity', value: quantity },
        ]}
      />

      {/* Network Modal */}
      <Modal visible={showNetworkModal} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowNetworkModal(false)}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Select Network</Text>
            <ScrollView>
              {networks.map(item => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.modalItem, { borderBottomColor: colors.border }]}
                  onPress={() => { setNetwork(item.id); setShowNetworkModal(false); }}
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

      {/* Type Modal */}
      <Modal visible={showTypeModal} transparent animationType="fade">
        <TouchableOpacity style={styles.modalOverlay} activeOpacity={1} onPress={() => setShowTypeModal(false)}>
          <View style={[styles.modalContent, { backgroundColor: colors.surface }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Select Data Type</Text>
            <ScrollView>
              {dataTypes.map(item => (
                <TouchableOpacity
                  key={item.id}
                  style={[styles.modalItem, { borderBottomColor: colors.border }]}
                  onPress={() => { setDataType(item.id); setShowTypeModal(false); }}
                >
                  <View style={[styles.modalIcon, { backgroundColor: primary + '15' }]}>
                    <Ionicons name="layers-outline" size={18} color={primary} />
                  </View>
                  <Text style={[styles.modalItemText, { color: colors.textPrimary }]}>{item.name}</Text>
                  {dataType === item.id && <Ionicons name="checkmark-circle" size={20} color={primary} />}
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
  container: { padding: 16, paddingBottom: 40 },
  selectorCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 20, marginBottom: 12 },
  selectorLeft: { flexDirection: 'row', alignItems: 'center' },
  logoWrap: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  iconWrap: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
  selectorTitle: { fontSize: 16, fontWeight: '700' },
  selectorSub: { fontSize: 12, marginTop: 2 },
  sectionCard: { padding: 20, borderRadius: 24, marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '700' },
  emptyText: { fontSize: 14, textAlign: 'center', paddingVertical: 20 },
  plansGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  planItem: { width: '48%', padding: 16, borderRadius: 16, alignItems: 'center' },
  planSize: { fontSize: 15, fontWeight: '800', marginBottom: 4, textAlign: 'center' },
  planValidity: { fontSize: 11, fontWeight: '600', marginBottom: 6 },
  planPrice: { fontSize: 14, fontWeight: '900' },
  qtyRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
  qtyBtn: { width: 48, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
  qtyInput: { flex: 1, fontSize: 24, fontWeight: '900' },
  divider: { height: 1.5, opacity: 0.4 },
  textInput: { borderWidth: 1, borderRadius: 14, paddingHorizontal: 16, paddingVertical: 14, fontSize: 16, fontWeight: '600', marginTop: 8 },
  payCard: { padding: 24, borderRadius: 28, marginTop: 4 },
  payRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 },
  totalAmt: { fontSize: 26, fontWeight: '900', marginTop: 4 },
  qtyLabel: { fontSize: 13, fontWeight: '600' },
  payBtn: { paddingVertical: 18, borderRadius: 18, alignItems: 'center' },
  payBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
  modalContent: { borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, maxHeight: '75%' },
  modalTitle: { fontSize: 20, fontWeight: '900', marginBottom: 24, textAlign: 'center' },
  modalItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 16, borderBottomWidth: 1 },
  modalIcon: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  modalItemText: { flex: 1, fontSize: 16, fontWeight: '700' },
});

