import React, { useState } from 'react';
import { runWithoutAppLock } from '../../utils/appLockGuard';
import {
  View, Text, StyleSheet, ScrollView, TouchableOpacity,
  TextInput, ActivityIndicator, Image, Platform, Alert,
} from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { useThemeStore } from '../../store/useThemeStore';
import { useAuthStore } from '../../store/useAuthStore';
import { useAlertStore } from '../../store/useAlertStore';
import apiClient from '../../api/client';

const ID_TYPES = ['NIN', 'BVN'];

const NIGERIAN_STATES = [
  'Abia', 'Adamawa', 'Akwa Ibom', 'Anambra', 'Bauchi', 'Bayelsa', 'Benue', 'Borno',
  'Cross River', 'Delta', 'Ebonyi', 'Edo', 'Ekiti', 'Enugu', 'FCT', 'Gombe', 'Imo',
  'Jigawa', 'Kaduna', 'Kano', 'Katsina', 'Kebbi', 'Kogi', 'Kwara', 'Lagos', 'Nasarawa',
  'Niger', 'Ogun', 'Ondo', 'Osun', 'Oyo', 'Plateau', 'Rivers', 'Sokoto', 'Taraba',
  'Yobe', 'Zamfara',
];

export default function KycScreen() {
  const router = useRouter();
  const { getColors, primary, secondary } = useThemeStore();
  const { user, setUser } = useAuthStore();
  const { showAlert } = useAlertStore();
  const colors = getColors();

  const [form, setForm] = useState({
    dob: '',
    idType: '',
    idNumber: '',
    phone: user?.phone || '',
    email: user?.email || '',
    state: '',
    city: '',
    address: '',
    surname: user?.surname || '',
  });
  const [imageUri, setImageUri] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showIdTypePicker, setShowIdTypePicker] = useState(false);
  const [showStatePicker, setShowStatePicker] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [dateObj, setDateObj] = useState(new Date(2000, 0, 1));

  const set = (key: string, value: string) => setForm(prev => ({ ...prev, [key]: value }));

  const pickImage = async () => {
    const permission = await runWithoutAppLock(() => ImagePicker.requestMediaLibraryPermissionsAsync());

    if (permission.status !== 'granted') {
      showAlert({ title: 'Permission Required', message: 'Please allow access to continue.', type: 'error' });
      return;
    }

    const result = await runWithoutAppLock(() => ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 0.8, allowsEditing: true, aspect: [3, 4] }));

    if (!result.canceled && result.assets[0]) {
      setImageUri(result.assets[0].uri);
    }
  };


  const validate = () => {
    if (!form.dob) return 'Please enter your date of birth.';
    
    // Age validation (Minimum 10 years)
    const birthDate = new Date(form.dob);
    const today = new Date();
    let age = today.getFullYear() - birthDate.getFullYear();
    const m = today.getMonth() - birthDate.getMonth();
    if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
      age--;
    }
    if (age < 10) return 'Age must be more than 10 years.';

    if (!form.idType) return 'Please select an ID type.';
    
    // ID Number validation (exact 11 digits)
    if (!form.idNumber) return 'Please enter your ID number.';
    if (!/^\d{11}$/.test(form.idNumber)) return 'ID number must be exactly 11 digits.';
    
    // Sequence checks from backend
    if (/^(\d)\1{10}$/.test(form.idNumber)) return 'Invalid ID number. Please check and try again.';
    if (/123456|654321|000000|111111/.test(form.idNumber)) return 'Invalid ID number. Please check and try again.';

    // Phone validation (exact 11 digits)
    if (!form.phone) return 'Please enter your phone number.';
    if (!/^\d{11}$/.test(form.phone)) return 'Phone number must be exactly 11 digits.';

    if (!form.state) return 'Please select your state.';
    if (!form.city) return 'Please enter your city.';
    if (!form.address) return 'Please enter your address.';
    if (!imageUri) return 'Please upload a photo of your ID document.';
    return null;
  };

  const handleSubmit = async () => {
    const error = validate();
    if (error) {
      showAlert({ title: 'Incomplete Form', message: error, type: 'warning' });
      return;
    }

    setIsLoading(true);
    try {
      const formData = new FormData();
      Object.entries(form).forEach(([key, value]) => formData.append(key, value));

      // Append image
      const filename = imageUri!.split('/').pop() ?? 'photo.jpg';
      const ext = filename.split('.').pop() ?? 'jpg';
      formData.append('image', {
        uri: imageUri!,
        name: filename,
        type: `image/${ext}`,
      } as any);

      const res = await apiClient.post('/kyc/submit', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });

      const { status, message } = res.data || {};
      
      if (status === 'error') {
        showAlert({
          title: 'Verification Failed',
          message: message || 'Unable to verify your details. Please try again.',
          type: 'error',
        });
        return;
      }

      // Refresh user profile to update status globally
      try {
        const userRes = await apiClient.get('/get-user');
        if (userRes.data) setUser(userRes.data);
      } catch (e) {
        console.error('Failed to refresh user profile:', e);
      }

      showAlert({
        title: status === 'success' ? 'Submitted! ✅' : 'Status Update',
        message: message || 'KYC submitted successfully!',
        type: 'success',
        buttons: [{ text: 'Done', style: 'default', onPress: () => router.back() }],
      });
    } catch (err: any) {
      const msg = err?.response?.data?.message || 'Submission failed. Please try again.';
      showAlert({ title: 'Submission Failed', message: msg, type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === 'ios');
    if (selectedDate) {
      setDateObj(selectedDate);
      const y = selectedDate.getFullYear();
      const m = String(selectedDate.getMonth() + 1).padStart(2, '0');
      const d = String(selectedDate.getDate()).padStart(2, '0');
      set('dob', `${y}-${m}-${d}`);
    }
  };

  const isAlreadyVerified = user?.KycStatus?.toLowerCase() === 'verified';

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      {/* Hero */}
      <LinearGradient colors={[primary, secondary]} style={styles.hero} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
        <View style={styles.heroIcon}>
          <Ionicons name="shield-checkmark" size={36} color="#FFF" />
        </View>
        <Text style={styles.heroTitle}>Identity Verification</Text>
        <Text style={styles.heroSubtitle}>Submit your KYC to unlock full account features</Text>

        <View style={[
          styles.statusBadge,
          { backgroundColor: isAlreadyVerified ? '#10B98130' : (user?.KycStatus?.toLowerCase() === 'pending' ? '#F59E0B30' : 'rgba(255,255,255,0.2)') }
        ]}>
          <Ionicons
            name={isAlreadyVerified ? 'checkmark-circle' : (user?.KycStatus?.toLowerCase() === 'pending' ? 'time' : 'time-outline')}
            size={14}
            color="#FFF"
          />
          <Text style={styles.statusText}>
            {isAlreadyVerified ? 'Verified' : (user?.KycStatus?.toUpperCase() || 'NOT SUBMITTED')}
          </Text>
        </View>
      </LinearGradient>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {isAlreadyVerified ? (
          <View style={[styles.verifiedCard, { backgroundColor: colors.surface }]}>
            <Ionicons name="checkmark-circle" size={60} color="#10B981" />
            <Text style={[styles.verifiedTitle, { color: colors.textPrimary }]}>Account Verified!</Text>
            <Text style={[styles.verifiedSub, { color: colors.textSecondary }]}>
              Your identity has been verified. You have full access to all account features.
            </Text>
          </View>
        ) : (
          <>
            {user?.KycStatus?.toLowerCase() === 'pending' && (
              <View style={[styles.pendingNotice, { backgroundColor: primary + '10', borderColor: primary + '30' }]}>
                <Ionicons name="information-circle-outline" size={24} color={primary} />
                <View style={{ flex: 1 }}>
                  <Text style={[styles.pendingNoticeTitle, { color: colors.textPrimary }]}>Verification Pending</Text>
                  <Text style={[styles.pendingNoticeSub, { color: colors.textSecondary }]}>
                    Your previous submission is still being reviewed. You can update your details by submitting this form again if needed.
                  </Text>
                </View>
              </View>
            )}

            {/* Personal Info */}
            <SectionTitle title="Personal Information" icon="person-outline" color={primary} colors={colors} />

            <FormField label="Surname" placeholder="Your surname" value={form.surname}
              onChangeText={v => set('surname', v)} icon="person-outline" colors={colors} primary={primary} />

            <TouchableOpacity onPress={() => setShowDatePicker(true)}>
              <FormField label="Date of Birth" placeholder="Select date of birth" value={form.dob}
                icon="calendar-outline" colors={colors} primary={primary}
                pointerEvents="none" />
            </TouchableOpacity>

            {showDatePicker && (
              <DateTimePicker
                value={dateObj}
                mode="date"
                display={Platform.OS === 'ios' ? 'spinner' : 'default'}
                onChange={onDateChange}
                maximumDate={new Date()}
              />
            )}

            <FormField label="Phone Number" placeholder="e.g. 08012345678" value={form.phone}
              onChangeText={v => set('phone', v)} icon="call-outline" colors={colors} primary={primary}
              keyboardType="phone-pad" />

            <FormField label="Email Address" placeholder="you@example.com" value={form.email}
              onChangeText={v => set('email', v)} icon="mail-outline" colors={colors} primary={primary}
              keyboardType="email-address" />

            {/* ID Details */}
            <SectionTitle title="Identity Document" icon="card-outline" color={primary} colors={colors} />

            {/* ID Type Picker */}
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>ID Type</Text>
            <TouchableOpacity
              style={[styles.pickerBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => setShowIdTypePicker(!showIdTypePicker)}
            >
              <Ionicons name="id-card-outline" size={20} color={primary} style={{ marginRight: 12 }} />
              <Text style={[styles.pickerText, { color: form.idType ? colors.textPrimary : colors.textSecondary }]}>
                {form.idType || 'Select ID Type'}
              </Text>
              <Ionicons name={showIdTypePicker ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
            </TouchableOpacity>
            {showIdTypePicker && (
              <View style={[styles.dropdownBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                {ID_TYPES.map(type => (
                  <TouchableOpacity
                    key={type}
                    style={[styles.dropdownItem, { borderBottomColor: colors.border }]}
                    onPress={() => { set('idType', type); setShowIdTypePicker(false); }}
                  >
                    <Text style={[styles.dropdownItemText, { color: colors.textPrimary }]}>{type}</Text>
                    {form.idType === type && <Ionicons name="checkmark" size={18} color={primary} />}
                  </TouchableOpacity>
                ))}
              </View>
            )}

            <FormField label="ID Number" placeholder="Enter 11-digit ID number" value={form.idNumber}
              onChangeText={v => set('idNumber', v)} icon="barcode-outline" colors={colors} primary={primary}
              keyboardType="numeric" />

            {/* Address */}
            <SectionTitle title="Address Details" icon="location-outline" color={primary} colors={colors} />

            {/* State Picker */}
            <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>State</Text>
            <TouchableOpacity
              style={[styles.pickerBtn, { backgroundColor: colors.surface, borderColor: colors.border }]}
              onPress={() => setShowStatePicker(!showStatePicker)}
            >
              <Ionicons name="map-outline" size={20} color={primary} style={{ marginRight: 12 }} />
              <Text style={[styles.pickerText, { color: form.state ? colors.textPrimary : colors.textSecondary }]}>
                {form.state || 'Select State'}
              </Text>
              <Ionicons name={showStatePicker ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textSecondary} />
            </TouchableOpacity>
            {showStatePicker && (
              <View style={[styles.dropdownBox, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled>
                  {NIGERIAN_STATES.map(state => (
                    <TouchableOpacity
                      key={state}
                      style={[styles.dropdownItem, { borderBottomColor: colors.border }]}
                      onPress={() => { set('state', state); setShowStatePicker(false); }}
                    >
                      <Text style={[styles.dropdownItemText, { color: colors.textPrimary }]}>{state}</Text>
                      {form.state === state && <Ionicons name="checkmark" size={18} color={primary} />}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            )}

            <FormField label="City / LGA" placeholder="Enter your city" value={form.city}
              onChangeText={v => set('city', v)} icon="business-outline" colors={colors} primary={primary} />

            <FormField label="Home Address" placeholder="Enter your full address" value={form.address}
              onChangeText={v => set('address', v)} icon="home-outline" colors={colors} primary={primary}
              multiline />

            {/* Document Image */}
            <SectionTitle title="Document Photo" icon="images-outline" color={primary} colors={colors} />
            <Text style={[styles.imageHint, { color: colors.textSecondary }]}>
              Upload a clear photo of your ID document (front face).
            </Text>

            <TouchableOpacity
              style={[styles.imageUploadBox, { backgroundColor: colors.surface, borderColor: imageUri ? primary : colors.border }]}
              onPress={() => pickImage()}
            >
              {imageUri ? (
                <Image source={{ uri: imageUri }} style={styles.previewImage} />
              ) : (
                <View style={styles.uploadPlaceholder}>
                  <View style={[styles.uploadIconCircle, { backgroundColor: primary + '15' }]}>
                    <Ionicons name="cloud-upload-outline" size={32} color={primary} />
                  </View>
                  <Text style={[styles.uploadText, { color: colors.textPrimary }]}>Tap to upload document</Text>
                  <Text style={[styles.uploadSub, { color: colors.textSecondary }]}>Choose from Gallery</Text>
                </View>
              )}
            </TouchableOpacity>

            {imageUri && (
              <TouchableOpacity style={[styles.changePhotoBtn, { borderColor: colors.border }]} onPress={() => pickImage()}>
                <Ionicons name="refresh-outline" size={16} color={primary} />
                <Text style={[styles.changePhotoText, { color: primary }]}>Change Photo</Text>
              </TouchableOpacity>
            )}

            {/* Submit Button */}
            <TouchableOpacity style={styles.submitBtnWrapper} onPress={handleSubmit} disabled={isLoading}>
              <LinearGradient colors={[primary, secondary]} style={styles.submitBtn} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
                {isLoading ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <>
                    <Ionicons name="shield-checkmark-outline" size={20} color="#FFF" style={{ marginRight: 8 }} />
                    <Text style={styles.submitBtnText}>Submit KYC</Text>
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>

            <Text style={[styles.disclaimer, { color: colors.textSecondary }]}>
              Your personal information is encrypted and securely stored. We comply with all data protection regulations.
            </Text>
          </>
        )}
      </ScrollView>
    </View>
  );
}

// Sub-component prop types
type SectionTitleProps = { title: string; icon: string; color: string; colors: { textPrimary: string } };
type FormFieldProps = {
  label: string; placeholder: string; value: string;
  onChangeText?: (v: string) => void; icon: string;
  colors: { textPrimary: string; textSecondary: string; surface: string; border: string };
  primary: string; keyboardType?: string; multiline?: boolean;
  pointerEvents?: 'box-none' | 'none' | 'box-only' | 'auto';
};

const SectionTitle = ({ title, icon, color, colors }: SectionTitleProps) => (
  <View style={styles.sectionHeader}>
    <View style={[styles.sectionIconBox, { backgroundColor: color + '15' }]}>
      <Ionicons name={icon as any} size={18} color={color} />
    </View>
    <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>{title}</Text>
  </View>
);

const FormField = ({ label, placeholder, value, onChangeText, icon, colors, primary, keyboardType, multiline, pointerEvents }: FormFieldProps) => (
  <View style={styles.fieldWrapper} pointerEvents={pointerEvents}>
    <Text style={[styles.fieldLabel, { color: colors.textSecondary }]}>{label}</Text>
    <View style={[
      styles.inputBox,
      { backgroundColor: colors.surface, borderColor: colors.border },
      multiline ? { height: 90, alignItems: 'flex-start' as const } : {},
    ]}>
      <Ionicons name={icon as any} size={20} color={primary} style={[styles.inputIcon, multiline ? { marginTop: 2 } : {}]} />
      <TextInput
        style={[styles.input, { color: colors.textPrimary }, multiline ? { height: '100%' as any, textAlignVertical: 'top' as const } : {}]}
        placeholder={placeholder}
        placeholderTextColor={colors.textSecondary}
        value={value}
        onChangeText={onChangeText}
        keyboardType={keyboardType as any || 'default'}
        multiline={multiline}
      />
    </View>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1 },
  hero: {
    paddingTop: 36,
    paddingBottom: 32,
    paddingHorizontal: 24,
    alignItems: 'center',
  },
  heroIcon: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 14,
  },
  heroTitle: { color: '#FFF', fontSize: 22, fontWeight: '900', marginBottom: 6, textAlign: 'center' },
  heroSubtitle: { color: 'rgba(255,255,255,0.8)', fontSize: 13, textAlign: 'center', fontWeight: '500', lineHeight: 18 },
  statusBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    marginTop: 14,
    gap: 6,
  },
  statusText: { color: '#FFF', fontSize: 12, fontWeight: '700', textTransform: 'uppercase' },
  content: { padding: 20, paddingBottom: 50 },
  verifiedCard: {
    alignItems: 'center',
    padding: 40,
    borderRadius: 24,
    marginTop: 20,
    gap: 12,
  },
  verifiedTitle: { fontSize: 22, fontWeight: '900' },
  verifiedSub: { fontSize: 14, textAlign: 'center', lineHeight: 22 },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', marginTop: 24, marginBottom: 16, gap: 10 },
  sectionIconBox: { width: 36, height: 36, borderRadius: 10, justifyContent: 'center', alignItems: 'center' },
  sectionTitle: { fontSize: 16, fontWeight: '800' },
  fieldWrapper: { marginBottom: 16 },
  fieldLabel: { fontSize: 13, fontWeight: '600', marginBottom: 8 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
  },
  inputIcon: { marginRight: 10 },
  input: { flex: 1, fontSize: 15, fontWeight: '500' },
  pickerBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 14,
    height: 52,
    marginBottom: 6,
  },
  pickerText: { flex: 1, fontSize: 15, fontWeight: '500' },
  dropdownBox: {
    borderWidth: 1,
    borderRadius: 14,
    marginBottom: 16,
    overflow: 'hidden',
  },
  dropdownItem: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
  },
  dropdownItemText: { fontSize: 15, fontWeight: '600' },
  imageHint: { fontSize: 13, marginBottom: 14, lineHeight: 18 },
  imageUploadBox: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 20,
    minHeight: 180,
    overflow: 'hidden',
    marginBottom: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadPlaceholder: { alignItems: 'center', padding: 32, gap: 12 },
  uploadIconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    justifyContent: 'center',
    alignItems: 'center',
  },
  uploadText: { fontSize: 15, fontWeight: '700' },
  uploadSub: { fontSize: 13, fontWeight: '500' },
  previewImage: { width: '100%', height: 220, resizeMode: 'cover' },
  changePhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 12,
    padding: 10,
    marginBottom: 8,
    gap: 6,
  },
  changePhotoText: { fontSize: 14, fontWeight: '700' },
  submitBtnWrapper: { marginTop: 32, marginBottom: 16 },
  submitBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 58,
    borderRadius: 18,
  },
  submitBtnText: { color: '#FFF', fontSize: 16, fontWeight: '800' },
  disclaimer: { fontSize: 12, textAlign: 'center', lineHeight: 18, fontWeight: '500', marginBottom: 10 },
  pendingNotice: {
    flexDirection: 'row',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    marginBottom: 20,
    gap: 12,
    alignItems: 'center',
  },
  pendingNoticeTitle: { fontSize: 15, fontWeight: '700', marginBottom: 2 },
  pendingNoticeSub: { fontSize: 13, lineHeight: 18 },
});
