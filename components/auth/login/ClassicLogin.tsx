import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
  ScrollView,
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

export default function ClassicLogin({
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
        message: "Please provide your email and password.",
        type: "info",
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
      const resp = await apiClient.post("/login", { email, password });
      if (resp.data?.token) {
        const userEmail = (resp.data.user?.email || email).trim();
        setToken(resp.data.token);
        setUser(resp.data.user);
        setLastEmail(userEmail);
        setUserPassword(password);

        // Save password for future biometric & offline login
        await saveSecurePassword(userEmail, password);

        const nextRoute = await syncAndResolvePostAuthRoute(userEmail);
        router.replace(nextRoute);
      } else {
        const msg = resp.data?.message || "";
        if (resp.data?.otp_require || resp.data?.otp_required === true || resp.data?.requires_otp === true) {
          setOtpMessage(msg);
          setOtpVisible(true);
        } else {
          showAlert({
            title: "Login Failed",
            message: msg || "Invalid credentials. Please try again.",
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

  const classicLoginStyles = StyleSheet.create({
    modernSafe: { flex: 1 },
    modernScroll: { padding: 24, flexGrow: 1, justifyContent: "center" },
    modernHeader: { alignItems: "center", marginBottom: 40 },
    logoCircle: {
      width: 80,
      height: 80,
      borderRadius: 32,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 20,
      backgroundColor: "#FFF",
      elevation: 8,
      shadowColor: "#000",
      shadowOpacity: 0.1,
      shadowRadius: 10,
    },
    brandLogo: { width: 50, height: 50 },
    modernTitle: {
      fontSize: 32,
      fontWeight: "800",
      letterSpacing: -1,
      fontFamily: fonts.extraBold,
    },
    modernSubtitle: {
      fontSize: 16,
      fontWeight: "500",
      marginTop: 4,
      opacity: 0.7,
      fontFamily: fonts.medium,
    },

    modernCard: {
      width: "100%",
      padding: 32,
      borderRadius: 40,
      gap: 24,
      elevation: 8,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 12 },
      shadowRadius: 24,
    },
    fieldSection: { gap: 10 },
    modernLabel: {
      fontSize: 14,
      fontWeight: "700",
      marginLeft: 4,
      fontFamily: fonts.bold,
    },
    inputBox: {
      height: 64,
      borderWidth: 1,
      borderRadius: 20,
      paddingHorizontal: 20,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    modernInput: {
      flex: 1,
      fontSize: 16,
      fontWeight: "600",
      fontFamily: fonts.semiBold,
    },

    forgotBtn: { alignSelf: "flex-end", marginTop: -8 },
    forgotText: { fontSize: 14, fontWeight: "700", fontFamily: fonts.bold },

    modernActionBtn: {
      height: 68,
      borderRadius: 24,
      justifyContent: "center",
      alignItems: "center",
    },
    btnContent: { flexDirection: "row", alignItems: "center", gap: 10 },
    btnText: {
      color: "#FFF",
      fontSize: 18,
      fontWeight: "800",
      fontFamily: fonts.extraBold,
    },

    modernFooter: {
      marginTop: 40,
      flexDirection: "row",
      justifyContent: "center",
      gap: 8,
    },
    footerText: { fontSize: 15, fontWeight: "600", fontFamily: fonts.medium },
    footerLink: { fontSize: 15, fontWeight: "800", fontFamily: fonts.bold },
  });

  return (
    <SafeAreaView
      style={[
        classicLoginStyles.modernSafe,
        { backgroundColor: colors.background },
      ]}
    >
      <ScrollView
        contentContainerStyle={classicLoginStyles.modernScroll}
        showsVerticalScrollIndicator={false}
      >
        <View style={classicLoginStyles.modernHeader}>
          <View style={classicLoginStyles.logoCircle}>
            <Image
              source={require("../../../assets/images/alfadatasub.png")}
              style={classicLoginStyles.brandLogo}
              resizeMode="contain"
            />
          </View>
          <Text
            style={[
              classicLoginStyles.modernTitle,
              { color: colors.textPrimary },
            ]}
          >
            Welcome Back
          </Text>
          <Text
            style={[
              classicLoginStyles.modernSubtitle,
              { color: colors.textSecondary },
            ]}
          >
            Log in to access your secure portal
          </Text>
        </View>

        <View
          style={[
            classicLoginStyles.modernCard,
            { backgroundColor: colors.background },
          ]}
        >
          <View style={classicLoginStyles.fieldSection}>
            <Text
              style={[
                classicLoginStyles.modernLabel,
                { color: colors.textSecondary },
              ]}
            >
              Email, Phone number or Username
            </Text>
            <View
              style={[
                classicLoginStyles.inputBox,
                { borderColor: colors.border, backgroundColor: colors.inputBg },
              ]}
            >
              <Ionicons
                name="mail-outline"
                size={20}
                color={colors.textSecondary}
              />
              <TextInput
                style={[
                  classicLoginStyles.modernInput,
                  { color: colors.textPrimary },
                ]}
                placeholder="Email, Phone number or Username"
                placeholderTextColor={colors.textSecondary}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
              />
            </View>
          </View>

          <View style={classicLoginStyles.fieldSection}>
            <Text
              style={[
                classicLoginStyles.modernLabel,
                { color: colors.textSecondary },
              ]}
            >
              Password
            </Text>
            <View
              style={[
                classicLoginStyles.inputBox,
                { borderColor: colors.border, backgroundColor: colors.inputBg },
              ]}
            >
              <Ionicons
                name="lock-closed-outline"
                size={20}
                color={colors.textSecondary}
              />
              <TextInput
                style={[
                  classicLoginStyles.modernInput,
                  { color: colors.textPrimary },
                ]}
                placeholder="Enter your password"
                placeholderTextColor={colors.textSecondary}
                secureTextEntry={secureText}
                value={password}
                onChangeText={setPassword}
              />
              <TouchableOpacity onPress={() => setSecureText(!secureText)}>
                <Ionicons
                  name={secureText ? "eye-outline" : "eye-off-outline"}
                  size={20}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            </View>
          </View>

          <TouchableOpacity
            style={classicLoginStyles.forgotBtn}
            onPress={() => router.push("/(auth)/forgot-password" as any)}
          >
            <Text
              style={[
                classicLoginStyles.forgotText,
                { color: isDarkMode ? "#FFFFFF" : primary },
              ]}
            >
              Forgot password?
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[
              classicLoginStyles.modernActionBtn,
              { backgroundColor: primary },
            ]}
            onPress={handleLogin}
            disabled={isLoading}
          >
            {isLoading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <View style={classicLoginStyles.btnContent}>
                <Text style={classicLoginStyles.btnText}>Log In</Text>
                <Ionicons name="arrow-forward" size={20} color="#FFF" />
              </View>
            )}
          </TouchableOpacity>
        </View>

        <View style={classicLoginStyles.modernFooter}>
          <Text
            style={[
              classicLoginStyles.footerText,
              { color: colors.textSecondary },
            ]}
          >
            New to {Config.APP_NAME}?
          </Text>
          <TouchableOpacity onPress={() => router.push("/(auth)/register")}>
            <Text
              style={[
                classicLoginStyles.footerLink,
                { color: isDarkMode ? "#FFFFFF" : primary },
              ]}
            >
              Create an Account
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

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
