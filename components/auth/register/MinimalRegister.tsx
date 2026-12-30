import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import React, { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../../api/client';
import { useAlertStore } from '../../../store/useAlertStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { extractErrorMessage } from '../../../utils/errorExtractor';

export default function MinimalRegister({ colors, primary, isDarkMode, fonts }: any) {
  const router = useRouter();
  const setToken = useAuthStore((state) => state.setToken);
  const setUser = useAuthStore((state) => state.setUser);
  const { setLastEmail, setBiometricActive, setUserPassword } = useAuthStore();
  const { showAlert } = useAlertStore();

  const [isLoading, setIsLoading] = useState(false);
  const [secureText, setSecureText] = useState(true);

  // Form State
  const [name, setName] = useState('');
  const [surname, setSurname] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');

  const handleRegister = async () => {
    if (!name || !surname || !email || !phone || !password) {
      showAlert({ title: 'Validation Error', message: 'Please fill in all the required fields', type: 'warning' });
      return;
    }

    setIsLoading(true);
    const accesspin = '23456';
    try {
      const response = await apiClient.post('/register', {
        name, surname, phone, email, password,
        password_confirmation: password, accesspin, refer_by: ""
      });

      if (response.data?.token) {
        const userEmail = (response.data.user?.email || email).trim();
        setToken(response.data.token);
        setUser(response.data.user);
        setLastEmail(userEmail);
        setUserPassword(password);
        setBiometricActive(false);
        const sanitizedEmail = userEmail.replace(/[^a-zA-Z0-9.\-_]/g, '_');
        await SecureStore.setItemAsync(`password_${sanitizedEmail}`, password);

        router.replace('/(auth)/setup-flow');
      } else {
        showAlert({ title: 'Registration Failed', message: response.data?.message || 'Something went wrong', type: 'error' });
      }
    } catch (err: any) {
      showAlert({ title: 'Registration Failed', message: extractErrorMessage(err, 'Network Error. Could not register.'), type: 'error' });
    } finally {
      setIsLoading(false);
    }
  };

  const minimalRegStyles = StyleSheet.create({
    safeArea: { flex: 1 },
    container: { padding: 24, paddingBottom: 60, justifyContent: 'center', flexGrow: 1 },
    backBtn: { marginBottom: 20, width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-start' },
    title: { fontSize: 32, fontWeight: '800', marginBottom: 8, fontFamily: fonts.extraBold },
    subtitle: { fontSize: 16, marginBottom: 32, fontFamily: fonts.medium },
    form: { flex: 1 },
    row: { flexDirection: 'row', justifyContent: 'space-between' },
    flexItem: { flex: 1 },
    label: { fontSize: 14, fontWeight: '600', marginBottom: 8, fontFamily: fonts.bold },
    input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 16, fontSize: 16, marginBottom: 20, fontFamily: fonts.semiBold },
    passwordContainer: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, marginBottom: 32 },
    passwordInput: { flex: 1, paddingVertical: 16, fontSize: 16, fontFamily: fonts.semiBold },
    btnWrap: { marginBottom: 24 },
    primaryBtn: { paddingVertical: 18, borderRadius: 16, alignItems: 'center', elevation: 4, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowRadius: 8 },
    primaryBtnText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700', fontFamily: fonts.extraBold },
    loginRow: { flexDirection: 'row', justifyContent: 'center' },
    loginTextPrompt: { fontSize: 15, fontFamily: fonts.medium },
    loginTextAction: { fontWeight: '700', fontSize: 15, fontFamily: fonts.bold },
  });

  return (
    <SafeAreaView style={[minimalRegStyles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView contentContainerStyle={minimalRegStyles.container} showsVerticalScrollIndicator={false}>
        <TouchableOpacity style={minimalRegStyles.backBtn} disabled={isLoading} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>

        <Text style={[minimalRegStyles.title, { color: colors.textPrimary }]}>Create Account</Text>
        <Text style={[minimalRegStyles.subtitle, { color: colors.textSecondary }]}>Start making seamless transactions in minutes!</Text>

        <View style={minimalRegStyles.form}>
           <View style={minimalRegStyles.row}>
              <View style={[minimalRegStyles.flexItem, { marginRight: 10 }]}>
                <Text style={[minimalRegStyles.label, { color: colors.textSecondary }]}>First Name</Text>
                <TextInput style={[minimalRegStyles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]} placeholder="Your first name" placeholderTextColor={colors.textSecondary} value={name} onChangeText={setName} editable={!isLoading} />
              </View>
              <View style={minimalRegStyles.flexItem}>
                <Text style={[minimalRegStyles.label, { color: colors.textSecondary }]}>Surname</Text>
                <TextInput style={[minimalRegStyles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]} placeholder="Your surname" placeholderTextColor={colors.textSecondary} value={surname} onChangeText={setSurname} editable={!isLoading} />
              </View>
           </View>

           <Text style={[minimalRegStyles.label, { color: colors.textSecondary }]}>Email Address</Text>
           <TextInput style={[minimalRegStyles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]} placeholder="Your email address" placeholderTextColor={colors.textSecondary} keyboardType="email-address" autoCapitalize="none" value={email} onChangeText={setEmail} editable={!isLoading} />

           <Text style={[minimalRegStyles.label, { color: colors.textSecondary }]}>Phone Number</Text>
           <TextInput style={[minimalRegStyles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]} placeholder="Your phone number" placeholderTextColor={colors.textSecondary} keyboardType="phone-pad" value={phone} onChangeText={setPhone} editable={!isLoading} />

           <Text style={[minimalRegStyles.label, { color: colors.textSecondary }]}>Create Password</Text>
           <View style={[minimalRegStyles.passwordContainer, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
             <TextInput style={[minimalRegStyles.passwordInput, { color: colors.textPrimary }]} placeholder="Must be at least 8 chars" placeholderTextColor={colors.textSecondary} secureTextEntry={secureText} value={password} onChangeText={setPassword} editable={!isLoading} />
             <TouchableOpacity onPress={() => setSecureText(!secureText)}>
               <Ionicons name={secureText ? "eye-off-outline" : "eye-outline"} size={20} color={colors.textSecondary} />
             </TouchableOpacity>
           </View>

           <TouchableOpacity onPress={handleRegister} style={minimalRegStyles.btnWrap} disabled={isLoading}>
             <LinearGradient colors={[primary, primary === '#1D4ED8' ? '#60A5FA' : primary]} style={[minimalRegStyles.primaryBtn, { shadowOpacity: isDarkMode ? 0 : 0.1 }]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
               {isLoading ? (
                 <ActivityIndicator color="#FFF" />
               ) : (
                 <Text style={minimalRegStyles.primaryBtnText}>Register Now</Text>
               )}
             </LinearGradient>
           </TouchableOpacity>

           <View style={minimalRegStyles.loginRow}>
             <Text style={[minimalRegStyles.loginTextPrompt, { color: colors.textSecondary }]}>Already have an account? </Text>
             <TouchableOpacity onPress={() => router.replace('/(auth)/login')} disabled={isLoading}>
               <Text style={[minimalRegStyles.loginTextAction, { color: isDarkMode ? '#FFFFFF' : primary }]}>Log in</Text>
             </TouchableOpacity>
           </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});
