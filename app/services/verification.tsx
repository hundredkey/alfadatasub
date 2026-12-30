import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, ActivityIndicator, Modal
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import apiClient from '../../api/client';
import { useThemeStore } from '../../store/useThemeStore';
import { useAlertStore } from '../../store/useAlertStore';
import TransactionModal from '../../components/TransactionModal';

type VerificationProvider = {
  id: string | number;
  name: string;
  description?: string;
  price?: number;
  color?: string;
};

export default function VerificationScreen() {
  const router = useRouter();
  const { primary, getColors, fonts } = useThemeStore();
  const { showAlert } = useAlertStore();
  const colors = getColors();

  const [providers, setProviders] = useState<VerificationProvider[]>([]);
  const [selectedProvider, setSelectedProvider] = useState('');
  const [slipType, setSlipType] = useState('regular');
  const [verifyMethod, setVerifyMethod] = useState<'idNumber' | 'phone'>('idNumber');
  const [idNumber, setIdNumber] = useState('');
  const [phone, setPhone] = useState('');

  const [isFetching, setIsFetching] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);

  const slipTypes = ['regular', 'premium'];

  useEffect(() => {
    fetchProviders();
  }, []);

  const fetchProviders = async () => {
    try {
      const res = await apiClient.get('/get-verifications-provider');
      const data = Array.isArray(res.data?.data) ? res.data.data
        : Array.isArray(res.data) ? res.data : [];
      const mapped = data.map((p: any) => ({
        id: p.id || p.name || p.service,
        name: p.name || p.service || p.id,
        description: p.description || p.desc || '',
        price: parseFloat(p.price || p.amount || 0),
        color: p.color || null,
      }));
      setProviders(mapped.length ? mapped : fallbackProviders());
      if (mapped.length > 0) setSelectedProvider(String(mapped[0].id));
    } catch {
      const fb = fallbackProviders();
      setProviders(fb);
      setSelectedProvider(String(fb[0].id));
    } finally {
      setIsFetching(false);
    }
  };

  const fallbackProviders = (): VerificationProvider[] => [
    { id: 'NIN Slip', name: 'NIN Slip', description: 'National Identity Number Slip', price: 500, color: '#3B82F6' },
    { id: 'BVN', name: 'BVN Lookup', description: 'Bank Verification Number', price: 300, color: '#10B981' },
    { id: 'CAC', name: 'CAC Search', description: 'Corporate Affairs Commission', price: 800, color: '#F59E0B' },
  ];

  const selected = providers.find(p => String(p.id) === selectedProvider);

  const handleVerify = async (pinValue?: string) => {
    if (!pinValue) return;
    if (!selectedProvider) return showAlert({ title: 'Error', message: 'Select a verification type.', type: 'warning' });

    const lookup = verifyMethod === 'idNumber' ? idNumber : phone;
    if (!lookup) return showAlert({ title: 'Error', message: 'Enter your ID number or phone.', type: 'warning' });

    setIsLoading(true);
    try {
      const payload: any = {
        service: selectedProvider,
        slipType,
        verifyMethod,
        pin: pinValue,
      };
      if (verifyMethod === 'idNumber') payload.idNumber = idNumber;
      else payload.phone = phone;

      const response = await apiClient.post('/nin-bvn', payload);

      if (!response.data?.['request-id'] || response.data?.['request-id'] === 'Not generated') {
          setIsLoading(false);
          showAlert({ title: 'Transaction Failed', message: response.data?.message || 'Transaction could not be processed.', type: 'error' });
          return;
      }

      setIsLoading(false);
      setShowPinModal(false);
      router.push({
        pathname: '/pages/transaction-status',
        params: {
          ...response.data,
          status: response.data?.status || 'success',
          message: response.data?.message || `${selectedProvider} verification successful.`,
          amount: response.data?.amount || selected?.price || 0,
          service: response.data?.service || 'Verification',
        },
      } as any);
    } catch (err: any) {
      setIsLoading(false);
      const errorData = err.response?.data || {};
      showAlert({ title: 'Failed', message: errorData.message || 'A network error occurred.', type: 'error' });
    }
  };

  const verifyStyles = StyleSheet.create({
    container: { padding: 16, paddingBottom: 40 },
    heroBanner: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 20, marginBottom: 16, gap: 16 },
    heroIcon: { width: 52, height: 52, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    heroTitle: { fontSize: 17, fontWeight: '800', fontFamily: fonts.extraBold },
    heroDesc: { fontSize: 13, marginTop: 2, fontFamily: fonts.regular },
    sectionCard: { padding: 20, borderRadius: 24, marginBottom: 12 },
    label: { fontSize: 13, fontWeight: '700', fontFamily: fonts.bold },
    providerGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    providerItem: { width: '31.5%', padding: 12, borderRadius: 18, alignItems: 'center' },
    providerDot: { width: 8, height: 8, borderRadius: 4, marginBottom: 8 },
    providerName: { fontSize: 12, fontWeight: '800', textAlign: 'center', fontFamily: fonts.bold },
    providerDesc: { fontSize: 10, textAlign: 'center', marginTop: 4, fontFamily: fonts.regular },
    providerPrice: { fontSize: 12, fontWeight: '900', marginTop: 6, fontFamily: fonts.extraBold },
    rowOptions: { flexDirection: 'row', gap: 10 },
    rowOpt: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 12, borderRadius: 12, gap: 6, borderWidth: 1, borderColor: 'transparent' },
    rowOptText: { fontSize: 13, fontWeight: '700', fontFamily: fonts.bold },
    divider: { height: 1.5, opacity: 0.4 },
    inputRow: { flexDirection: 'row', alignItems: 'center', borderRadius: 14, borderWidth: 1, paddingHorizontal: 16, height: 56, marginTop: 8 },
    inputFlex: { flex: 1, fontSize: 16, fontWeight: '600', fontFamily: fonts.bold },
    payCard: { padding: 24, borderRadius: 28 },
    payRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
    smallLabel: { fontSize: 12, fontWeight: '600', marginBottom: 4, fontFamily: fonts.semiBold },
    payAmt: { fontSize: 24, fontWeight: '900', fontFamily: fonts.extraBold },
    serviceTag: { paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
    serviceTagText: { fontSize: 13, fontWeight: '800', fontFamily: fonts.extraBold },
    verifyBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 18, borderRadius: 18, gap: 8 },
    verifyBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800', fontFamily: fonts.extraBold },
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={verifyStyles.container} showsVerticalScrollIndicator={false}>

        {/* Header Info */}
        <View style={[verifyStyles.heroBanner, { backgroundColor: primary + '15' }]}>
          <View style={[verifyStyles.heroIcon, { backgroundColor: primary }]}>
            <Ionicons name="shield-checkmark" size={28} color="#FFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[verifyStyles.heroTitle, { color: colors.textPrimary }]}>Identity Verification</Text>
            <Text style={[verifyStyles.heroDesc, { color: colors.textSecondary }]}>
              Verify NIN, BVN, CAC & more instantly
            </Text>
          </View>
        </View>

        {/* Provider Grid */}
        <View style={[verifyStyles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text style={[verifyStyles.label, { color: colors.textSecondary, marginBottom: 16 }]}>Select Service</Text>
          {isFetching ? (
            <ActivityIndicator color={primary} />
          ) : (
            <View style={verifyStyles.providerGrid}>
              {providers.map(p => (
                <TouchableOpacity
                  key={p.id}
                  style={[
                    verifyStyles.providerItem,
                    { backgroundColor: colors.inputBg, borderColor: colors.border, borderWidth: 1 },
                    selectedProvider === String(p.id) && {
                      borderColor: p.color || primary,
                      backgroundColor: (p.color || primary) + '10',
                      borderWidth: 2,
                    },
                  ]}
                  onPress={() => setSelectedProvider(String(p.id))}
                >
                  <View style={[verifyStyles.providerDot, { backgroundColor: p.color || primary }]} />
                  <Text style={[verifyStyles.providerName, { color: colors.textPrimary }]}>{p.name}</Text>
                  {p.description ? (
                    <Text style={[verifyStyles.providerDesc, { color: colors.textSecondary }]} numberOfLines={1}>
                      {p.description}
                    </Text>
                  ) : null}
                  {p.price ? (
                    <Text style={[verifyStyles.providerPrice, { color: p.color || primary }]}>₦{p.price.toLocaleString()}</Text>
                  ) : null}
                </TouchableOpacity>
              ))}
            </View>
          )}
        </View>

        {/* Options */}
        {selectedProvider ? (
          <View style={[verifyStyles.sectionCard, { backgroundColor: colors.surface }]}>

            {/* Slip Type (for NIN) */}
            {selectedProvider.toLowerCase().includes('nin') && (
              <>
                <Text style={[verifyStyles.label, { color: colors.textSecondary, marginBottom: 12 }]}>Slip Type</Text>
                <View style={verifyStyles.rowOptions}>
                  {slipTypes.map(t => (
                    <TouchableOpacity
                      key={t}
                      style={[verifyStyles.rowOpt, { backgroundColor: colors.inputBg },
                        slipType === t && { backgroundColor: primary + '15', borderColor: primary, borderWidth: 2 }
                      ]}
                      onPress={() => setSlipType(t)}
                    >
                      <Text style={[verifyStyles.rowOptText, { color: slipType === t ? primary : colors.textPrimary }]}>
                        {t.charAt(0).toUpperCase() + t.slice(1)}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>

                <View style={[verifyStyles.divider, { backgroundColor: colors.border, marginVertical: 16 }]} />
              </>
            )}

            {/* Verify Method */}
            <Text style={[verifyStyles.label, { color: colors.textSecondary, marginBottom: 12 }]}>Lookup Method</Text>
            <View style={verifyStyles.rowOptions}>
              <TouchableOpacity
                style={[verifyStyles.rowOpt, { backgroundColor: colors.inputBg },
                  verifyMethod === 'idNumber' && { backgroundColor: primary + '15', borderColor: primary, borderWidth: 2 }
                ]}
                onPress={() => setVerifyMethod('idNumber')}
              >
                <Ionicons name="id-card-outline" size={16} color={verifyMethod === 'idNumber' ? primary : colors.textSecondary} />
                <Text style={[verifyStyles.rowOptText, { color: verifyMethod === 'idNumber' ? primary : colors.textPrimary }]}>ID Number</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[verifyStyles.rowOpt, { backgroundColor: colors.inputBg },
                  verifyMethod === 'phone' && { backgroundColor: primary + '15', borderColor: primary, borderWidth: 2 }
                ]}
                onPress={() => setVerifyMethod('phone')}
              >
                <Ionicons name="phone-portrait-outline" size={16} color={verifyMethod === 'phone' ? primary : colors.textSecondary} />
                <Text style={[verifyStyles.rowOptText, { color: verifyMethod === 'phone' ? primary : colors.textPrimary }]}>Phone</Text>
              </TouchableOpacity>
            </View>

            <View style={[verifyStyles.divider, { backgroundColor: colors.border, marginVertical: 16 }]} />

            {/* Input */}
            <Text style={[verifyStyles.label, { color: colors.textSecondary }]}>
              {verifyMethod === 'idNumber' ? 'ID / NIN / BVN Number' : 'Phone Number'}
            </Text>
            <View style={[verifyStyles.inputRow, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
              <Ionicons
                name={verifyMethod === 'idNumber' ? 'id-card-outline' : 'phone-portrait-outline'}
                size={20}
                color={colors.textSecondary}
                style={{ marginRight: 12 }}
              />
              <TextInput
                style={[verifyStyles.inputFlex, { color: colors.textPrimary }]}
                placeholder={verifyMethod === 'idNumber' ? 'Enter ID number' : 'Enter phone number'}
                placeholderTextColor={colors.textSecondary}
                keyboardType="numeric"
                value={verifyMethod === 'idNumber' ? idNumber : phone}
                onChangeText={verifyMethod === 'idNumber' ? setIdNumber : setPhone}
              />
            </View>
          </View>
        ) : null}

        {/* Pay Button */}
        <View style={[verifyStyles.payCard, { backgroundColor: colors.surface }]}>
          <View style={verifyStyles.payRow}>
            <View>
              <Text style={[verifyStyles.smallLabel, { color: colors.textSecondary }]}>Service Fee</Text>
              <Text style={[verifyStyles.payAmt, { color: colors.textPrimary }]}>
                ₦{(selected?.price || 0).toLocaleString()}.00
              </Text>
            </View>
            {selected && (
              <View style={[verifyStyles.serviceTag, { backgroundColor: (selected.color || primary) + '15' }]}>
                <Text style={[verifyStyles.serviceTagText, { color: selected.color || primary }]}>{selected.name}</Text>
              </View>
            )}
          </View>
          <TouchableOpacity
            onPress={() => setShowPinModal(true)}
            disabled={!selectedProvider || !(idNumber || phone)}
          >
            <LinearGradient
              colors={(!selectedProvider || !(idNumber || phone)) ? [colors.border, colors.border] : ['#6366F1', '#8B5CF6']}
              style={verifyStyles.verifyBtn}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Ionicons name="shield-checkmark-outline" size={20} color="#FFF" />
              <Text style={verifyStyles.verifyBtnText}>Verify Now</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <TransactionModal
        visible={showPinModal}
        onClose={() => setShowPinModal(false)}
        onConfirm={handleVerify}
        isLoading={isLoading}
        amount={selected?.price || 0}
        title="Confirm Verification"
        subtitle={`Running ${selectedProvider} verification. Fee: ₦${(selected?.price || 0).toLocaleString()}.`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});

