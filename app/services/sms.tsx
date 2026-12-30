import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import apiClient from '../../api/client';
import TransactionModal from '../../components/TransactionModal';
import { useAlertStore } from '../../store/useAlertStore';
import { useThemeStore } from '../../store/useThemeStore';


export default function BulkSMSScreen() {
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
  const { showAlert } = useAlertStore();
  const colors = getColors();

  const [sender, setSender] = useState('');
  const [subject, setSubject] = useState('');
  const [recipients, setRecipients] = useState('');
  const [message, setMessage] = useState('');
  const [pin, setPin] = useState('');

  const [isLoading, setIsLoading] = useState(false);
  const [showPinModal, setShowPinModal] = useState(false);

  // Simple pricing: ₦2 per recipient
  const recipientCount = recipients.split(',').filter(r => r.trim().length > 0).length;
  const totalAmount = recipientCount * 2;

  const handleSend = async (pinValue?: string, onResult?: (success: boolean, message?: string) => void) => {
    const finalPin = pinValue || pin;
    if (!finalPin) return;

    if (!sender || !message || !recipients) {
      showAlert({
        title: 'Error',
        message: 'Please fill in all required fields.',
        type: 'warning'
      });
      return;
    }

    setIsLoading(true);
    try {
      const payload = {
        sender,
        subject: subject || 'No Subject',
        message,
        amount: String(totalAmount),
        bulkPhones: recipients.replace(/\n/g, ',').replace(/\s+/g, '').trim(),
        pin: finalPin,
        service: 'sms'
      };

      const response = await apiClient.post('/purchase', payload);
      const apiData = response.data || {};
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
          message: apiData.message || 'Bulk SMS sent successfully.',
          amount: apiData.amount || totalAmount,
          service: apiData.service || 'Bulk SMS',
        }
      } as any);
      // Reset form after successful transaction
      setSender('');
      setSubject('');
      setRecipients('');
      setMessage('');
      setPin('');

    } catch (err: any) {
      setIsLoading(false);
      const errorData = err.response?.data || {};
      const msg = errorData.message || (err.message === 'Network Error' ? 'Network error. Please check your internet or check history to see if successful.' : 'An error occurred.');
      onResult?.(false, msg);
      showAlert({ title: 'Failed', message: msg, type: 'error' });
    }
  };

  const smsStyles = StyleSheet.create({
    container: { padding: 16, paddingBottom: 40 },
    providerCard: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', padding: 16, borderRadius: 18, marginBottom: 16 },
    providerInfo: { flexDirection: 'row', alignItems: 'center' },
    logoWrap: { width: 44, height: 44, borderRadius: 12, justifyContent: 'center', alignItems: 'center', marginRight: 14 },
    providerName: { fontSize: 17, fontWeight: '800', fontFamily: fonts.extraBold },
    providerSub: { fontSize: 12, marginTop: 2, fontFamily: fonts.regular },
    sectionCard: { padding: 20, borderRadius: 24, marginBottom: 16 },
    label: { fontSize: 13, fontWeight: '700', fontFamily: fonts.bold },
    subLabel: { fontSize: 11, fontWeight: '600', marginBottom: 4, fontFamily: fonts.semiBold },
    flexRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
    badge: { backgroundColor: '#F1F5F9', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
    badgeTxt: { fontSize: 11, fontWeight: '800', color: '#64748B', fontFamily: fonts.extraBold },
    inputGroup: {},
    mainInput: { fontSize: 24, fontWeight: '900', marginTop: 4, fontFamily: fonts.extraBold },
    subInput: { fontSize: 16, fontWeight: '700', marginTop: 4, fontFamily: fonts.bold },
    textArea: { height: 100, borderRadius: 16, padding: 12, fontSize: 15, fontWeight: '600', textAlignVertical: 'top', fontFamily: fonts.medium },
    textAreaLarge: { height: 160, borderRadius: 16, padding: 16, fontSize: 16, fontWeight: '600', textAlignVertical: 'top', fontFamily: fonts.medium },
    divider: { height: 1.5, opacity: 0.5 },
    paymentCard: { padding: 24, borderRadius: 28, marginTop: 8 },
    paymentRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 },
    summaryAmount: { fontSize: 24, fontWeight: '900', fontFamily: fonts.extraBold },
    payBtnWrapper: { width: '100%' },
    payBtn: { paddingVertical: 16, borderRadius: 20, alignItems: 'center' },
    payBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800', fontFamily: fonts.extraBold }
  });

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>

      <ScrollView contentContainerStyle={smsStyles.container} showsVerticalScrollIndicator={false}>
        {/* SMS Header Card */}
        <TouchableOpacity style={[smsStyles.providerCard, { backgroundColor: colors.surface }]}>
          <View style={smsStyles.providerInfo}>
            <View style={[smsStyles.logoWrap, { backgroundColor: colors.inputBg }]}>
              <Ionicons name="mail-open" size={20} color={'#8B5CF6'} />
            </View>
            <View>
              <Text style={[smsStyles.providerName, { color: colors.textPrimary }]}>Cloud Messaging</Text>
              <Text style={[smsStyles.providerSub, { color: colors.textSecondary }]}>Connect with everyone instantly</Text>
            </View>
          </View>
          <Ionicons name="flash-outline" size={20} color={'#8B5CF6'} />
        </TouchableOpacity>

        {/* Sender Info Card */}
        <View style={[smsStyles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text style={[smsStyles.label, { color: colors.textSecondary, marginBottom: 16 }]}>Sender Details</Text>
          <View style={smsStyles.inputGroup}>
            <Text style={[smsStyles.subLabel, { color: colors.textSecondary }]}>Sender ID (Max 11 characters)</Text>
            <TextInput
              style={[smsStyles.mainInput, { color: colors.textPrimary }]}
              placeholder="Sender Name"
              placeholderTextColor={colors.textSecondary}
              maxLength={11}
              value={sender}
              onChangeText={setSender}
            />
          </View>

          <View style={[smsStyles.divider, { backgroundColor: colors.border, marginVertical: 16 }]} />

          <View style={smsStyles.inputGroup}>
            <Text style={[smsStyles.subLabel, { color: colors.textSecondary }]}>Message Subject</Text>
            <TextInput
              style={[smsStyles.subInput, { color: colors.textPrimary }]}
              placeholder="Main Topic"
              placeholderTextColor={colors.textSecondary}
              value={subject}
              onChangeText={setSubject}
            />
          </View>
        </View>

        {/* Recipients Card */}
        <View style={[smsStyles.sectionCard, { backgroundColor: colors.surface }]}>
          <View style={smsStyles.flexRow}>
            <Text style={[smsStyles.label, { color: colors.textSecondary }]}>Recipients</Text>
            <View style={smsStyles.badge}>
              <Text style={smsStyles.badgeTxt}>{recipientCount} Contacts</Text>
            </View>
          </View>
          <TextInput
            style={[smsStyles.textArea, { color: colors.textPrimary, backgroundColor: colors.inputBg }]}
            placeholder="Enter numbers separated by comma (e.g. 0803..., 0905...)"
            placeholderTextColor={colors.textSecondary}
            multiline
            numberOfLines={4}
            value={recipients}
            onChangeText={setRecipients}
          />
        </View>

        {/* Message Content Card */}
        <View style={[smsStyles.sectionCard, { backgroundColor: colors.surface }]}>
          <Text style={[smsStyles.label, { color: colors.textSecondary, marginBottom: 12 }]}>Message Content</Text>
          <TextInput
            style={[smsStyles.textAreaLarge, { color: colors.textPrimary, backgroundColor: colors.inputBg }]}
            placeholder="Type your message here..."
            placeholderTextColor={colors.textSecondary}
            multiline
            value={message}
            onChangeText={setMessage}
          />
        </View>

        {/* Cost Summary and Send Button (In-Scroll) */}
        <View style={[smsStyles.paymentCard, { backgroundColor: colors.surface }]}>
          <View style={smsStyles.paymentRow}>
            <Text style={[smsStyles.label, { color: colors.textSecondary }]}>Estimated Cost</Text>
            <Text style={[smsStyles.summaryAmount, { color: colors.textPrimary }]}>₦ {totalAmount.toLocaleString()}.00</Text>
          </View>
          <TouchableOpacity
            onPress={() => setShowPinModal(true)}
            disabled={!sender || !recipients || !message}
            style={smsStyles.payBtnWrapper}
          >
            <LinearGradient
              colors={(!sender || !recipients || !message) ? [colors.border, colors.border] : ['#8B5CF6', '#7C3AED']}
              style={smsStyles.payBtn}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
            >
              <Text style={smsStyles.payBtnText}>Send Now</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>
      </ScrollView>

      <TransactionModal
        visible={showPinModal}
        onClose={() => setShowPinModal(false)}
        onConfirm={handleSend}
        isLoading={isLoading}
        amount={totalAmount}
        title="Send Bulk SMS"
        subtitle={`Sending messages to ${recipientCount} recipients. Cost: ₦${totalAmount}.`}
      />
    </View>
  );
}


