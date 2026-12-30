import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../../api/client';
import { useAlertStore } from '../../../store/useAlertStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { useToastStore } from '../../../store/useToastStore';
import { extractErrorMessage } from '../../../utils/errorExtractor';
import { attemptOfflineLogin, getSecurePassword, isNetworkError, saveSecurePassword, syncAndResolvePostAuthRoute } from '../../../utils/offlineAuth';
import { LoginOtpModal } from '../../LoginOtpModal';

export default function MinimalLogin({ colors, primary, isDarkMode, fonts }: any) {
  const router = useRouter();
  const setToken = useAuthStore((state) => state.setToken);
  const setUser = useAuthStore((state) => state.setUser);
  const { setLastEmail, setUserPassword } = useAuthStore();
  const { showAlert } = useAlertStore();

  const [secureText, setSecureText] = useState(true);
  const [isLoading, setIsLoading] = useState(false);

  // Form State
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otpVisible, setOtpVisible] = useState(false);
  const [otpMessage, setOtpMessage] = useState('');

  const handleLogin = async () => {
    if (!email || !password) {
      showAlert({
        title: 'Error',
        message: 'Please enter your email and password.',
        type: 'warning'
      });
      return;
    }

    // Fast local verification
    const trimmedEmail = email.trim();
    let savedPass = useAuthStore.getState().userPassword;
    if (!savedPass) {
      savedPass = await getSecurePassword(trimmedEmail);
    }

    const currentToken = useAuthStore.getState().token;
    const currentUser = useAuthStore.getState().user;
    const lastEmail = useAuthStore.getState().lastEmail;
    const isSameEmail =
      (lastEmail && lastEmail.toLowerCase().trim() === trimmedEmail.toLowerCase()) ||
      (currentUser?.email && currentUser.email.toLowerCase().trim() === trimmedEmail.toLowerCase());

    if (currentToken && currentUser && isSameEmail && savedPass && savedPass === password) {
      const userEmail = (currentUser?.email || trimmedEmail).trim();
      setLastEmail(userEmail);
      setUserPassword(password);
      const nextRoute = await syncAndResolvePostAuthRoute(userEmail);
      router.replace(nextRoute);
      return;
    }

    setIsLoading(true);
    try {
      const response = await apiClient.post('/login', {
        email: email,
        password: password
      });

      if (response.data?.token) {
        const userEmail = (response.data.user?.email || email).trim();
        setToken(response.data.token);
        setUser(response.data.user);
        setLastEmail(userEmail);
        setUserPassword(password);
        
        // Save password for future biometric & offline login
        await saveSecurePassword(userEmail, password);
        
        const nextRoute = await syncAndResolvePostAuthRoute(userEmail);
        router.replace(nextRoute);
      } else {
        const msg = response.data?.message || '';
        if (response.data?.otp_require || response.data?.otp_required === true || response.data?.requires_otp === true) {
          setOtpMessage(msg);
          setOtpVisible(true);
        } else {
          showAlert({
            title: 'Login Failed',
            message: msg || 'Invalid credentials',
            type: 'error'
          });
        }
      }
    } catch (err: any) {
      if (err.response?.data?.otp_require || err.response?.data?.otp_required === true || err.response?.data?.requires_otp === true) {
        setOtpMessage(err.response?.data?.message || '');
        setOtpVisible(true);
        return;
      }
      if (isNetworkError(err)) {
        const ok = await attemptOfflineLogin(email, password);
        if (ok) {
          useToastStore.getState().showToast('No internet — signed in with offline cache.', 'warning');
          router.replace('/');
          return;
        }
        showAlert({
          title: 'No Internet Connection',
          message: 'Please connect to the internet to sign in.',
          type: 'error',
        });
        return;
      }
      showAlert({ title: 'Login Failed', message: extractErrorMessage(err), type: 'error' });
      console.error('Login error', err);
    } finally {
      setIsLoading(false);
    }
  };

  const minimalLoginStyles = StyleSheet.create({
    safeArea: { flex: 1 },
    container: { flex: 1, padding: 24 },
    content: { flex: 1, justifyContent: 'center', paddingBottom: 120 },
    backBtn: { marginBottom: 20, width: 40, height: 40, justifyContent: 'center', alignItems: 'flex-start' },
    title: { fontSize: 32, fontWeight: '800', marginBottom: 8, textAlign: 'left', fontFamily: fonts.extraBold },
    subtitle: { fontSize: 16, marginBottom: 32, textAlign: 'left', fontFamily: fonts.medium },
    form: { width: '100%' },
    label: { fontSize: 14, fontWeight: '600', marginBottom: 8, fontFamily: fonts.bold },
    input: { borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, paddingVertical: 16, fontSize: 16, marginBottom: 20, fontFamily: fonts.semiBold },
    passwordContainer: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, borderRadius: 12, paddingHorizontal: 16, marginBottom: 8 },
    passwordInput: { flex: 1, paddingVertical: 16, fontSize: 16, fontFamily: fonts.semiBold },
    forgotBtn: { alignSelf: 'flex-end', marginBottom: 32 },
    forgotText: { fontWeight: '600', fontSize: 14, fontFamily: fonts.bold },
    primaryBtn: { paddingVertical: 18, borderRadius: 16, alignItems: 'center', elevation: 4 },
    primaryBtnText: { color: '#FFFFFF', fontSize: 18, fontWeight: '700', fontFamily: fonts.extraBold },
    signupWrap: { flexDirection: 'row', justifyContent: 'center', marginTop: 32 },
    signupText: { fontSize: 15, fontWeight: '600', fontFamily: fonts.medium },
    signupLink: { fontSize: 15, fontWeight: '700', fontFamily: fonts.bold },
  });

  return (
    <SafeAreaView style={[minimalLoginStyles.safeArea, { backgroundColor: colors.background }]}>
      <View style={minimalLoginStyles.container}>
        <TouchableOpacity style={minimalLoginStyles.backBtn} disabled={isLoading} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>

        <View style={minimalLoginStyles.content}>
          <Text style={[minimalLoginStyles.title, { color: colors.textPrimary }]}>Sign In</Text>
          <Text style={[minimalLoginStyles.subtitle, { color: colors.textSecondary }]}>Connect to your account securely.</Text>

        <View style={minimalLoginStyles.form}>
          <Text style={[minimalLoginStyles.label, { color: colors.textSecondary }]}>Email, Phone number or Username</Text>
          <TextInput
            style={[minimalLoginStyles.input, { backgroundColor: colors.inputBg, borderColor: colors.border, color: colors.textPrimary }]}
            placeholder="Email, Phone number or Username"
            placeholderTextColor={colors.textSecondary}
            keyboardType="email-address"
            autoCapitalize="none"
            value={email}
            editable={!isLoading}
            onChangeText={setEmail}
          />

          <Text style={[minimalLoginStyles.label, { color: colors.textSecondary }]}>Password</Text>
          <View style={[minimalLoginStyles.passwordContainer, { backgroundColor: colors.inputBg, borderColor: colors.border }]}>
            <TextInput
              style={[minimalLoginStyles.passwordInput, { color: colors.textPrimary }]}
              placeholder="Your password"
              placeholderTextColor={colors.textSecondary}
              secureTextEntry={secureText}
              value={password}
              editable={!isLoading}
              onChangeText={setPassword}
            />
            <TouchableOpacity onPress={() => setSecureText(!secureText)}>
              <Ionicons name={secureText ? "eye-off-outline" : "eye-outline"} size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity style={minimalLoginStyles.forgotBtn} disabled={isLoading} onPress={() => router.push('/(auth)/forgot-password' as any)}>
            <Text style={[minimalLoginStyles.forgotText, { color: isDarkMode ? '#FFFFFF' : primary }]}>Forgot password?</Text>
          </TouchableOpacity>

          <TouchableOpacity onPress={() => handleLogin()} disabled={isLoading}>
            <LinearGradient colors={[primary, primary === '#1D4ED8' ? '#60A5FA' : primary]} style={[minimalLoginStyles.primaryBtn, { shadowOpacity: isDarkMode ? 0 : 0.1 }]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }}>
              {isLoading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <Text style={minimalLoginStyles.primaryBtnText}>Proceed</Text>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <View style={minimalLoginStyles.signupWrap}>
            <Text style={[minimalLoginStyles.signupText, { color: colors.textSecondary }]}>New here? </Text>
            <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
              <Text style={[minimalLoginStyles.signupLink, { color: isDarkMode ? '#FFFFFF' : primary }]}>Join Now</Text>
            </TouchableOpacity>
          </View>
          </View>
        </View>
      </View>

      <LoginOtpModal
        visible={otpVisible}
        email={email}
        password={password}
        message={otpMessage}
        onClose={() => setOtpVisible(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});
