import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import apiClient from "../../../api/client";
import { Config } from "../../../constants/Config";
import { useAlertStore } from "../../../store/useAlertStore";
import { useAuthStore } from "../../../store/useAuthStore";
import { useToastStore } from "../../../store/useToastStore";
import { extractErrorMessage } from "../../../utils/errorExtractor";
import { attemptOfflineLogin, getSecurePassword, isNetworkError, saveSecurePassword, syncAndResolvePostAuthRoute } from "../../../utils/offlineAuth";
import { LoginOtpModal } from "../../LoginOtpModal";

export default function CompactLogin({
  colors,
  primary,
  isDarkMode,
  fonts,
}: any) {
  const router = useRouter();
  const setToken = useAuthStore((state) => state.setToken);
  const setUser = useAuthStore((state) => state.setUser);
  const { setLastEmail, setUserPassword } = useAuthStore();
  const { showAlert } = useAlertStore();

  const [secureText, setSecureText] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpVisible, setOtpVisible] = useState(false);
  const [otpMessage, setOtpMessage] = useState("");

  const handleLogin = async () => {
    if (!email || !password) {
      showAlert({
        title: "Attention",
        message: "Credentials are required",
        type: "warning",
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
      const response = await apiClient.post("/login", { email, password });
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
        const msg = response.data?.message || "";
        if (response.data?.otp_require || response.data?.otp_required === true || response.data?.requires_otp === true) {
          setOtpMessage(msg);
          setOtpVisible(true);
        } else {
          showAlert({
            title: "Auth Failed",
            message: msg || "Check your details",
            type: "error",
          });
        }
      }
    } catch (err: any) {
      if (err.response?.data?.otp_require || err.response?.data?.otp_required === true || err.response?.data?.requires_otp === true) {
        setOtpMessage(err.response?.data?.message || "");
        setOtpVisible(true);
        return;
      }
      if (isNetworkError(err)) {
        const ok = await attemptOfflineLogin(email, password);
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
        message: extractErrorMessage(err),
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const compactLoginStyles = StyleSheet.create({
    compactContainer: { flex: 1 },
    heroSection: {
      height: "35%",
      justifyContent: "center",
      alignItems: "center",
    },
    heroContent: { alignItems: "center" },
    iconCircle: {
      width: 80,
      height: 80,
      borderRadius: 24,
      backgroundColor: "#FFF",
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 12,
      elevation: 10,
      shadowColor: "#000",
      shadowOpacity: 0.1,
      shadowRadius: 10,
    },
    heroLogo: { width: 50, height: 50 },
    heroTitle: {
      color: "#FFF",
      fontSize: 24,
      fontWeight: "900",
      letterSpacing: 1,
      fontFamily: fonts.extraBold,
    },
    heroSubtitle: {
      color: "rgba(255,255,255,0.7)",
      fontSize: 13,
      fontWeight: "600",
      marginTop: 4,
      fontFamily: fonts.medium,
    },

    bottomSheet: {
      flex: 1,
      borderTopLeftRadius: 40,
      borderTopRightRadius: 40,
      padding: 32,
      paddingBottom: 40,
    },
    sheetHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "baseline",
      marginBottom: 32,
    },
    sheetTitle: {
      fontSize: 32,
      fontWeight: "800",
      letterSpacing: -1,
      fontFamily: fonts.extraBold,
    },
    joinLink: { fontSize: 14, fontWeight: "700", fontFamily: fonts.bold },

    compactForm: { gap: 16 },
    inputGroup: {
      height: 68,
      borderRadius: 20,
      borderWidth: 1,
      paddingHorizontal: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 14,
    },
    compactInput: {
      flex: 1,
      fontSize: 16,
      fontWeight: "600",
      fontFamily: fonts.semiBold,
    },

    forgotBtn: { alignSelf: "flex-end", marginTop: -4 },
    forgotText: { fontSize: 13, fontWeight: "600", fontFamily: fonts.bold },

    compactPrimary: {
      height: 72,
      borderRadius: 24,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 12,
      elevation: 4,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 8,
    },
    btnRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    compactPrimaryText: {
      color: "#FFF",
      fontSize: 18,
      fontWeight: "800",
      fontFamily: fonts.extraBold,
    },
  });

  return (
    <View
      style={[
        compactLoginStyles.compactContainer,
        { backgroundColor: primary },
      ]}
    >
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={compactLoginStyles.heroSection}>
        <View style={compactLoginStyles.heroContent}>
          <View style={compactLoginStyles.iconCircle}>
            <Image
              source={require("../../../assets/images/alfadatasub.png")}
              style={compactLoginStyles.heroLogo}
              resizeMode="contain"
            />
          </View>
          <Text style={compactLoginStyles.heroTitle}>{Config.APP_NAME}</Text>
          <Text style={compactLoginStyles.heroSubtitle}>
            Your Secure Gateway
          </Text>
        </View>
      </SafeAreaView>

      <View
        style={[
          compactLoginStyles.bottomSheet,
          { backgroundColor: colors.background },
        ]}
      >
        <View style={compactLoginStyles.sheetHeader}>
          <Text
            style={[
              compactLoginStyles.sheetTitle,
              { color: colors.textPrimary },
            ]}
          >
            Welcome Back
          </Text>
          <TouchableOpacity onPress={() => router.push("/(auth)/register")}>
            <Text
              style={[
                compactLoginStyles.joinLink,
                { color: isDarkMode ? "#FFFFFF" : primary },
              ]}
            >
              Create Account
            </Text>
          </TouchableOpacity>
        </View>

        <View style={compactLoginStyles.compactForm}>
          <View
            style={[
              compactLoginStyles.inputGroup,
              {
                backgroundColor: isDarkMode
                  ? "rgba(255,255,255,0.05)"
                  : "#F1F5F9",
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons name="mail" size={20} color={primary} />
            <TextInput
              style={[
                compactLoginStyles.compactInput,
                { color: colors.textPrimary },
              ]}
              placeholder="Email, Phone number or Username"
              placeholderTextColor={colors.textSecondary}
              value={email}
              onChangeText={setEmail}
              autoCapitalize="none"
              editable={!isLoading}
            />
          </View>

          <View
            style={[
              compactLoginStyles.inputGroup,
              {
                backgroundColor: isDarkMode
                  ? "rgba(255,255,255,0.05)"
                  : "#F1F5F9",
                borderColor: colors.border,
              },
            ]}
          >
            <Ionicons name="lock-closed" size={20} color={primary} />
            <TextInput
              style={[
                compactLoginStyles.compactInput,
                { color: colors.textPrimary },
              ]}
              placeholder="Your password"
              placeholderTextColor={colors.textSecondary}
              secureTextEntry={secureText}
              value={password}
              onChangeText={setPassword}
              editable={!isLoading}
            />
            <TouchableOpacity onPress={() => setSecureText(!secureText)}>
              <Ionicons
                name={secureText ? "eye-outline" : "eye-off-outline"}
                size={20}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={compactLoginStyles.forgotBtn}
            onPress={() => router.push("/(auth)/forgot-password" as any)}
          >
            <Text
              style={[
                compactLoginStyles.forgotText,
                { color: colors.textSecondary },
              ]}
            >
              Forgot password?
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              compactLoginStyles.compactPrimary,
              { backgroundColor: primary, shadowOpacity: isDarkMode ? 0 : 0.1 },
            ]}
            onPress={handleLogin}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <View style={compactLoginStyles.btnRow}>
                <Text style={compactLoginStyles.compactPrimaryText}>
                  Access Portal
                </Text>
                <Ionicons name="arrow-forward" size={20} color="#FFF" />
              </View>
            )}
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
    </View>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});
