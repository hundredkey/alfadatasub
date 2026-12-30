import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { ActivityIndicator, Dimensions, StatusBar, StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../../api/client';
import { useAlertStore } from '../../../store/useAlertStore';
import { useAuthStore } from '../../../store/useAuthStore';
import { useToastStore } from '../../../store/useToastStore';
import { extractErrorMessage } from '../../../utils/errorExtractor';
import { attemptOfflineLogin, getSecurePassword, isNetworkError, saveSecurePassword, syncAndResolvePostAuthRoute } from '../../../utils/offlineAuth';
import { LoginOtpModal } from '../../LoginOtpModal';

const { width } = Dimensions.get('window');

export default function DefaultLogin({ colors, primary, isDarkMode, fonts }: any) {
  const router = useRouter();
  const setToken = useAuthStore((state) => state.setToken);
  const setUser = useAuthStore((state) => state.setUser);
  const { setLastEmail, setUserPassword } = useAuthStore();
  const { showAlert } = useAlertStore();

  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [secureMode, setSecureMode] = useState(true);
  const [otpVisible, setOtpVisible] = useState(false);
  const [otpMessage, setOtpMessage] = useState('');

  const completeLogin = async (token: string, user: any) => {
    const userEmail = (user?.email || email).trim();
    setToken(token);
    setUser(user);
    setLastEmail(userEmail);
    setUserPassword(password);

    await saveSecurePassword(userEmail, password);

    const nextRoute = await syncAndResolvePostAuthRoute(userEmail);
    router.replace(nextRoute);
  };

  const handleLogin = async () => {
    if (!email || !password) {
      showAlert({ title: 'Input Needed', message: 'Please fill in all fields.', type: 'warning' });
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
      const response = await apiClient.post('/login', { email, password });
      if (response.data?.token) {
        await completeLogin(response.data.token, response.data.user);
      } else {
        const msg = response.data?.message || '';
        if (response.data?.otp_require || response.data?.otp_required === true || response.data?.requires_otp === true) {
          setOtpMessage(msg);
          setOtpVisible(true);
        } else {
          showAlert({ title: 'Auth Failed', message: msg || 'Invalid credentials', type: 'error' });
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
    } finally {
      setIsLoading(false);
    }
  };

  const dashboardStyles = StyleSheet.create({
    miniSafe: { flex: 1 },
    watermarkContainer: { position: 'absolute', top: -50, right: -50 },
    watermarkText: { fontSize: 280, fontWeight: '900', fontFamily: fonts.extraBold },

    miniContent: { flex: 1, padding: 32, justifyContent: 'space-between' },
    miniHeader: { marginTop: 40 },
    miniSubtitle: { fontSize: 13, fontWeight: '700', textTransform: 'uppercase', letterSpacing: 2, marginBottom: 8, fontFamily: fonts.bold },
    miniTitle: { fontSize: 64, fontWeight: '900', letterSpacing: -2, lineHeight: 64, fontFamily: fonts.extraBold },
    accentLine: { width: 40, height: 6, marginTop: 20, borderRadius: 3 },

    miniForm: { marginTop: -40 },
    inputWrapper: { marginBottom: 32 },
    inputLabel: { fontSize: 12, fontWeight: '800', textTransform: 'uppercase', letterSpacing: 1, marginBottom: 8, opacity: 0.6, fontFamily: fonts.bold },
    miniInput: { borderBottomWidth: 2, paddingVertical: 12, fontSize: 18, fontWeight: '600', fontFamily: fonts.semiBold },
    passwordRow: { flexDirection: 'row', alignItems: 'center' },
    flexInput: { flex: 1, fontSize: 18, fontWeight: '600', fontFamily: fonts.semiBold },

    forgotLink: { alignSelf: 'flex-start', marginTop: -16 },
    forgotText: { fontSize: 14, fontWeight: '700', fontFamily: fonts.bold },

    bottomSection: { gap: 20, marginBottom: 20 },
    miniPrimaryBtn: { height: 72, borderRadius: 24, flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 12, elevation: 2, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowRadius: 8 },
    miniPrimaryText: { color: '#FFF', fontSize: 18, fontWeight: '800', fontFamily: fonts.bold },

    registerLink: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center' },
    regText: { fontSize: 15, fontWeight: '500', fontFamily: fonts.medium },
    regTextBold: { fontSize: 15, fontWeight: '700', fontFamily: fonts.bold },
  });

  return (
    <SafeAreaView style={[dashboardStyles.miniSafe, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
      {/* Background Watermark */}
      <View style={dashboardStyles.watermarkContainer} pointerEvents="none">
        <Text style={[dashboardStyles.watermarkText, { color: primary, opacity: isDarkMode ? 0.03 : 0.05 }]}>DB</Text>
      </View>

      <View style={dashboardStyles.miniContent}>
        <View style={dashboardStyles.miniHeader}>
          <Text style={[dashboardStyles.miniSubtitle, { color: isDarkMode ? '#FFFFFF' : primary }]}>Portal Access</Text>
          <Text style={[dashboardStyles.miniTitle, { color: colors.textPrimary }]}>Sign In.</Text>
          <View style={[dashboardStyles.accentLine, { backgroundColor: primary }]} />
        </View>

        <View style={dashboardStyles.miniForm}>
          <View style={dashboardStyles.inputWrapper}>
            <Text style={[dashboardStyles.inputLabel, { color: colors.textSecondary }]}>Email, Phone number or Username</Text>
            <TextInput
              style={[dashboardStyles.miniInput, { borderBottomColor: colors.border, color: colors.textPrimary }]}
              placeholder="Email, Phone number or Username"
              placeholderTextColor={colors.textSecondary}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
            />
          </View>

          <View style={dashboardStyles.inputWrapper}>
            <Text style={[dashboardStyles.inputLabel, { color: colors.textSecondary }]}>Secret</Text>
            <View style={[dashboardStyles.miniInput, dashboardStyles.passwordRow, { borderBottomColor: colors.border }]}>
              <TextInput
                style={[dashboardStyles.flexInput, { color: colors.textPrimary }]}
                placeholder="Enter password"
                placeholderTextColor={colors.textSecondary}
                secureTextEntry={secureMode}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity onPress={() => setSecureMode(!secureMode)}>
                <Ionicons name={secureMode ? "eye-off" : "eye"} size={22} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity onPress={() => router.push('/(auth)/forgot-password' as any)} style={dashboardStyles.forgotLink}>
            <Text style={[dashboardStyles.forgotText, { color: isDarkMode ? '#FFFFFF' : primary }]}>Issues signing in?</Text>
          </TouchableOpacity>
        </View>

        <View style={dashboardStyles.bottomSection}>
          <TouchableOpacity style={[dashboardStyles.miniPrimaryBtn, { backgroundColor: primary, shadowOpacity: isDarkMode ? 0 : 0.1 }]} onPress={handleLogin} disabled={isLoading}>
            {isLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Text style={dashboardStyles.miniPrimaryText}>Proceed to Dashboard</Text>
                <Ionicons name="chevron-forward" size={20} color="#FFF" />
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity onPress={() => router.push('/(auth)/register')} style={dashboardStyles.registerLink}>
            <Text style={[dashboardStyles.regText, { color: colors.textSecondary }]}>Not a member yet? </Text>
            <Text style={[dashboardStyles.regTextBold, { color: isDarkMode ? '#FFFFFF' : primary }]}>Join us</Text>
          </TouchableOpacity>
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
  // Legacy styles kept for reference
});

