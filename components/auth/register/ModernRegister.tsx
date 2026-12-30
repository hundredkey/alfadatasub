import { normalizeNigerianPhone } from "../../../utils/phone";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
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
import { extractErrorMessage } from "../../../utils/errorExtractor";

interface ModernRegisterProps {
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
  initialReferralCode?: string;
}

export default function ModernRegister({
  colors,
  primary,
  secondary,
  isDarkMode,
  fonts,
  initialReferralCode,
}: ModernRegisterProps) {
  const router = useRouter();
  const setToken = useAuthStore((state) => state.setToken);
  const setUser = useAuthStore((state) => state.setUser);
  const { setLastEmail, setBiometricActive, setUserPassword } = useAuthStore();
  const { showAlert } = useAlertStore();

  const [isLoading, setIsLoading] = useState(false);
  const [securePassword, setSecurePassword] = useState(true);
  const [showReferral, setShowReferral] = useState(Boolean(initialReferralCode));

  // Form Fields
  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [referBy, setReferBy] = useState(initialReferralCode || "");

  useEffect(() => {
    if (initialReferralCode) {
      setReferBy(initialReferralCode);
      setShowReferral(true);
    }
  }, [initialReferralCode]);

  // Focus Tracker
  const [focusedField, setFocusedField] = useState<string | null>(null);

  const validateForm = () => {
    if (!name.trim() || name.trim().length < 2) {
      showAlert({
        title: "First Name Required",
        message: "Please enter your legal first name (at least 2 letters).",
        type: "warning",
      });
      return false;
    }
    if (!surname.trim() || surname.trim().length < 2) {
      showAlert({
        title: "Surname Required",
        message: "Please enter your legal surname / last name.",
        type: "warning",
      });
      return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!email.trim() || !emailRegex.test(email.trim())) {
      showAlert({
        title: "Invalid Email",
        message: "Please enter a valid email address.",
        type: "warning",
      });
      return false;
    }
    const cleanPhone = phone.trim().replace(/\s+/g, "");
    if (!cleanPhone || cleanPhone.length < 10) {
      showAlert({
        title: "Invalid Phone Number",
        message: "Please enter a valid phone number (at least 10 digits).",
        type: "warning",
      });
      return false;
    }
    if (!password || password.length < 6) {
      showAlert({
        title: "Password Too Short",
        message: "Your password must be at least 6 characters long.",
        type: "warning",
      });
      return false;
    }
    return true;
  };

  const handleRegister = async () => {
    if (!validateForm()) return;

    setIsLoading(true);
    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone = phone.trim().replace(/\s+/g, "");
    const generatedPin = '23456';

    try {
      const response = await apiClient.post("/register", {
        name: name.trim(),
        surname: surname.trim(),
        phone: cleanPhone,
        email: cleanEmail,
        password,
        password_confirmation: password,
        accesspin: generatedPin,
        refer_by: referBy.trim(),
      });

      if (response.data?.token) {
        const userEmail = (response.data.user?.email || cleanEmail).trim();
        setToken(response.data.token);
        setUser(response.data.user);
        setLastEmail(userEmail);
        setUserPassword(password);
        setBiometricActive(false);

        const sanitizedEmail = userEmail.replace(/[^a-zA-Z0-9.\-_]/g, "_");
        await SecureStore.setItemAsync(`password_${sanitizedEmail}`, password);

        router.replace("/(auth)/setup-flow");
      } else {
        showAlert({
          title: "Registration Failed",
          message: response.data?.message || "Could not complete account registration.",
          type: "error",
        });
      }
    } catch (err: any) {
      showAlert({
        title: "Registration Failed",
        message: extractErrorMessage(err, "Unable to reach server. Please check your network."),
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const styles = StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    container: {
      flexGrow: 1,
      paddingHorizontal: 22,
      paddingBottom: 40,
    },
    ambientGlow: {
      position: "absolute",
      top: 0,
      left: 0,
      right: 0,
      height: 220,
    },
    navBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 12,
      marginBottom: 6,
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
    headerSection: {
      alignItems: "center",
      marginTop: 4,
      marginBottom: 24,
    },
    logoBox: {
      width: 60,
      height: 60,
      borderRadius: 20,
      backgroundColor: isDarkMode ? "#1E293B" : "#FFFFFF",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 14,
      borderWidth: 1,
      borderColor: isDarkMode ? "rgba(255,255,255,0.08)" : "rgba(0,0,0,0.06)",
      shadowColor: primary,
      shadowOpacity: isDarkMode ? 0.25 : 0.12,
      shadowOffset: { width: 0, height: 6 },
      shadowRadius: 14,
      elevation: 6,
    },
    logoImage: {
      width: 38,
      height: 38,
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
      paddingHorizontal: 16,
    },
    // Form Card
    formCard: {
      backgroundColor: colors.surface,
      borderRadius: 26,
      padding: 22,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOpacity: isDarkMode ? 0.35 : 0.06,
      shadowOffset: { width: 0, height: 8 },
      shadowRadius: 20,
      elevation: 4,
    },
    sectionLabel: {
      fontSize: 11,
      color: primary,
      fontFamily: fonts.bold,
      textTransform: "uppercase",
      letterSpacing: 1.2,
      marginBottom: 12,
      marginTop: 6,
    },
    twoColRow: {
      flexDirection: "row",
      gap: 12,
      marginBottom: 16,
    },
    colFlex: {
      flex: 1,
    },
    fieldGroup: {
      marginBottom: 16,
    },
    fieldLabel: {
      fontSize: 13,
      color: colors.textPrimary,
      fontFamily: fonts.semiBold,
      marginBottom: 6,
    },
    inputContainer: {
      flexDirection: "row",
      alignItems: "center",
      height: 54,
      borderRadius: 16,
      paddingHorizontal: 14,
      borderWidth: 1.5,
    },
    inputField: {
      flex: 1,
      fontSize: 15,
      color: colors.textPrimary,
      fontFamily: fonts.medium,
      marginLeft: 10,
      marginRight: 6,
      paddingVertical: 0,
    },
    iconButton: {
      padding: 6,
    },
    pinHelperBox: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      marginTop: 6,
      paddingHorizontal: 4,
    },
    pinHelperText: {
      fontSize: 12,
      color: colors.textSecondary,
      fontFamily: fonts.regular,
      flex: 1,
    },
    referralToggle: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingVertical: 10,
      marginBottom: 16,
    },
    referralToggleText: {
      fontSize: 13,
      color: primary,
      fontFamily: fonts.semiBold,
    },
    // Submit Button
    submitButton: {
      height: 56,
      borderRadius: 16,
      overflow: "hidden",
      marginTop: 8,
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
  });

  const getInputBg = (field: string) => {
    if (focusedField === field) {
      return isDarkMode ? "rgba(37, 99, 235, 0.08)" : "rgba(37, 99, 235, 0.03)";
    }
    return colors.inputBg;
  };

  const getBorderColor = (field: string) => {
    return focusedField === field ? primary : colors.border;
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

      {/* Subtle Top Ambient Glow */}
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
            <Text style={styles.title}>Create Account</Text>
            <Text style={styles.subtitle}>
              Sign up to enjoy instant airtime, data & quick wallet transfers
            </Text>
          </View>

          {/* Form Card */}
          <View style={styles.formCard}>
            {/* Section 1: Names */}
            <Text style={styles.sectionLabel}>Personal Information</Text>
            <View style={styles.twoColRow}>
              <View style={styles.colFlex}>
                <Text style={styles.fieldLabel}>First Name</Text>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      borderColor: getBorderColor("name"),
                      backgroundColor: getInputBg("name"),
                    },
                  ]}
                >
                  <Ionicons
                    name="person-outline"
                    size={18}
                    color={focusedField === "name" ? primary : colors.textSecondary}
                  />
                  <TextInput
                    style={styles.inputField}
                    placeholder="Jane"
                    placeholderTextColor={colors.textSecondary}
                    value={name}
                    onChangeText={setName}
                    autoCapitalize="words"
                    onFocus={() => setFocusedField("name")}
                    onBlur={() => setFocusedField(null)}
                    editable={!isLoading}
                  />
                </View>
              </View>

              <View style={styles.colFlex}>
                <Text style={styles.fieldLabel}>Last Name</Text>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      borderColor: getBorderColor("surname"),
                      backgroundColor: getInputBg("surname"),
                    },
                  ]}
                >
                  <Ionicons
                    name="person-outline"
                    size={18}
                    color={focusedField === "surname" ? primary : colors.textSecondary}
                  />
                  <TextInput
                    style={styles.inputField}
                    placeholder="Doe"
                    placeholderTextColor={colors.textSecondary}
                    value={surname}
                    onChangeText={setSurname}
                    autoCapitalize="words"
                    onFocus={() => setFocusedField("surname")}
                    onBlur={() => setFocusedField(null)}
                    editable={!isLoading}
                  />
                </View>
              </View>
            </View>

            {/* Section 2: Contact */}
            <Text style={styles.sectionLabel}>Contact Details</Text>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Email Address</Text>
              <View
                style={[
                  styles.inputContainer,
                  {
                    borderColor: getBorderColor("email"),
                    backgroundColor: getInputBg("email"),
                  },
                ]}
              >
                <Ionicons
                  name="mail-outline"
                  size={18}
                  color={focusedField === "email" ? primary : colors.textSecondary}
                />
                <TextInput
                  style={styles.inputField}
                  placeholder="jane@example.com"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  value={email}
                  onChangeText={setEmail}
                  onFocus={() => setFocusedField("email")}
                  onBlur={() => setFocusedField(null)}
                  editable={!isLoading}
                />
              </View>
            </View>

            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Phone Number</Text>
              <View
                style={[
                  styles.inputContainer,
                  {
                    borderColor: getBorderColor("phone"),
                    backgroundColor: getInputBg("phone"),
                  },
                ]}
              >
                <Ionicons
                  name="call-outline"
                  size={18}
                  color={focusedField === "phone" ? primary : colors.textSecondary}
                />
                <TextInput
                  style={styles.inputField}
                  placeholder="08012345678"
                  placeholderTextColor={colors.textSecondary}
                  keyboardType="phone-pad"
                  value={phone}
                  onChangeText={(text) => setPhone(normalizeNigerianPhone(text))}
                  onFocus={() => setFocusedField("phone")}
                  onBlur={() => setFocusedField(null)}
                  editable={!isLoading}
                />
              </View>
            </View>

            {/* Section 3: Security */}
            <Text style={styles.sectionLabel}>Security & PIN</Text>
            <View style={styles.fieldGroup}>
              <Text style={styles.fieldLabel}>Password</Text>
              <View
                style={[
                  styles.inputContainer,
                  {
                    borderColor: getBorderColor("password"),
                    backgroundColor: getInputBg("password"),
                  },
                ]}
              >
                <Ionicons
                  name="lock-closed-outline"
                  size={18}
                  color={focusedField === "password" ? primary : colors.textSecondary}
                />
                <TextInput
                  style={styles.inputField}
                  placeholder="At least 6 characters"
                  placeholderTextColor={colors.textSecondary}
                  secureTextEntry={securePassword}
                  autoCapitalize="none"
                  value={password}
                  onChangeText={setPassword}
                  onFocus={() => setFocusedField("password")}
                  onBlur={() => setFocusedField(null)}
                  editable={!isLoading}
                />
                <TouchableOpacity
                  onPress={() => setSecurePassword(!securePassword)}
                  style={styles.iconButton}
                >
                  <Ionicons
                    name={securePassword ? "eye-outline" : "eye-off-outline"}
                    size={20}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
              </View>
            </View>

            {/* Optional Referral Code Toggle */}
            {!showReferral ? (
              <TouchableOpacity
                style={styles.referralToggle}
                onPress={() => setShowReferral(true)}
              >
                <Ionicons name="gift-outline" size={16} color={primary} />
                <Text style={styles.referralToggleText}>Have a referral code? (Optional)</Text>
              </TouchableOpacity>
            ) : (
              <View style={styles.fieldGroup}>
                <Text style={styles.fieldLabel}>Referral Code (Optional)</Text>
                <View
                  style={[
                    styles.inputContainer,
                    {
                      borderColor: getBorderColor("referBy"),
                      backgroundColor: getInputBg("referBy"),
                    },
                  ]}
                >
                  <Ionicons
                    name="gift-outline"
                    size={18}
                    color={focusedField === "referBy" ? primary : colors.textSecondary}
                  />
                  <TextInput
                    style={styles.inputField}
                    placeholder="Enter referral code"
                    placeholderTextColor={colors.textSecondary}
                    autoCapitalize="characters"
                    value={referBy}
                    onChangeText={setReferBy}
                    onFocus={() => setFocusedField("referBy")}
                    onBlur={() => setFocusedField(null)}
                    editable={!isLoading}
                  />
                  {referBy.length > 0 && (
                    <TouchableOpacity
                      onPress={() => setReferBy("")}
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
            )}

            {/* Submit Button */}
            <TouchableOpacity
              style={styles.submitButton}
              onPress={handleRegister}
              disabled={isLoading}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={[primary, secondary || primary]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.submitGradient}
              >
                {isLoading ? (
                  <ActivityIndicator color="#FFFFFF" size="small" />
                ) : (
                  <>
                    <Text style={styles.submitText}>Create Account</Text>
                    <Ionicons name="arrow-forward" size={18} color="#FFFFFF" />
                  </>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </View>

          {/* Footer Link */}
          <View style={styles.footerRow}>
            <Text style={styles.footerPrompt}>Already have an account? </Text>
            <TouchableOpacity
              onPress={() => router.replace("/(auth)/login")}
              disabled={isLoading}
            >
              <Text style={styles.footerAction}>Sign in</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
