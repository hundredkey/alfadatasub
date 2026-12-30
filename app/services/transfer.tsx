import React, { useState, useEffect } from 'react';
import {
  View, Text, StyleSheet, TouchableOpacity, TextInput, Platform, StatusBar, ScrollView, ActivityIndicator, Modal, FlatList
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import apiClient from '../../api/client';
import { useThemeStore } from '../../store/useThemeStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useAlertStore } from '../../store/useAlertStore';
import TransactionModal from '../../components/TransactionModal';
import { useBeneficiaries } from '../../hooks/useBeneficiaries';
import { BeneficiaryDropdown, BeneficiaryManageModal, Beneficiary } from '../../components/BeneficiaryComponents';

interface Bank {
  code: string;
  name: string;
}

export default function TransferScreen() {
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
  const { user } = useAuthStore();
  const { showAlert } = useAlertStore();
  const colors = getColors();

  const [source, setSource] = useState<'wallet' | 'cashback'>('wallet');
  const [bank, setBank] = useState<Bank | null>(null);
  const [accountNumber, setAccountNumber] = useState('');
  const [amount, setAmount] = useState('');
  const [accountName, setAccountName] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);
  const [showBankModal, setShowBankModal] = useState(false);
  const [bankSearch, setBankSearch] = useState('');
  const [banks, setBanks] = useState<Bank[]>([]);
  const [loadingBanks, setLoadingBanks] = useState(false);
  const [charge, setCharge] = useState(50);

  const [beneficiaryName, setBeneficiaryName] = useState('');
  const [showNameInput, setShowNameInput] = useState(false);
  const [showBeneficiaryModal, setShowBeneficiaryModal] = useState(false);
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);

  const { beneficiaries, isLoading: isFetchingBen, addBeneficiary, deleteBeneficiary } = useBeneficiaries('transfer');

  useEffect(() => {
    fetchBanks();
    fetchCharge();
  }, []);

  const fetchBanks = async () => {
    setLoadingBanks(true);
    try {
      const res = await apiClient.get('/get-banks');
      if (Array.isArray(res.data)) {
        const seen = new Set();
        const unique = res.data.filter((b: Bank) => {
          if (seen.has(b.code)) return false;
          seen.add(b.code);
          return true;
        });
        setBanks(unique);
      }
    } catch (err) {
      console.error('Failed to fetch banks:', err);
    } finally {
      setLoadingBanks(false);
    }
  };

  const fetchCharge = async () => {
    try {
      const res = await apiClient.get('/get-transfer-charge');
      if (res.data?.charge) setCharge(res.data.charge);
    } catch (err) {}
  };

  const verifyAccount = async (accNum: string, bankCode: string) => {
    setIsVerifying(true);
    setAccountName(null);
    try {
      const res = await apiClient.post('/validate-account', {
        bank: bankCode,
        accountNumber: accNum,
      });
      if (res.data?.name) setAccountName(res.data.name);
    } catch (err) {
      setAccountName(null);
    } finally {
      setIsVerifying(false);
    }
  };

  const handleAccountChange = (text: string) => {
    setAccountNumber(text);
    setAccountName(null);
    setIsDropdownVisible(text.length > 2);
    if (text.length === 10 && bank) {
      verifyAccount(text, bank.code);
    }
  };

  const handleBankSelect = (selected: Bank) => {
    setBank(selected);
    setShowBankModal(false);
    setBankSearch('');
    if (accountNumber.length === 10) {
      verifyAccount(accountNumber, selected.code);
    }
  };

  const handleTransfer = async (pinValue: string, onResult?: (success: boolean, message?: string) => void) => {
    setIsLoading(true);
    try {
      const res = await apiClient.post('/fund-transfer', {
        bank: bank?.code,
        amount,
        accountNumber,
        source,
        pin: pinValue,
      });

      const apiData = res.data || {};
      const status = apiData.status?.toLowerCase();
      
      // If status is missing, it's a failure according to user requirements
      const isActuallySuccess = (status === 'success' || status === 'completed' || status === 'processing');

      if (!isActuallySuccess) {
        setIsLoading(false);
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
          message: apiData.message || `₦${amount} sent to ${accountName}.`,
          amount: apiData.amount || amount,
          service: apiData.service || 'Bank Transfer',
        },
      } as any);
      // Reset form after successful transaction
      setBank(null);
      setAccountNumber('');
      setAmount('');
      setAccountName(null);
      setBeneficiaryName('');
      setShowNameInput(false);
      setIsDropdownVisible(false);
    } catch (err: any) {
      setIsLoading(false);
      const errorData = err.response?.data || {};
      const msg = errorData.message || (err.message === 'Network Error' ? 'Network error. Please check your internet or check history to see if successful.' : 'An error occurred.');
      onResult?.(false, msg);
      showAlert({ title: 'Failed', message: msg, type: 'error' });
    }
  };

  const filteredBanks = banks.filter(b =>
    b.name.toLowerCase().includes(bankSearch.toLowerCase())
  );

  const canProceed = bank && accountName && amount && parseFloat(amount) > 0;

  const styles = StyleSheet.create({
    heroFull: { paddingTop: 20, paddingBottom: 30, paddingHorizontal: 20, position: 'relative', overflow: 'hidden', minHeight: 200 },
    headerActions: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 15, marginBottom: 15, zIndex: 10 },
    actionBtn: { width: 40, height: 40, borderRadius: 12, backgroundColor: 'rgba(255,255,255,0.15)', justifyContent: 'center', alignItems: 'center' },
    decoCircle1: { position: 'absolute', width: 140, height: 140, borderRadius: 70, backgroundColor: 'rgba(255,255,255,0.1)', top: -30, right: -40 },
    decoCircle2: { position: 'absolute', width: 80, height: 80, borderRadius: 40, backgroundColor: 'rgba(255,255,255,0.08)', bottom: -20, left: 10 },
    heroTop: { flexDirection: 'row', alignItems: 'center', zIndex: 1, marginBottom: 24 },
    heroIconBox: { width: 56, height: 56, borderRadius: 18, backgroundColor: 'rgba(255,255,255,0.2)', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
    heroLabel: { fontSize: 24, fontWeight: '900', color: '#FFF', fontFamily: fonts.extraBold },
    chargeBanner: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 4, backgroundColor: 'rgba(0,0,0,0.15)', alignSelf: 'flex-start', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 12 },
    chargeBannerText: { color: '#FFF', fontSize: 11, fontWeight: '700', fontFamily: fonts.bold },
    heroSourceGrid: { flexDirection: 'row', gap: 12, zIndex: 1 },
    glassSourceCard: { flex: 1, borderRadius: 20, padding: 16, position: 'relative', borderWidth: 1, borderColor: 'rgba(255,255,255,0.15)' },
    glassSourceLabel: { color: 'rgba(255,255,255,0.65)', fontSize: 10, fontWeight: '800', textTransform: 'uppercase', marginBottom: 4, fontFamily: fonts.extraBold },
    glassSourceBal: { color: '#FFF', fontSize: 18, fontWeight: '900', fontFamily: fonts.extraBold },
    glassActiveDot: { position: 'absolute', top: 14, right: 14, width: 10, height: 10, borderRadius: 5, backgroundColor: '#FFF', shadowColor: '#FFF', shadowOpacity: 0.5, shadowRadius: 4, elevation: 3 },
    formContainer: { padding: 16, paddingBottom: 40 },
    mainForm: { borderRadius: 32, padding: 24, shadowColor: '#000', shadowOpacity: 0.05, shadowOffset: { width: 0, height: 5 }, shadowRadius: 15, elevation: 3 },
    fieldLabel: { fontSize: 12, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 0.5, marginBottom: 8, paddingLeft: 4, fontFamily: fonts.bold },
    selectorBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 6, paddingRight: 16, borderRadius: 18, borderWidth: 1.5 },
    selectorMain: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    selectorIcon: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    selectorText: { fontSize: 15, fontWeight: '700', fontFamily: fonts.bold },
    inputWrapper: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, height: 58, borderRadius: 18, borderWidth: 1.5 },
    fieldInput: { flex: 1, fontSize: 16, fontWeight: '800', letterSpacing: 1, fontFamily: fonts.extraBold },
    saveBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 8, paddingHorizontal: 14, borderRadius: 10, alignSelf: 'flex-start', marginTop: 12 },
    saveBtnText: { fontSize: 12, fontWeight: '800', fontFamily: fonts.extraBold },
    verifiedCard: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 16, borderWidth: 1, marginTop: 16 },
    verifiedIcon: { width: 24, height: 24, borderRadius: 12, justifyContent: 'center', alignItems: 'center' },
    verifiedName: { fontSize: 15, fontWeight: '900', color: '#10B981', fontFamily: fonts.extraBold },
    verifiedSub: { fontSize: 11, fontWeight: '500', fontFamily: fonts.regular },
    amountBox: { flexDirection: 'row', alignItems: 'center', height: 64, borderRadius: 18, borderWidth: 1.5, overflow: 'hidden' },
    amountPrefix: { width: 50, height: '100%', justifyContent: 'center', alignItems: 'center' },
    amountPrefixText: { color: '#FFF', fontSize: 20, fontWeight: '900', fontFamily: fonts.extraBold },
    mainAmountInput: { flex: 1, fontSize: 26, fontWeight: '900', paddingHorizontal: 16, fontFamily: fonts.extraBold },
    chargeChip: { flexDirection: 'row', alignItems: 'center', gap: 6, padding: 12, borderRadius: 14, marginTop: 16 },
    chargeText: { fontSize: 12, fontWeight: '600', lineHeight: 18, fontFamily: fonts.semiBold },
    mainSubmitBtn: { marginTop: 24 },
    submitGrad: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', height: 60, borderRadius: 20, paddingHorizontal: 20 },
    submitLabel: { color: '#FFF', fontSize: 17, fontWeight: '900', fontFamily: fonts.extraBold },
    submitIconBox: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center' },
    modalOverlay: { flex: 1, backgroundColor: 'rgba(0,0,0,0.6)', justifyContent: 'flex-end' },
    modalContainer: { borderTopLeftRadius: 32, borderTopRightRadius: 32, padding: 24, maxHeight: '85%' },
    modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    modalTitle: { fontSize: 22, fontWeight: '900', fontFamily: fonts.extraBold },
    searchBox: { flexDirection: 'row', alignItems: 'center', borderRadius: 16, paddingHorizontal: 16, height: 54, marginBottom: 16, gap: 12, borderWidth: 1.5 },
    searchInput: { flex: 1, fontSize: 16, fontWeight: '600', fontFamily: fonts.bold },
    bankItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, gap: 14 },
    bankInitial: { width: 44, height: 44, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
    bankInitialText: { fontWeight: '900', fontSize: 18, fontFamily: fonts.extraBold },
    bankName: { flex: 1, fontSize: 16, fontWeight: '700', fontFamily: fonts.bold },
    nameInputRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5, borderRadius: 16, paddingHorizontal: 12, height: 54, marginTop: 12, gap: 10 },
    nameInput: { flex: 1, fontSize: 14, fontWeight: '700', fontFamily: fonts.bold },
    doneBtn: { paddingHorizontal: 16, paddingVertical: 8, borderRadius: 10 },
    doneBtnText: { color: '#FFF', fontWeight: '900', fontSize: 13, fontFamily: fonts.extraBold }
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">

        <LinearGradient colors={[primary, secondary]} style={styles.heroFull} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
          <View style={styles.decoCircle1} />
          <View style={styles.decoCircle2} />
          
          <View style={styles.headerActions}>
            <TouchableOpacity onPress={() => router.back()} style={styles.actionBtn}>
              <Ionicons name="arrow-back" size={24} color="#FFF" />
            </TouchableOpacity>
            <TouchableOpacity onPress={() => router.push('/(tabs)/transactions')} style={styles.actionBtn}>
              <Ionicons name="reader-outline" size={24} color="#FFF" />
            </TouchableOpacity>
          </View>

          <View style={styles.heroTop}>
            <View style={styles.heroIconBox}>
              <Ionicons name="swap-horizontal" size={28} color="#FFF" />
            </View>
            <View>
              <Text style={styles.heroLabel}>Bank Transfer</Text>
              <View style={styles.chargeBanner}>
                <Ionicons name="information-circle" size={12} color="rgba(255,255,255,0.9)" />
                <Text style={styles.chargeBannerText}>Charge: {charge > 0 ? `₦${charge}` : 'Free'}</Text>
              </View>
            </View>
          </View>

          <View style={styles.heroSourceGrid}>
            <TouchableOpacity
              activeOpacity={0.7}
              style={[
                styles.glassSourceCard, 
                { backgroundColor: source === 'wallet' ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.1)' }
              ]}
              onPress={() => setSource('wallet')}
            >
              <Text style={styles.glassSourceLabel}>Wallet Balance</Text>
              <Text style={styles.glassSourceBal}>₦{parseFloat(user?.wallet || '0').toLocaleString()}</Text>
              {source === 'wallet' && <View style={styles.glassActiveDot} />}
            </TouchableOpacity>

            <TouchableOpacity
              activeOpacity={0.7}
              style={[
                styles.glassSourceCard, 
                { backgroundColor: source === 'cashback' ? 'rgba(255,255,255,0.25)' : 'rgba(255,255,255,0.1)' }
              ]}
              onPress={() => setSource('cashback')}
            >
              <Text style={styles.glassSourceLabel}>Cashback</Text>
              <Text style={styles.glassSourceBal}>₦{parseFloat(user?.cashback || '0').toLocaleString()}</Text>
              {source === 'cashback' && <View style={[styles.glassActiveDot, { backgroundColor: '#10B981' }]} />}
            </TouchableOpacity>
          </View>
        </LinearGradient>

        <View style={styles.formContainer}>
          <View style={[styles.mainForm, { backgroundColor: colors.surface }]}>
          <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>Destination Bank</Text>
          <TouchableOpacity
            style={[styles.selectorBtn, { backgroundColor: colors.inputBg, borderColor: bank ? primary : colors.border }]}
            onPress={() => setShowBankModal(true)}
          >
            <View style={styles.selectorMain}>
               <View style={[styles.selectorIcon, { backgroundColor: bank ? primary + '20' : colors.border + '30' }]}>
                  <Ionicons name="business" size={20} color={bank ? primary : colors.textSecondary} />
               </View>
               <Text style={[styles.selectorText, { color: bank ? colors.textPrimary : colors.textSecondary }]}>
                 {bank ? bank.name : 'Choose destination bank'}
               </Text>
            </View>
            <Ionicons name="chevron-down" size={20} color={colors.textSecondary} />
          </TouchableOpacity>

          <Text style={[styles.fieldLabel, { color: colors.textSecondary, marginTop: 16 }]}>Account Number</Text>
          <View style={{ zIndex: 10, elevation: 10 }}>
            <View style={[styles.inputWrapper, { backgroundColor: colors.inputBg, borderColor: accountName ? '#10B981' : colors.border }]}>
               <Ionicons name="card-outline" size={20} color={accountName ? '#10B981' : colors.textSecondary} style={{ marginRight: 12 }} />
               <TextInput
                 style={[styles.fieldInput, { color: colors.textPrimary }]}
                 placeholder="10-digit account number"
                 placeholderTextColor={colors.textSecondary}
                 keyboardType="numeric"
                 maxLength={10}
                 value={accountNumber}
                 onChangeText={handleAccountChange}
                 onFocus={() => setIsDropdownVisible(accountNumber.length > 2)}
                 onBlur={() => setTimeout(() => setIsDropdownVisible(false), 500)}
               />
               {isVerifying && <ActivityIndicator size="small" color={primary} />}
            </View>

            <BeneficiaryDropdown
              visible={isDropdownVisible}
              beneficiaries={beneficiaries}
              searchText={accountNumber}
              onViewAll={() => setShowBeneficiaryModal(true)}
              onSelect={(b: Beneficiary) => {
                setAccountNumber(b.phone);
                setIsDropdownVisible(false);
                if (bank) verifyAccount(b.phone, bank.code);
              }}
            />
          </View>

          {!beneficiaries.some(b => b.phone === accountNumber) && accountName && accountNumber.length === 10 && !showNameInput && (
            <TouchableOpacity
              style={[styles.saveBtn, { backgroundColor: primary + '15' }]}
              onPress={() => {
                setBeneficiaryName(accountName);
                setShowNameInput(true);
              }}
            >
              <Ionicons name="person-add-outline" size={14} color={primary} />
              <Text style={[styles.saveBtnText, { color: primary }]}>Save Beneficiary</Text>
            </TouchableOpacity>
          )}

          {showNameInput && (
            <View style={[styles.nameInputRow, { backgroundColor: colors.inputBg, borderColor: primary }]}>
              <TextInput
                style={[styles.nameInput, { color: colors.textPrimary }]}
                placeholder="Beneficiary Name"
                placeholderTextColor={colors.textSecondary}
                value={beneficiaryName}
                onChangeText={setBeneficiaryName}
                autoFocus
              />
              <TouchableOpacity
                onPress={async () => {
                  if (beneficiaryName) {
                    await addBeneficiary(beneficiaryName, accountNumber);
                  }
                  setShowNameInput(false);
                }}
                style={[styles.doneBtn, { backgroundColor: primary }]}
              >
                <Text style={styles.doneBtnText}>Done</Text>
              </TouchableOpacity>
            </View>
          )}

          {accountName && !isVerifying && (
            <View style={[styles.verifiedCard, { backgroundColor: '#10B98110', borderColor: '#10B98130' }]}>
              <View style={[styles.verifiedIcon, { backgroundColor: '#10B981' }]}>
                  <Ionicons name="checkmark" size={12} color="#FFF" />
              </View>
              <View>
                <Text style={styles.verifiedName}>{accountName}</Text>
                <Text style={[styles.verifiedSub, { color: colors.textSecondary }]}>Account verified successfully</Text>
              </View>
            </View>
          )}

          <Text style={[styles.fieldLabel, { color: colors.textSecondary, marginTop: 16 }]}>Amount (₦)</Text>
          <View style={[styles.amountBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
            <View style={[styles.amountPrefix, { backgroundColor: primary }]}>
              <Text style={styles.amountPrefixText}>₦</Text>
            </View>
            <TextInput
              style={[styles.mainAmountInput, { color: colors.textPrimary }]}
              placeholder="0.00"
              placeholderTextColor={colors.textSecondary}
              keyboardType="decimal-pad"
              value={amount}
              onChangeText={setAmount}
            />
          </View>

          {amount.length > 0 && charge > 0 && (
            <View style={[styles.chargeChip, { backgroundColor: colors.inputBg }]}>
              <Ionicons name="information-circle-outline" size={14} color={colors.textSecondary} />
              <Text style={[styles.chargeText, { color: colors.textSecondary }]}>
                Transfer fee: ₦{charge} · Total deduction: ₦{(parseFloat(amount || '0') + charge).toFixed(2)}
              </Text>
            </View>
          )}

          <TouchableOpacity
            style={[styles.mainSubmitBtn, !canProceed && { opacity: 0.5 }]}
            onPress={() => setShowPinModal(true)}
            disabled={!canProceed}
          >
            <LinearGradient colors={[primary, secondary]} style={styles.submitGrad} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }}>
              <Text style={styles.submitLabel}>Complete Transfer</Text>
              <View style={styles.submitIconBox}>
                <Ionicons name="arrow-forward" size={20} color={primary} />
              </View>
            </LinearGradient>
          </TouchableOpacity>
        </View>
        <BeneficiaryManageModal
          visible={showBeneficiaryModal}
          onClose={() => setShowBeneficiaryModal(false)}
          beneficiaries={beneficiaries}
          isLoading={isFetchingBen}
          onDelete={deleteBeneficiary}
          onSelect={(b: Beneficiary) => {
            setAccountNumber(b.phone);
            if (bank) verifyAccount(b.phone, bank.code);
            setShowBeneficiaryModal(false);
          }}
        />
        </View>
      </ScrollView>

      <Modal visible={showBankModal} animationType="slide" transparent>
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContainer, { backgroundColor: colors.surface }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.textPrimary }]}>Select Bank</Text>
              <TouchableOpacity onPress={() => { setShowBankModal(false); setBankSearch(''); }}>
                <Ionicons name="close" size={24} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>
            <View style={[styles.searchBox, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
              <Ionicons name="search" size={18} color={colors.textSecondary} />
              <TextInput
                style={[styles.searchInput, { color: colors.textPrimary }]}
                placeholder="Search bank..."
                placeholderTextColor={colors.textSecondary}
                value={bankSearch}
                onChangeText={setBankSearch}
                autoFocus
              />
            </View>
            <FlatList
              data={filteredBanks}
              keyExtractor={(item) => item.code}
              renderItem={({ item }) => (
                <TouchableOpacity
                  style={[styles.bankItem, { borderBottomColor: colors.border }]}
                  onPress={() => handleBankSelect(item)}
                >
                  <View style={[styles.bankInitial, { backgroundColor: primary + '15' }]}>
                    <Text style={[styles.bankInitialText, { color: primary }]}>{item.name[0]}</Text>
                  </View>
                  <Text style={[styles.bankName, { color: colors.textPrimary }]}>{item.name}</Text>
                  {bank?.code === item.code && <Ionicons name="checkmark-circle" size={18} color={primary} />}
                </TouchableOpacity>
              )}
              showsVerticalScrollIndicator={false}
            />
          </View>
        </View>
      </Modal>

      <TransactionModal
        visible={showPinModal}
        onClose={() => setShowPinModal(false)}
        onConfirm={(pinValue, onResult) => handleTransfer(pinValue, onResult)}
        isLoading={isLoading}
        amount={amount}
        title="Confirm Transfer"
        details={[
          { label: 'Service', value: 'Bank Transfer' },
          { label: 'Bank', value: bank?.name },
          { label: 'Account Name', value: accountName },
          { label: 'Amount', value: `₦${Number(amount || 0).toLocaleString()}` },
        ]}
      />
    </View>
  );
}
