import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as LocalAuthentication from "expo-local-authentication";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import apiClient from "../../../api/client";
import { useAlertStore } from "../../../store/useAlertStore";
import { useAuthStore } from "../../../store/useAuthStore";
import { useToastStore } from "../../../store/useToastStore";
import { extractErrorMessage } from "../../../utils/errorExtractor";
import { attemptOfflineLogin, getSecurePassword, isNetworkError, saveSecurePassword, syncAndResolvePostAuthRoute } from "../../../utils/offlineAuth";
import { LoginOtpModal } from "../../LoginOtpModal";

interface ModernLoginProps {
  colors: any;
  primary: string;
  secondary: string;
  isDarkMode: boolean;
  fonts: {
    light: string;
    regular: string;
    medium: string;
    semiBold: string;
    bold: string;
    extraBold: string;
  };
}

export default function ModernLogin({
  colors,
  primary,
  secondary,
  isDarkMode,
  fonts,
}: ModernLoginProps) {
  const router = useRouter();
  const setToken = useAuthStore((state) => state.setToken);
  const setUser = useAuthStore((state) => state.setUser);
  const { lastEmail, setLastEmail, userPassword, setUserPassword, isBiometricActive } = useAuthStore();
  const { showAlert } = useAlertStore();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpVisible, setOtpVisible] = useState(false);
  const [otpMessage, setOtpMessage] = useState("");
  const [secureText, setSecureText] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [isBiometricLoading, setIsBiometricLoading] = useState(false);
  const [isBiometricSupported, setIsBiometricSupported] = useState(false);
  const [focusedField, setFocusedField] = useState<"email" | "password" | null>(null);
  const [usePassword, setUsePassword] = useState(false);
  const [hasSavedCredentials, setHasSavedCredentials] = useState(false);
  const [autoPrompted, setAutoPrompted] = useState(false);

  // Auto-fill last logged in email if present
  useEffect(() => {
    if (lastEmail && !email) {
      setEmail(lastEmail);
    }
  }, [lastEmail]);

  // Check biometric support
  useEffect(() => {
    (async () => {
      try {
        const compatible = await LocalAuthentication.hasHardwareAsync();
        const enrolled = await LocalAuthentication.isEnrolledAsync();
        setIsBiometricSupported(compatible && enrolled);
      } catch (e) {
        setIsBiometricSupported(false);
      }
    })();
  }, []);

  // Check whether biometric credentials were saved for the last user
  useEffect(() => {
    (async () => {
      const target = (lastEmail || "").trim();
      if (!target) {
        setHasSavedCredentials(false);
        return;
      }
      const saved = await getSecurePassword(target);
      setHasSavedCredentials(!!saved);
    })();
  }, [lastEmail]);

  const showBiometricOnly =
    isBiometricSupported && isBiometricActive && hasSavedCredentials && !usePassword;

  const handleLoginWithParams = async (
    loginEmail: string,
    loginPass: string,
  ) => {
    setIsLoading(true);
    try {
      const response = await apiClient.post("/login", {
        email: loginEmail.trim(),
        password: loginPass,
      });

      if (response.data?.token) {
        const userEmail = (response.data.user?.email || loginEmail).trim();
        setToken(response.data.token);
        setUser(response.data.user);
        setLastEmail(userEmail);
        setUserPassword(loginPass);

        // Save password for future biometric & offline login
        await saveSecurePassword(userEmail, loginPass);

        const nextRoute = await syncAndResolvePostAuthRoute(userEmail);
        router.replace(nextRoute);
      } else {
        const msg = response.data?.message || "";
        if (response.data?.otp_require || response.data?.otp_required === true || response.data?.requires_otp === true) {
          setEmail(loginEmail);
          setPassword(loginPass);
          setOtpMessage(msg);
          setOtpVisible(true);
        } else {
          showAlert({
            title: "Authentication Error",
            message: msg || "Invalid credentials",
            type: "error",
          });
        }
      }
    } catch (err: any) {
      if (err.response?.data?.otp_require || err.response?.data?.otp_required === true || err.response?.data?.requires_otp === true) {
        setEmail(loginEmail);
        setPassword(loginPass);
        setOtpMessage(err.response?.data?.message || "");
        setOtpVisible(true);
        return;
      }
      if (isNetworkError(err)) {
        const ok = await attemptOfflineLogin(loginEmail, loginPass);
        if (ok) {
          useToastStore
            .getState()
            .showToast("No internet — signed in with offline cache.", "warning");
          router.replace("/");
          return;
        }
        showAlert({
          title: "No Internet Connection",
          message: "Please connect to the internet to sign in.",
          type: "error",
        });
        return;
      }
      showAlert({
        title: "Login Failed",
        message: extractErrorMessage(err, "Unable to reach server. Please check your internet connection."),
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleLogin = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      showAlert({
        title: "Missing Information",
        message: "Please enter both your email address and password.",
        type: "warning",
      });
      return;
    }

    // Fast local verification: if credentials match saved user on phone, open immediately
    let savedPass = userPassword;
    if (!savedPass) {
      savedPass = await getSecurePassword(trimmedEmail);
    }

    const currentToken = useAuthStore.getState().token;
    const currentUser = useAuthStore.getState().user;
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

    await handleLoginWithParams(trimmedEmail, password);
  };

  const handleBiometricLogin = async () => {
    const targetEmail = (email || lastEmail || "").trim();
    if (!targetEmail) {
      showAlert({
        title: "Email Required",
        message: "Please enter your email address to authenticate with biometrics.",
        type: "warning",
      });
      return;
    }

    setIsBiometricLoading(true);
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Sign in with Biometrics",
        cancelLabel: "Use Password",
        disableDeviceFallback: false,
      });

      if (result.success) {
        const savedPassword = await getSecurePassword(targetEmail);

        if (savedPassword) {
          const currentToken = useAuthStore.getState().token;
          const currentUser = useAuthStore.getState().user;
          const isSameEmail =
            (lastEmail && lastEmail.toLowerCase().trim() === targetEmail.toLowerCase()) ||
            (currentUser?.email && currentUser.email.toLowerCase().trim() === targetEmail.toLowerCase());

          if (currentToken && currentUser && isSameEmail) {
            const userEmail = (currentUser?.email || targetEmail).trim();
            setLastEmail(userEmail);
            setUserPassword(savedPassword);
            const nextRoute = await syncAndResolvePostAuthRoute(userEmail);
            router.replace(nextRoute);
            return;
          }

          await handleLoginWithParams(targetEmail, savedPassword);
        } else {
          showAlert({
            title: "First-time Sign In",
            message: "Biometrics verified! Please enter your password once to link your biometrics for future quick logins.",
            type: "info",
          });
        }
      }
    } catch (e) {
      console.log("Biometric login error:", e);
    } finally {
      setIsBiometricLoading(false);
    }
  };

  // Auto-prompt fingerprint when quick login is available
  useEffect(() => {
    if (showBiometricOnly && !autoPrompted) {
      setAutoPrompted(true);
      const t = setTimeout(() => handleBiometricLogin(), 400);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [showBiometricOnly]);

  const styles = StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    container: {
      flexGrow: 1,
      paddingHorizontal: 22,
      paddingBottom: 32,
    },
    // Top Ambient Glow
    ambientGlow: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 220,
    },
    // Navigation bar
    navBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      marginBottom: 8,
    },
    backButton: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: isDarkMode ? "rgba(255,255,255,0.06)" : "#FFFFFF",
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#000",
      shadowOpacity: isDarkMode ? 0 : 0.04,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 6,
      elevation: 2,
    },
    // Header section
    headerSection: {
      alignItems: "center",
      marginTop: 6,
      marginBottom: 28,
    },
    logoBox: {
      width: 68,
      height: 68,
      borderRadius: 22,
      backgroundColor: isDarkMode ? "#1E293B" : "#FFFFFF",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 16,
      borderWidth: 1,
      borderColor: isDarkMode ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
      shadowColor: primary,
      shadowOpacity: isDarkMode ? 0.25 : 0.12,
      shadowOffset: { width: 0, height: 6 },
      shadowRadius: 14,
      elevation: 6,
    },
    logoImage: {
      width: 44,
      height: 44,
    },
    title: {
      fontSize: 26,
      color: colors.textPrimary,
      fontFamily: fonts.extraBold,
      letterSpacing: -0.5,
      marginBottom: 6,
      textAlign: "center",
    },
    subtitle: {
      fontSize: 14,
      color: colors.textSecondary,
      fontFamily: fonts.medium,
      textAlign: "center",
      lineHeight: 20,
      paddingHorizontal: 20,
    },
    // Form Card
    formCard: {
      backgroundColor: colors.surface,
      borderRadius: 26,
      padding: 24,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOpacity: isDarkMode ? 0.35 : 0.06,
      shadowOffset: { width: 0, height: 8 },
      shadowRadius: 20,
      elevation: 4,
    },
    fieldGroup: {
      marginBottom: 20,
    },
    fieldLabel: {
      fontSize: 13,
      color: colors.textPrimary,
      fontFamily: fonts.semiBold,
      marginBottom: 8,
    },
    inputContainer: {
      flexDirection: "row",
      alignItems: "center",
      height: 56,
      borderRadius: 16,
      paddingHorizontal: 16,
      borderWidth: 1.5,
    },
    inputField: {
      flex: 1,
      fontSize: 15,
      color: colors.textPrimary,
      fontFamily: fonts.medium,
      marginLeft: 12,
      marginRight: 6,
      paddingVertical: 0,
    },
    iconButton: {
      padding: 6,
    },
    // Forgot Password
    forgotContainer: {
      alignSelf: "flex-end",
      marginTop: -4,
      marginBottom: 24,
      paddingVertical: 4,
    },
    forgotText: {
      fontSize: 13,
      color: primary,
      fontFamily: fonts.bold,
    },
    // Submit CTA
    submitButton: {
      height: 56,
      borderRadius: 16,
      overflow: "hidden",
      backgroundColor: primary,
      shadowColor: primary,
      shadowOpacity: 0.3,
      shadowOffset: { width: 0, height: 6 },
      shadowRadius: 14,
      elevation: 5,
    },
    submitGradient: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
    },
    submitText: {
      color: "#FFFFFF",
      fontSize: 16,
      fontFamily: fonts.bold,
      letterSpacing: 0.3,
    },
    // Biometric Option
    dividerRow: {
      flexDirection: "row",
      alignItems: "center",
      marginVertical: 20,
    },
    dividerLine: {
      flex: 1,
      height: 1,
      backgroundColor: colors.border,
    },
    dividerText: {
      paddingHorizontal: 14,
      fontSize: 12,
      color: colors.textSecondary,
      fontFamily: fonts.medium,
      textTransform: "uppercase",
      letterSpacing: 0.8,
    },
    biometricButton: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      height: 54,
      borderRadius: 16,
      backgroundColor: isDarkMode ? "rgba(255,255,255,0.04)" : "rgba(0,0,0,0.02)",
      borderWidth: 1.5,
      borderColor: colors.border,
      gap: 12,
    },
    biometricText: {
      fontSize: 14,
      color: colors.textPrimary,
      fontFamily: fonts.semiBold,
    },
    // Footer Link
    footerRow: {
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      marginTop: 28,
      paddingVertical: 8,
    },
    footerPrompt: {
      fontSize: 14,
      color: colors.textSecondary,
      fontFamily: fonts.medium,
    },
    footerAction: {
      fontSize: 14,
      color: primary,
      fontFamily: fonts.bold,
    },
    fingerprintCircle: {
      width: 130,
      height: 130,
      borderRadius: 65,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: primary + "15",
      borderWidth: 2,
      borderColor: primary + "40",
    },
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

      {/* Ambient background glow for modern depth */}
      <LinearGradient
        colors={[
          isDarkMode ? "rgba(29, 78, 216, 0.18)" : "rgba(37, 99, 235, 0.08)",
          "transparent",
        ]}
        style={styles.ambientGlow}
        pointerEvents="none"
      />

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Top Bar */}
          <View style={styles.navBar}>
            <TouchableOpacity
              style={styles.backButton}
              onPress={() => router.back()}
              accessibilityLabel="Go back"
              accessibilityRole="button"
            >
              <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
            </TouchableOpacity>
            <View style={{ width: 42 }} />
          </View>

          {/* Hero Branding */}
          <View style={styles.headerSection}>
            <View style={styles.logoBox}>
              <Image
                source={require("../../../assets/images/alfadatasub.png")}
                style={styles.logoImage}
                resizeMode="contain"
              />
            </View>
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>
              Sign in to manage your digital wallet, bills & services
            </Text>
          </View>

          {/* Main Card Form */}
          {showBiometricOnly ? (
            <View style={[styles.formCard, { alignItems: "center" }]}>
              <Text style={[styles.fieldLabel, { marginBottom: 20, textAlign: "center" }]}>
                {(email || lastEmail || "").trim()}
              </Text>
              <TouchableOpacity
                onPress={handleBiometricLogin}
                disabled={isLoading || isBiometricLoading}
                activeOpacity={0.8}
                accessibilityLabel="Sign in with fingerprint"
                style={styles.fingerprintCircle}
              >
                {isBiometricLoading || isLoading ? (
                  <ActivityIndicator color={primary} size="large" />
                ) : (
                  <Ionicons name="finger-print" size={64} color={primary} />
                )}
              </TouchableOpacity>
              <Text style={[styles.subtitle, { marginTop: 16, marginBottom: 24 }]}>
                Touch the fingerprint sensor to sign in
              </Text>
              <TouchableOpacity
                onPress={() => setUsePassword(true)}
                disabled={isLoading || isBiometricLoading}
                style={[styles.biometricButton, { alignSelf: "stretch" }]}
                activeOpacity={0.7}
              >
                <Ionicons name="lock-closed-outline" size={20} color={primary} />
                <Text style={styles.biometricText} numberOfLines={1}>Login with password</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={styles.formCard}>
              {/* Email Field */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Email, Phone number or Username</Text>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      borderColor:
                        focusedField === "email" ? primary : colors.border,
                      backgroundColor:
                        focusedField === "email"
                          ? isDarkMode
                            ? "rgba(37, 99, 235, 0.08)"
                            : "rgba(37, 99, 235, 0.03)"
                          : colors.inputBg,
                    },
                  ]}
                >
                  <Ionicons
                    name={focusedField === "email" ? "mail" : "mail-outline"}
                    size={20}
                    color={focusedField === "email" ? primary : colors.textSecondary}
                  />
                  <TextInput
                    style={styles.inputField}
                    placeholder="Email, Phone number or Username"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="email-address"
                    autoCapitalize="none"
                    autoCorrect={false}
                    value={email}
                    onChangeText={setEmail}
                    onFocus={() => setFocusedField("email")}
                    onBlur={() => setFocusedField(null)}
                    editable={!isLoading && !isBiometricLoading}
                  />
                  {email.length > 0 && (
                    <TouchableOpacity
                      onPress={() => setEmail("")}
                      style={styles.iconButton}
                    >
                      <Ionicons
                        name="close-circle"
                        size={18}
                        color={colors.textSecondary}
                      />
                    </TouchableOpacity>
                  )}
                </View>
              </View>

              {/* Password Field */}
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Password</Text>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      borderColor:
                        focusedField === "password" ? primary : colors.border,
                      backgroundColor:
                        focusedField === "password"
                          ? isDarkMode
                            ? "rgba(37, 99, 235, 0.08)"
                            : "rgba(37, 99, 235, 0.03)"
                          : colors.inputBg,
                    },
                  ]}
                >
                  <Ionicons
                    name={focusedField === "password" ? "lock-closed" : "lock-closed-outline"}
                    size={20}
                    color={focusedField === "password" ? primary : colors.textSecondary}
                  />
                  <TextInput
                    style={styles.inputField}
                    placeholder="Enter your password"
                    placeholderTextColor={colors.textSecondary}
                    secureTextEntry={secureText}
                    autoCapitalize="none"
                    value={password}
                    onChangeText={setPassword}
                    onFocus={() => setFocusedField("password")}
                    onBlur={() => setFocusedField(null)}
                    editable={!isLoading && !isBiometricLoading}
                  />
                  <TouchableOpacity
                    onPress={() => setSecureText(!secureText)}
                    style={styles.iconButton}
                  >
                    <Ionicons
                      name={secureText ? "eye-outline" : "eye-off-outline"}
                      size={20}
                      color={colors.textSecondary}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* Forgot Password */}
              <TouchableOpacity
                style={styles.forgotContainer}
                onPress={() => router.push("/(auth)/forgot-password" as any)}
                disabled={isLoading || isBiometricLoading}
              >
                <Text style={styles.forgotText}>Forgot password?</Text>
              </TouchableOpacity>

              {/* Primary Submit Button */}
              <TouchableOpacity
                style={styles.submitButton}
                onPress={handleLogin}
                disabled={isLoading || isBiometricLoading}
                activeOpacity={0.85}
              >
                <View
                  style={[
                    styles.submitGradient,
                    { height: 56, width: "100%", backgroundColor: primary },
                  ]}
                >
                  {isLoading ? (
                    <ActivityIndicator color="#FFFFFF" size="small" />
                  ) : (
                    <>
                      <Text style={[styles.submitText, { color: "#FFFFFF" }]}>Sign In</Text>
                      <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                    </>
                  )}
                </View>
              </TouchableOpacity>

              {/* Biometric Quick Login */}
              {isBiometricSupported && (
                <>
                  <View style={styles.dividerRow}>
                    <View style={styles.dividerLine} />
                    <Text style={styles.dividerText}>or continue with</Text>
                    <View style={styles.dividerLine} />
                  </View>

                  <TouchableOpacity
                    style={styles.biometricButton}
                    onPress={handleBiometricLogin}
                    disabled={isLoading || isBiometricLoading}
                    activeOpacity={0.7}
                  >
                    {isBiometricLoading ? (
                      <ActivityIndicator color={primary} size="small" />
                    ) : (
                      <>
                        <Ionicons name="finger-print" size={24} color={primary} />
                        <Text style={styles.biometricText}>Quick Biometric Sign In</Text>
                      </>
                    )}
                  </TouchableOpacity>
                </>
              )}
            </View>
          )}

          {/* Footer Link */}
          <View style={styles.footerRow}>
            <Text style={styles.footerPrompt}>Don't have an account? </Text>
            <TouchableOpacity
              onPress={() => router.push("/(auth)/register")}
              disabled={isLoading || isBiometricLoading}
            >
              <Text style={styles.footerAction}>Create an account</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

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
