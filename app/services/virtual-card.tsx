import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput,
  ScrollView, ActivityIndicator, FlatList, Modal
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import apiClient from '../../api/client';
import { useThemeStore } from '../../store/useThemeStore';
import TransactionModal from '../../components/TransactionModal';

type VirtualCard = {
  id: string | number;
  brand: string;
  last4: string;
  currency?: string;
  balance?: number;
  status?: string;
  expiry?: string;
};

export default function VirtualCardScreen() {
  const router = useRouter();
  const { primary, getColors, fonts } = useThemeStore();
  const colors = getColors();

  const [cards, setCards] = useState<VirtualCard[]>([]);
  const [isFetching, setIsFetching] = useState(true);

  // Add card
  const [cardBrand, setCardBrand] = useState('Visa');
  const [currency, setCurrency] = useState('USD');
  const [amount, setAmount] = useState('');
  const [showAddModal, setShowAddModal] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [isCreating, setIsCreating] = useState(false);

  const brands = ['Visa', 'Mastercard'];
  const currencies = ['USD', 'EUR', 'GBP'];

  useEffect(() => {
    fetchCards();
  }, []);

  const fetchCards = async () => {
    setIsFetching(true);
    try {
      const res = await apiClient.get('/get-cards');
      const data = Array.isArray(res.data?.data) ? res.data.data
        : Array.isArray(res.data?.cards) ? res.data.cards
        : Array.isArray(res.data) ? res.data : [];
      setCards(data.map((c: any) => ({
        id: c.id || c.card_id || Math.random().toString(),
        brand: c.brand || c.card_brand || c.type || 'Visa',
        last4: c.last4 || c.card_last4 || c.pan?.slice(-4) || '****',
        currency: c.currency || 'USD',
        balance: parseFloat(c.balance || c.card_balance || 0),
        status: c.status || 'Active',
        expiry: c.expiry || c.expiry_date || '',
      })));
    } catch {
      setCards([]);
    } finally {
      setIsFetching(false);
    }
  };

  const handleCreateCard = async (pinValue?: string, onResult?: (success: boolean, message?: string) => void) => {
    if (!pinValue) return;
    setIsCreating(true);
    try {
      const payload = {
        brand: cardBrand,
        currency,
        amount: parseFloat(amount) || 0,
        pin: pinValue,
      };
      const res = await apiClient.post('/add-card', payload);
      onResult?.(true, res.data?.message);
      setIsCreating(false);
      setShowPinModal(false);
      setShowAddModal(false);
      setAmount('');
      fetchCards();
    } catch (err: any) {
      setIsCreating(false);
      setShowPinModal(false);
      const errorData = err.response?.data || {};
      const msg = errorData.message || 'Could not create virtual card.';
      onResult?.(false, msg);
      router.push({
        pathname: '/pages/transaction-status',
        params: {
          ...errorData,
          status: 'failed',
          message: msg,
          amount: amount,
          service: 'Virtual Card',
        },
      } as any);
    }
  };

  const brandColor = (brand: string) => {
    if (brand?.toLowerCase().includes('master')) return ['#F59E0B', '#EF4444'];
    return ['#3B82F6', '#6366F1'];
  };

  const vCardStyles = StyleSheet.create({
    container: { padding: 16, paddingBottom: 40 },
    createBtn: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 20, marginBottom: 24 },
    createIcon: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
    createTitle: { fontSize: 15, fontWeight: '800', fontFamily: fonts.extraBold },
    createSub: { fontSize: 12, marginTop: 2, fontFamily: fonts.regular },
    sectionTitle: { fontSize: 18, fontWeight: '900', marginBottom: 16, fontFamily: fonts.extraBold },
    emptyState: { alignItems: 'center', padding: 40, borderRadius: 24 },
    emptyTitle: { fontSize: 18, fontWeight: '800', marginTop: 16, fontFamily: fonts.bold },
    emptyDesc: { fontSize: 14, textAlign: 'center', marginTop: 8, lineHeight: 20, fontFamily: fonts.regular },
    cardItem: { borderRadius: 24, padding: 24, marginBottom: 16 },
    cardTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 24 },
    cardBrand: { color: '#FFF', fontSize: 20, fontWeight: '900', fontFamily: fonts.extraBold },
    statusBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    cardNumber: { color: 'rgba(255,255,255,0.9)', fontSize: 18, fontWeight: '700', letterSpacing: 3, marginBottom: 24, fontFamily: fonts.bold },
    cardBottom: { flexDirection: 'row', justifyContent: 'space-between' },
    cardLabel: { color: 'rgba(255,255,255,0.7)', fontSize: 11, fontWeight: '600', fontFamily: fonts.semiBold },
    cardValue: { color: '#FFF', fontSize: 14, fontWeight: '800', marginTop: 2, fontFamily: fonts.extraBold },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.5)', justifyContent: 'flex-end' },
    modalSheet: { borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, paddingBottom: 40 },
    modalTitle: { fontSize: 22, fontWeight: '900', marginBottom: 24, textAlign: 'center', fontFamily: fonts.extraBold },
    mLabel: { fontSize: 13, fontWeight: '700', marginBottom: 10, fontFamily: fonts.bold },
    optionRow: { flexDirection: 'row', gap: 10, marginBottom: 20 },
    optionBtn: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingVertical: 14, borderRadius: 14, borderWidth: 1, gap: 6 },
    optionText: { fontSize: 14, fontWeight: '700', fontFamily: fonts.bold },
    amountInput: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 14, marginBottom: 24 },
    confirmBtn: { paddingVertical: 18, borderRadius: 18, alignItems: 'center' },
    confirmBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800', fontFamily: fonts.extraBold },
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={vCardStyles.container} showsVerticalScrollIndicator={false}>

        {/* Header Action */}
        <TouchableOpacity
          style={[vCardStyles.createBtn, { backgroundColor: primary + '15', borderColor: primary + '40', borderWidth: 1 }]}
          onPress={() => setShowAddModal(true)}
        >
          <View style={[vCardStyles.createIcon, { backgroundColor: primary }]}>
            <Ionicons name="add" size={22} color="#FFF" />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[vCardStyles.createTitle, { color: colors.textPrimary }]}>Create Virtual Card</Text>
            <Text style={[vCardStyles.createSub, { color: colors.textSecondary }]}>Visa / Mastercard • USD, EUR, GBP</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
        </TouchableOpacity>

        {/* Cards List */}
        <Text style={[vCardStyles.sectionTitle, { color: colors.textPrimary }]}>Your Cards</Text>

        {isFetching ? (
          <ActivityIndicator color={primary} style={{ marginTop: 40 }} />
        ) : cards.length === 0 ? (
          <View style={[vCardStyles.emptyState, { backgroundColor: colors.surface }]}>
            <Ionicons name="card-outline" size={52} color={colors.textSecondary} />
            <Text style={[vCardStyles.emptyTitle, { color: colors.textPrimary }]}>No Virtual Cards Yet</Text>
            <Text style={[vCardStyles.emptyDesc, { color: colors.textSecondary }]}>
              Create your first virtual card for online payments.
            </Text>
          </View>
        ) : (
          cards.map(card => (
            <LinearGradient
              key={card.id}
              colors={brandColor(card.brand) as any}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={vCardStyles.cardItem}
            >
              <View style={vCardStyles.cardTop}>
                <Text style={vCardStyles.cardBrand}>{card.brand}</Text>
                <View style={[vCardStyles.statusBadge, { backgroundColor: card.status === 'Active' ? '#ECFDF5' : '#FEF2F2' }]}>
                  <Text style={{ color: card.status === 'Active' ? '#059669' : '#DC2626', fontSize: 11, fontWeight: '800', fontFamily: fonts.extraBold }}>
                    {card.status || 'Active'}
                  </Text>
                </View>
              </View>
              <Text style={vCardStyles.cardNumber}>•••• •••• •••• {card.last4}</Text>
              <View style={vCardStyles.cardBottom}>
                <View>
                  <Text style={vCardStyles.cardLabel}>Currency</Text>
                  <Text style={vCardStyles.cardValue}>{card.currency || 'USD'}</Text>
                </View>
                {card.expiry ? (
                  <View>
                    <Text style={vCardStyles.cardLabel}>Expires</Text>
                    <Text style={vCardStyles.cardValue}>{card.expiry}</Text>
                  </View>
                ) : null}
                {card.balance !== undefined ? (
                  <View>
                    <Text style={vCardStyles.cardLabel}>Balance</Text>
                    <Text style={vCardStyles.cardValue}>{card.currency} {card.balance?.toFixed(2)}</Text>
                  </View>
                ) : null}
              </View>
            </LinearGradient>
          ))
        )}
      </ScrollView>

      {/* Create Card Modal */}
      <Modal visible={showAddModal} transparent animationType="slide">
        <TouchableOpacity style={vCardStyles.modalOverlay} activeOpacity={1} onPress={() => setShowAddModal(false)}>
          <View style={[vCardStyles.modalSheet, { backgroundColor: colors.surface }]}>
            <Text style={[vCardStyles.modalTitle, { color: colors.textPrimary }]}>Create Virtual Card</Text>

            {/* Brand Selector */}
            <Text style={[vCardStyles.mLabel, { color: colors.textSecondary }]}>Card Brand</Text>
            <View style={vCardStyles.optionRow}>
              {brands.map(b => (
                <TouchableOpacity
                  key={b}
                  style={[vCardStyles.optionBtn, { backgroundColor: colors.inputBg, borderColor: colors.border },
                    cardBrand === b && { borderColor: primary, backgroundColor: primary + '15', borderWidth: 2 }
                  ]}
                  onPress={() => setCardBrand(b)}
                >
                  <Ionicons name={b === 'Visa' ? 'card-outline' : 'card'} size={20} color={cardBrand === b ? primary : colors.textSecondary} />
                  <Text style={[vCardStyles.optionText, { color: cardBrand === b ? primary : colors.textPrimary }]}>{b}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Currency Selector */}
            <Text style={[vCardStyles.mLabel, { color: colors.textSecondary }]}>Currency</Text>
            <View style={vCardStyles.optionRow}>
              {currencies.map(c => (
                <TouchableOpacity
                  key={c}
                  style={[vCardStyles.optionBtn, { backgroundColor: colors.inputBg, borderColor: colors.border },
                    currency === c && { borderColor: primary, backgroundColor: primary + '15', borderWidth: 2 }
                  ]}
                  onPress={() => setCurrency(c)}
                >
                  <Text style={[vCardStyles.optionText, { color: currency === c ? primary : colors.textPrimary }]}>{c}</Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Amount */}
            <Text style={[vCardStyles.mLabel, { color: colors.textSecondary }]}>Funding Amount (₦)</Text>
            <View style={[vCardStyles.amountInput, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
              <Text style={[{ fontSize: 20, fontWeight: '900', color: colors.textSecondary, marginRight: 8, fontFamily: fonts.extraBold }]}>₦</Text>
              <TextInput
                style={[{ flex: 1, fontSize: 20, fontWeight: '900', color: colors.textPrimary, fontFamily: fonts.extraBold }]}
                placeholder="0.00"
                placeholderTextColor={colors.textSecondary}
                keyboardType="numeric"
                value={amount}
                onChangeText={setAmount}
              />
            </View>

            <TouchableOpacity
              onPress={() => setShowPinModal(true)}
              disabled={!amount}
            >
              <LinearGradient
                colors={!amount ? [colors.border, colors.border] : ['#3B82F6', '#6366F1']}
                style={vCardStyles.confirmBtn}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
              >
                <Text style={vCardStyles.confirmBtnText}>Create Card</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </TouchableOpacity>
      </Modal>

      <TransactionModal
        visible={showPinModal}
        onClose={() => setShowPinModal(false)}
        onConfirm={handleCreateCard}
        isLoading={isCreating}
        amount={parseFloat(amount) || 0}
        title="Confirm Card Creation"
        subtitle={`Create a ${cardBrand} virtual card in ${currency}${amount ? `, funded with ₦${parseFloat(amount).toLocaleString()}` : ''}.`}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});

