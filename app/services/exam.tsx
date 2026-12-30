import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Image, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import apiClient from '../../api/client';
import TransactionModal from '../../components/TransactionModal';
import { useAlertStore } from '../../store/useAlertStore';
import { useThemeStore } from '../../store/useThemeStore';

type ExamType = { id: string, name: string, price: number, color?: string, cashback?: number };

export default function ExamScreen() {
  const router = useRouter();
  const { primary, isDarkMode, getColors, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const colors = getColors();
  const { showAlert } = useAlertStore();

  const [exam, setExam] = useState('');
  const [quantity, setQuantity] = useState('1');
  const [pin, setPin] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [isFetchingExams, setIsFetchingExams] = useState(true);
  const [exams, setExams] = useState<ExamType[]>([]);
  const [showPinModal, setShowPinModal] = useState(false);

  useEffect(() => {
    fetchExams();
  }, []);

  const fetchExams = async () => {
    try {
      const res = await apiClient.get('/get-exam-types');
      const data = Array.isArray(res.data?.data) ? res.data.data : Array.isArray(res.data) ? res.data : [];
      setExams(data.map((e: any) => ({
        id: e.id || e.name,
        name: e.name || e.id,
        price: e.price || 0,
        color: e.color || e.type_color || null,
        cashback: e.cashback || e.discount || 20
      })));
      if (data.length > 0 && !exam) setExam(data[0].id || data[0].name);
    } catch (err) {
      setExams([
        { id: 'WAEC', name: 'WAEC', price: 3500, color: '#14B8A6', cashback: 50 },
        { id: 'NECO', name: 'NECO', price: 1200, color: '#F59E0B', cashback: 30 },
        { id: 'NABTEB', name: 'NABTEB', price: 1000, color: '#3B82F6', cashback: 20 },
        { id: 'JAMB', name: 'JAMB', price: 4700, color: '#8B5CF6', cashback: 100 }
      ]);
    } finally {
      setIsFetchingExams(false);
    }
  };

  const selectedExam = (exams || []).find(e => e.id === exam);
  const qtyNum = parseInt(quantity || '0', 10);
  const totalAmount = selectedExam ? selectedExam.price * (isNaN(qtyNum) ? 0 : qtyNum) : 0;
  const totalCashback = selectedExam ? (totalAmount * (selectedExam.cashback || 0)) / 100 : 0;

  const handlePurchase = async (pinValue?: string, onResult?: (success: boolean, message?: string) => void) => {
    const finalPin = pinValue || pin;
    if (!finalPin) return;

    setIsLoading(true);
    try {
      const payload = {
        examType: selectedExam?.id,
        plan: selectedExam?.id,
        quantity: parseInt(quantity),
        amount: String(totalAmount),
        pin: finalPin,
        service: "exam"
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
          message: apiData.message || `${quantity} ${exam} PIN(s) purchased successfully.`,
          amount: apiData.amount || totalAmount,
          service: apiData.service || 'Exam',
        }
      } as any);
      // Reset form after successful transaction
      setExam('');
      setQuantity('1');
      setPin('');

    } catch (err: any) {
      setIsLoading(false);
      setPin('');
      const errorData = err.response?.data || {};
      const msg = errorData.message || (err.message === 'Network Error' ? 'Network error. Please check your internet or check history to see if successful.' : 'An error occurred.');
      onResult?.(false, msg);
      showAlert({ title: 'Failed', message: msg, type: 'error' });
    }
  };

  const EXAM_LOGOS: any = {
    WAEC: require('../../assets/images/exams/waec.png'),
    NECO: require('../../assets/images/exams/neco.png'),
    NABTEB: require('../../assets/images/exams/nabteb.png'),
    JAMB: require('../../assets/images/exams/jamb.png'),
  };

  const styles = StyleSheet.create({
    container: { padding: 16, paddingBottom: 40 },
    providerCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 24, marginBottom: 16 },
    providerInfo: { flexDirection: 'row', alignItems: 'center' },
    logoWrap: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
    providerName: { fontSize: 17, fontWeight: '800', fontFamily: fonts.extraBold },
    providerSub: { fontSize: 12, marginTop: 2, fontFamily: fonts.medium },
    cashbackBadge: { paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    cashbackBadgeTxt: { color: '#059669', fontSize: 11, fontWeight: '800', fontFamily: fonts.bold },
    sectionCard: { padding: 20, borderRadius: 28, marginBottom: 16 },
    label: { fontSize: 13, fontWeight: '700', fontFamily: fonts.bold },
    examGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
    examItem: { width: '48.5%', padding: 16, borderRadius: 24, alignItems: 'center', borderWidth: 1.5, marginBottom: 4 },
    gridLogoWrap: { width: 68, height: 68, borderRadius: 16, justifyContent: 'center', alignItems: 'center', backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 5, elevation: 2, marginBottom: 12 },
    iconDot: { width: 8, height: 8, borderRadius: 4, marginBottom: 8 },
    examLabel: { fontSize: 14, fontWeight: '800', marginBottom: 2, fontFamily: fonts.bold, textAlign: 'center' },
    examPrice: { fontSize: 13, fontWeight: '600', fontFamily: fonts.semiBold, textAlign: 'center' },
    cardCashback: { fontSize: 9, color: '#059669', fontWeight: '700', marginTop: 4, fontFamily: fonts.bold, textAlign: 'center' },
    qtyContainer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 },
    qtyBtn: { width: 48, height: 48, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    qtyInput: { flex: 1, fontSize: 24, fontWeight: '900', fontFamily: fonts.extraBold },
    divider: { height: 1, opacity: 0.1 },
    paymentCard: { padding: 24, borderRadius: 32, marginTop: 8 },
    paymentRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 20 },
    summaryAmount: { fontSize: 24, fontWeight: '900', marginTop: 4, fontFamily: fonts.extraBold },
    cashbackTotalBox: { backgroundColor: '#ECFDF5', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 10 },
    cashbackTotalTxt: { color: '#059669', fontSize: 13, fontWeight: '800', fontFamily: fonts.bold },
    payBtnWrapper: { width: '100%' },
    payBtn: { height: 64, borderRadius: 20, justifyContent: 'center', alignItems: 'center' },
    payBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800', fontFamily: fonts.extraBold }
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={[styles.providerCard, { backgroundColor: colors.surface }]}>
          <View style={styles.providerInfo}>
            <View style={[styles.logoWrap, { backgroundColor: '#FFFFFF', shadowColor: '#000', shadowOpacity: 0.1, shadowRadius: 10, elevation: 5 }]}>
              {selectedExam && selectedExam.id && EXAM_LOGOS[String(selectedExam.id).toUpperCase()] ? (
                <Image source={EXAM_LOGOS[String(selectedExam.id).toUpperCase()]} style={{ width: 36, height: 36 }} resizeMode="contain" />
              ) : (
                <Ionicons name="school" size={26} color={selectedExam?.color || primary} />
              )}
            </View>
            <View>
              <Text style={[styles.providerName, { color: colors.textPrimary }]}>{selectedExam?.name || 'Select Exam Body'}</Text>
              <Text style={[styles.providerSub, { color: colors.textSecondary }]}>Result Checker PINs</Text>
            </View>
          </View>
          <View style={[styles.cashbackBadge, { backgroundColor: '#ECFDF5' }]}>
            <Text style={styles.cashbackBadgeTxt}>+{selectedExam?.cashback}% discount Cashback</Text>
          </View>
        </View>

        <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.label, { color: colors.textSecondary, marginBottom: 16 }]}>Choose Examination Body</Text>
          <View style={styles.examGrid}>
            {isFetchingExams ? <ActivityIndicator color={primary} /> : (exams || []).map(e => (
              <TouchableOpacity
                key={e.id}
                style={[
                  styles.examItem,
                  { backgroundColor: colors.inputBg, borderColor: colors.border },
                  exam === e.id && { borderColor: e.color || primary, borderWidth: 2, backgroundColor: (e.color || primary) + '08' }
                ]}
                onPress={() => setExam(e.id)}
              >
                <View style={[styles.gridLogoWrap, { backgroundColor: '#FFFFFF' }]}>
                  {e.name && EXAM_LOGOS[String(e.name).toUpperCase()] ? (
                    <Image source={EXAM_LOGOS[String(e.name).toUpperCase()]} style={{ width: 48, height: 48 }} resizeMode="contain" />
                  ) : (
                    <Ionicons name="school" size={32} color={e.color || primary} />
                  )}
                </View>
                <Text style={[styles.examLabel, { color: colors.textPrimary }]}>{e.name}</Text>
                <Text style={[styles.examPrice, { color: colors.textSecondary }]}>₦{e.price.toLocaleString()}</Text>
                <Text style={styles.cardCashback}>+ {e.cashback}% Cashback</Text>

                {exam === e.id && (
                  <View style={{ position: 'absolute', top: 10, right: 10 }}>
                    <Ionicons name="checkmark-circle" size={22} color={e.color || primary} />
                  </View>
                )}
              </TouchableOpacity>
            ))}
          </View>
        </View>

        <View style={[styles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text style={[styles.label, { color: colors.textSecondary }]}>Number of PINs</Text>
          <View style={styles.qtyContainer}>
            <TouchableOpacity
              style={[styles.qtyBtn, { backgroundColor: colors.inputBg }]}
              onPress={() => setQuantity(prev => String(Math.max(1, parseInt(prev || '1') - 1)))}
            >
              <Ionicons name="remove" size={24} color={primary} />
            </TouchableOpacity>
            <TextInput
              style={[styles.qtyInput, { color: colors.textPrimary }]}
              keyboardType="numeric"
              value={quantity}
              onChangeText={(text) => setQuantity(text.replace(/[^0-9]/g, ''))}
              textAlign="center"
            />
            <TouchableOpacity
              style={[styles.qtyBtn, { backgroundColor: colors.inputBg }]}
              onPress={() => setQuantity(prev => String(parseInt(prev || '0') + 1))}
            >
              <Ionicons name="add" size={24} color={primary} />
            </TouchableOpacity>
          </View>

        </View>

        <View style={[styles.paymentCard, { backgroundColor: colors.surface }]}>
          <View style={styles.paymentRow}>
            <View>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Total Amount</Text>
              <Text style={[styles.summaryAmount, { color: colors.textPrimary }]}>₦ {totalAmount.toLocaleString()}</Text>
            </View>
            <View style={styles.cashbackTotalBox}>
              <Text style={styles.cashbackTotalTxt}>₦{Math.round(totalCashback).toLocaleString()} Cashback</Text>
            </View>
          </View>
          <TouchableOpacity
            onPress={() => setShowPinModal(true)}
            disabled={!exam || parseInt(quantity) < 1}
            style={styles.payBtnWrapper}
          >
            <LinearGradient
              colors={(!exam || parseInt(quantity) < 1) ? [colors.border, colors.border] : [primary, primary]}
              style={styles.payBtn}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Text style={styles.payBtnText}>Pay ₦{totalAmount.toLocaleString()}</Text>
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
        title="Confirm Purchase"
        details={[
          { label: 'Service', value: 'Exam Result Checker' },
          { label: 'Exam', value: exam },
          { label: 'Quantity', value: quantity },
        ]}
      />

    </View>
  );
}
