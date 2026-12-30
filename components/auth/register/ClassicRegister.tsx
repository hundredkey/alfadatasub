import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../../api/client';
import { useAlertStore } from '../../../store/useAlertStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { extractErrorMessage } from '../../../utils/errorExtractor';

export default function ClassicRegister({ colors, primary, isDarkMode, fonts }: any) {
  const router = useRouter();
  const setToken = useAuthStore((state) => state.setToken);
  const setUser = useAuthStore((state) => state.setUser);
  const { setLastEmail, setBiometricActive, setUserPassword } = useAuthStore();
  const { showAlert } = useAlertStore();

  const [isLoading, setIsLoading] = useState(false);
  const [secureText, setSecureText] = useState(true);

  const [name, setName] = useState('');
  const [surname, setSurname] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  const handleRegister = async () => {
    if (!name || !surname || !email || !phone || !password) {
      showAlert({ title: 'Attention', message: 'All fields are required to setup your account.', type: 'info' });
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
        showAlert({ title: 'Sign Up Failed', message: resp.data?.message || 'Check your details.', type: 'error' });
      }
    } catch (e) {
      showAlert({ title: 'Registration Failed', message: extractErrorMessage(e, 'Service unreachable at the moment.'), type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const classicRegStyles = StyleSheet.create({
    modernSafe: { flex: 1 },
    modernScroll: { padding: 24, paddingBottom: 60, flexGrow: 1, justifyContent: 'center' },
    modernHeader: { alignItems: 'center', marginBottom: 32 },
    modernTitle: { fontSize: 32, fontWeight: '800', letterSpacing: -1, fontFamily: fonts.extraBold },
    modernSubtitle: { fontSize: 16, fontWeight: '500', marginTop: 4, opacity: 0.7, fontFamily: fonts.medium },

    modernCard: { width: '100%', padding: 28, borderRadius: 40, gap: 20, elevation: 8, shadowColor: '#000', shadowOpacity: 0.08, shadowOffset: { width: 0, height: 12 }, shadowRadius: 24 },
    formRow: { flexDirection: 'row', gap: 12 },
    inputContainer: { gap: 8 },
    modernLabel: { fontSize: 13, fontWeight: '700', marginLeft: 4, fontFamily: fonts.bold },
    inputField: { height: 62, borderWidth: 1, borderRadius: 20, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 10 },
    modernInput: { flex: 1, fontSize: 15, fontWeight: '600', fontFamily: fonts.semiBold },

    modernActionBtn: { height: 68, borderRadius: 24, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
    btnContent: { flexDirection: 'row', alignItems: 'center', gap: 10 },
    btnText: { color: '#FFF', fontSize: 18, fontWeight: '800', fontFamily: fonts.extraBold },

    modernFooter: { marginTop: 32, flexDirection: 'row', justifyContent: 'center', gap: 8 },
    footerText: { fontSize: 15, fontWeight: '600', fontFamily: fonts.medium },
    footerLink: { fontSize: 15, fontWeight: '800', fontFamily: fonts.bold },
  });

  const inputGroupStyle = [classicRegStyles.inputField, { borderColor: colors.border, backgroundColor: colors.inputBg }];

  return (
    <SafeAreaView style={[classicRegStyles.modernSafe, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={classicRegStyles.modernScroll} showsVerticalScrollIndicator={false}>
        <View style={classicRegStyles.modernHeader}>
           <Text style={[classicRegStyles.modernTitle, { color: colors.textPrimary }]}>Create Account</Text>
           <Text style={[classicRegStyles.modernSubtitle, { color: colors.textSecondary }]}>Join our community in just a few steps</Text>
        </View>

        <View style={[classicRegStyles.modernCard, { backgroundColor: colors.background }]}>
           <View style={classicRegStyles.formRow}>
              <View style={[classicRegStyles.inputContainer, { flex: 1 }]}>
                 <Text style={[classicRegStyles.modernLabel, { color: colors.textSecondary }]}>First Name</Text>
                 <View style={inputGroupStyle}>
                    <TextInput style={[classicRegStyles.modernInput, { color: colors.textPrimary }]} placeholder="Your first name" placeholderTextColor={colors.textSecondary} value={name} onChangeText={setName} />
                 </View>
              </View>
              <View style={[classicRegStyles.inputContainer, { flex: 1 }]}>
                 <Text style={[classicRegStyles.modernLabel, { color: colors.textSecondary }]}>Surname</Text>
                 <View style={inputGroupStyle}>
                    <TextInput style={[classicRegStyles.modernInput, { color: colors.textPrimary }]} placeholder="Your surname" placeholderTextColor={colors.textSecondary} value={surname} onChangeText={setSurname} />
                 </View>
              </View>
           </View>

           <View style={classicRegStyles.inputContainer}>
              <Text style={[classicRegStyles.modernLabel, { color: colors.textSecondary }]}>Email Address</Text>
              <View style={inputGroupStyle}>
                 <Ionicons name="mail-outline" size={20} color={colors.textSecondary} />
                 <TextInput style={[classicRegStyles.modernInput, { color: colors.textPrimary }]} placeholder="Your email address" placeholderTextColor={colors.textSecondary} value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
              </View>
           </View>

           <View style={classicRegStyles.inputContainer}>
              <Text style={[classicRegStyles.modernLabel, { color: colors.textSecondary }]}>Phone Number</Text>
              <View style={inputGroupStyle}>
                 <Ionicons name="call-outline" size={20} color={colors.textSecondary} />
                 <TextInput style={[classicRegStyles.modernInput, { color: colors.textPrimary }]} placeholder="Your phone number" placeholderTextColor={colors.textSecondary} value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
              </View>
           </View>


           <View style={classicRegStyles.inputContainer}>
              <Text style={[classicRegStyles.modernLabel, { color: colors.textSecondary }]}>Password</Text>
              <View style={inputGroupStyle}>
                 <Ionicons name="lock-closed-outline" size={20} color={colors.textSecondary} />
                 <TextInput style={[classicRegStyles.modernInput, { color: colors.textPrimary }]} placeholder="Minimum 8 characters" placeholderTextColor={colors.textSecondary} value={password} onChangeText={setPassword} secureTextEntry={secureText} />
                 <TouchableOpacity onPress={() => setSecureText(!secureText)}>
                    <Ionicons name={secureText ? "eye-outline" : "eye-off-outline"} size={20} color={colors.textSecondary} />
                 </TouchableOpacity>
              </View>
           </View>

           <TouchableOpacity style={[classicRegStyles.modernActionBtn, { backgroundColor: primary }]} onPress={handleRegister} disabled={isLoading}>
              {isLoading ? <ActivityIndicator color="#FFF" /> : (
                <View style={classicRegStyles.btnContent}>
                   <Text style={classicRegStyles.btnText}>Sign Up</Text>
                   <Ionicons name="checkmark-circle-outline" size={22} color="#FFF" />
                </View>
              )}
           </TouchableOpacity>
        </View>

        <View style={classicRegStyles.modernFooter}>
           <Text style={[classicRegStyles.footerText, { color: colors.textSecondary }]}>Already have an account?</Text>
           <TouchableOpacity onPress={() => router.replace('/(auth)/login')}>
              <Text style={[classicRegStyles.footerLink, { color: isDarkMode ? '#FFFFFF' : primary }]}>Sign In</Text>
           </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});
