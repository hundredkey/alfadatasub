import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../../api/client';
import { useAlertStore } from '../../../store/useAlertStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { extractErrorMessage } from '../../../utils/errorExtractor';

import { useThemeStore } from '../../../store/useThemeStore';

export default function DefaultRegister({ colors, primary, isDarkMode }: any) {
  const { fonts } = useThemeStore();
  const router = useRouter();
  const setToken = useAuthStore((state) => state.setToken);
  const setUser = useAuthStore((state) => state.setUser);
  const { setLastEmail, setBiometricActive, setUserPassword } = useAuthStore();
  const { showAlert } = useAlertStore();

  const [isLoading, setIsLoading] = useState(false);
  const [name, setName] = useState('');
  const [surname, setSurname] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  const handleRegister = async () => {
    if (!name || !surname || !email || !phone || !password) {
      showAlert({ title: 'Incomplete', message: 'Please provide all details.', type: 'warning' });
      return;
    }
    const accesspin = '23456';
    setIsLoading(true);
    try {
      const resp = await apiClient.post('/register', { name, surname, phone, email, password, password_confirmation: password, accesspin, refer_by: "" });
      if (resp.data?.token) {
        const userEmail = (resp.data.user?.email || email).trim();
        setToken(resp.data.token);
        setUser(resp.data.user);
        setLastEmail(userEmail);
        setUserPassword(password);
        setBiometricActive(false);
        const s = userEmail.replace(/[^a-zA-Z0-9.\-_]/g, '_');
        await SecureStore.setItemAsync(`password_${s}`, password);
        router.replace('/(auth)/setup-flow');
      } else {
        showAlert({ title: 'Error', message: resp.data?.message || 'Registration failed', type: 'error' });
      }
    } catch (e) {
      showAlert({ title: 'Registration Failed', message: extractErrorMessage(e, 'Connection issue'), type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const registerStyles = StyleSheet.create({
    miniSafe: { flex: 1 },
    watermarkContainer: { position: 'absolute', top: -40, left: -40 },
    watermarkText: { fontSize: 320, fontWeight: '900', fontFamily: fonts.extraBold },

    scrollContent: { flexGrow: 1, padding: 32, paddingBottom: 60 },
    miniHeader: { marginTop: 40, marginBottom: 40 },
    miniSubtitle: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 8, fontFamily: fonts.bold },
    miniTitle: { fontSize: 64, fontWeight: '900', letterSpacing: -2, lineHeight: 64, fontFamily: fonts.extraBold },
    accentLine: { width: 40, height: 6, marginTop: 20, borderRadius: 3 },

    miniForm: { gap: 24 },
    row: { flexDirection: 'row', gap: 16 },
    inputWrapper: { marginBottom: 12 },
    inputLabel: { fontSize: 11, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 4, opacity: 0.6, fontFamily: fonts.semiBold },
    miniInput: { borderBottomWidth: 2, paddingVertical: 10, fontSize: 16, fontWeight: '600', fontFamily: fonts.semiBold },

    bottomSection: { marginTop: 40, gap: 20 },
    miniPrimaryBtn: { height: 72, borderRadius: 24, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowRadius: 8 },
    miniPrimaryText: { color: '#FFF', fontSize: 18, fontWeight: '800', fontFamily: fonts.bold },
    
    loginLink: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
    loginText: { fontSize: 15, fontWeight: '500', fontFamily: fonts.regular },
    loginTextBold: { fontSize: 15, fontWeight: '700', fontFamily: fonts.bold },
  });

  return (
    <SafeAreaView style={[registerStyles.miniSafe, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      {/* Background Watermark */}
      <View style={registerStyles.watermarkContainer} pointerEvents="none">
        <Text style={[registerStyles.watermarkText, { color: primary, opacity: isDarkMode ? 0.03 : 0.05 }]}>RG</Text>
      </View>

      <ScrollView contentContainerStyle={registerStyles.scrollContent} showsVerticalScrollIndicator={false}>
        <View style={registerStyles.miniHeader}>
           <Text style={[registerStyles.miniSubtitle, { color: isDarkMode ? '#FFFFFF' : primary }]}>New Membership</Text>
           <Text style={[registerStyles.miniTitle, { color: colors.textPrimary }]}>Join.</Text>
           <View style={[registerStyles.accentLine, { backgroundColor: primary }]} />
        </View>

        <View style={registerStyles.miniForm}>
           <View style={registerStyles.row}>
              <View style={[registerStyles.inputWrapper, { flex: 1 }]}>
                 <Text style={[registerStyles.inputLabel, { color: colors.textSecondary }]}>First Name</Text>
                 <TextInput style={[registerStyles.miniInput, { borderBottomColor: colors.border, color: colors.textPrimary }]} placeholder="Your first name" placeholderTextColor={colors.textSecondary} value={name} onChangeText={setName} />
              </View>
              <View style={[registerStyles.inputWrapper, { flex: 1 }]}>
                 <Text style={[registerStyles.inputLabel, { color: colors.textSecondary }]}>Surname</Text>
                 <TextInput style={[registerStyles.miniInput, { borderBottomColor: colors.border, color: colors.textPrimary }]} placeholder="Your surname" placeholderTextColor={colors.textSecondary} value={surname} onChangeText={setSurname} />
              </View>
           </View>

           <View style={registerStyles.inputWrapper}>
              <Text style={[registerStyles.inputLabel, { color: colors.textSecondary }]}>Communication</Text>
              <TextInput style={[registerStyles.miniInput, { borderBottomColor: colors.border, color: colors.textPrimary }]} placeholder="Your email address" placeholderTextColor={colors.textSecondary} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
              <TextInput style={[registerStyles.miniInput, { borderBottomColor: colors.border, color: colors.textPrimary, marginTop: 12 }]} placeholder="Your phone number" placeholderTextColor={colors.textSecondary} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
           </View>

           <View style={registerStyles.inputWrapper}>
              <Text style={[registerStyles.inputLabel, { color: colors.textSecondary }]}>Security</Text>
              <TextInput style={[registerStyles.miniInput, { borderBottomColor: colors.border, color: colors.textPrimary }]} placeholder="Password" placeholderTextColor={colors.textSecondary} value={password} onChangeText={setPassword} secureTextEntry />
           </View>
        </View>

        <View style={registerStyles.bottomSection}>
           <TouchableOpacity style={[registerStyles.miniPrimaryBtn, { backgroundColor: primary, shadowOpacity: isDarkMode ? 0 : 0.1 }]} onPress={handleRegister} disabled={isLoading}>
              {isLoading ? <ActivityIndicator color="#FFF" /> : (
                <>
                  <Text style={registerStyles.miniPrimaryText}>Complete Registration</Text>
                  <Ionicons name="sparkles" size={20} color="#FFF" />
                </>
              )}
           </TouchableOpacity>
           
           <TouchableOpacity onPress={() => router.replace('/(auth)/login')} style={registerStyles.loginLink}>
              <Text style={[registerStyles.loginText, { color: colors.textSecondary }]}>Already registered? </Text>
              <Text style={[registerStyles.loginTextBold, { color: isDarkMode ? '#FFFFFF' : primary }]}>Sign in</Text>
           </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
