import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useState } from "react";
import {
  ActivityIndicator,
  Image,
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
import { Config } from "../../../constants/Config";
import { useAlertStore } from "../../../store/useAlertStore";
import { useAuthStore } from "../../../store/useAuthStore";
import { extractErrorMessage } from "../../../utils/errorExtractor";

export default function CompactRegister({
  colors,
  primary,
  isDarkMode,
  fonts,
}: any) {
  const router = useRouter();
  const setToken = useAuthStore((state) => state.setToken);
  const setUser = useAuthStore((state) => state.setUser);
  const { setLastEmail, setBiometricActive, setUserPassword } = useAuthStore();
  const { showAlert } = useAlertStore();

  const [isLoading, setIsLoading] = useState(false);
  const [secureText, setSecureText] = useState(true);

  const [name, setName] = useState("");
  const [surname, setSurname] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  const handleRegister = async () => {
    if (!name || !surname || !email || !phone || !password) {
      showAlert({
        title: "Attention",
        message: "All fields are required",
        type: "warning",
      });
      return;
    }
    setIsLoading(true);
    const accesspin = '23456';
    try {
      const r = await apiClient.post("/register", {
        name,
        surname,
        phone,
        email,
        password,
        password_confirmation: password,
        accesspin,
        refer_by: "",
      });
      if (r.data?.token) {
        const userEmail = (r.data.user?.email || email).trim();
        setToken(r.data.token);
        setUser(r.data.user);
        setLastEmail(userEmail);
        setUserPassword(password);
        setBiometricActive(false);
        const s = userEmail.replace(/[^a-zA-Z0-9.\-_]/g, "_");
        await SecureStore.setItemAsync(`password_${s}`, password);
        router.replace("/(auth)/setup-flow");
      } else {
        showAlert({
          title: "Registration Failed",
          message: r.data?.message || "Check your data",
          type: "error",
        });
      }
    } catch (e) {
      showAlert({
        title: "Registration Failed",
        message: extractErrorMessage(e, "Service unreachable"),
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const compactRegStyles = StyleSheet.create({
    compactContainer: { flex: 1 },
    heroSection: {
      height: "25%",
      justifyContent: "center",
      alignItems: "center",
    },
    heroContent: { alignItems: "center" },
    iconCircle: {
      width: 100,
      height: 100,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 8,
    },
    heroLogo: { width: 80, height: 80 },
    heroTitle: {
      color: "#FFF",
      fontSize: 20,
      fontWeight: "900",
      letterSpacing: 1,
      fontFamily: fonts.extraBold,
    },

    bottomSheet: {
      height: "75%",
      borderTopLeftRadius: 40,
      borderTopRightRadius: 40,
      padding: 32,
      paddingBottom: 0,
    },
    sheetHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      marginBottom: 24,
    },
    sheetTitle: {
      fontSize: 28,
      fontWeight: "800",
      letterSpacing: -1,
      fontFamily: fonts.extraBold,
    },
    sheetSubtitle: {
      fontSize: 13,
      fontWeight: "500",
      opacity: 0.6,
      marginTop: 2,
      fontFamily: fonts.medium,
    },
    loginLink: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingTop: 4,
    },
    loginText: { fontSize: 15, fontWeight: "700", fontFamily: fonts.bold },

    scrollForm: { paddingBottom: 60 },
    compactForm: { gap: 14 },
    formRow: { flexDirection: "row", gap: 12 },
    inputGroup: {
      height: 64,
      borderRadius: 20,
      borderWidth: 1,
      paddingHorizontal: 16,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    compactInput: {
      flex: 1,
      fontSize: 15,
      fontWeight: "600",
      fontFamily: fonts.semiBold,
    },

    compactPrimaryBtn: {
      height: 72,
      borderRadius: 24,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 12,
      elevation: 4,
    },
    btnRow: { flexDirection: "row", alignItems: "center", gap: 8 },
    compactPrimaryText: {
      color: "#FFF",
      fontSize: 18,
      fontWeight: "800",
      fontFamily: fonts.extraBold,
    },
  });

  const inputGroupStyle = [
    compactRegStyles.inputGroup,
    {
      backgroundColor: isDarkMode ? "rgba(255,255,255,0.05)" : "#F1F5F9",
      borderColor: colors.border,
    },
  ];

  return (
    <View
      style={[compactRegStyles.compactContainer, { backgroundColor: primary }]}
    >
      <StatusBar barStyle="light-content" />
      <SafeAreaView style={compactRegStyles.heroSection}>
        <View style={compactRegStyles.heroContent}>
          <View>
            <Image
              source={require("../../../assets/images/alfadatasub.png")}
              style={compactRegStyles.heroLogo}
              resizeMode="contain"
            />
          </View>
          <Text style={compactRegStyles.heroTitle}>Join {Config.APP_NAME}</Text>
        </View>
      </SafeAreaView>

      <View
        style={[
          compactRegStyles.bottomSheet,
          { backgroundColor: colors.background },
        ]}
      >
        <View style={compactRegStyles.sheetHeader}>
          <View>
            <Text
              style={[
                compactRegStyles.sheetTitle,
                { color: colors.textPrimary },
              ]}
            >
              Create Account
            </Text>
            <Text
              style={[
                compactRegStyles.sheetSubtitle,
                { color: colors.textSecondary },
              ]}
            >
              Start your journey with us
            </Text>
          </View>
          <TouchableOpacity
            onPress={() => router.replace("/(auth)/login")}
            style={compactRegStyles.loginLink}
          >
            <Text
              style={[
                compactRegStyles.loginText,
                { color: isDarkMode ? "#FFFFFF" : primary },
              ]}
            >
              Sign In
            </Text>
            <Ionicons name="log-in" size={18} color={primary} />
          </TouchableOpacity>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={compactRegStyles.scrollForm}
        >
          <View style={compactRegStyles.compactForm}>
            <View style={compactRegStyles.formRow}>
              <View style={[...inputGroupStyle, { flex: 1 }]}>
                <TextInput
                  style={[
                    compactRegStyles.compactInput,
                    { color: colors.textPrimary },
                  ]}
                  placeholder="Your first name"
                  placeholderTextColor={colors.textSecondary}
                  value={name}
                  onChangeText={setName}
                />
              </View>
              <View style={[...inputGroupStyle, { flex: 1 }]}>
                <TextInput
                  style={[
                    compactRegStyles.compactInput,
                    { color: colors.textPrimary },
                  ]}
                  placeholder="Your surname"
                  placeholderTextColor={colors.textSecondary}
                  value={surname}
                  onChangeText={setSurname}
                />
              </View>
            </View>

            <View style={inputGroupStyle}>
              <Ionicons name="mail" size={20} color={primary} />
              <TextInput
                style={[
                  compactRegStyles.compactInput,
                  { color: colors.textPrimary },
                ]}
                placeholder="Your email address"
                placeholderTextColor={colors.textSecondary}
                keyboardType="email-address"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
              />
            </View>

            <View style={inputGroupStyle}>
              <Ionicons name="call" size={20} color={primary} />
              <TextInput
                style={[
                  compactRegStyles.compactInput,
                  { color: colors.textPrimary },
                ]}
                placeholder="Your phone number"
                placeholderTextColor={colors.textSecondary}
                keyboardType="phone-pad"
                value={phone}
                onChangeText={setPhone}
              />
            </View>

            <View style={inputGroupStyle}>
              <Ionicons name="lock-closed" size={20} color={primary} />
              <TextInput
                style={[
                  compactRegStyles.compactInput,
                  { color: colors.textPrimary },
                ]}
                placeholder="Your password"
                placeholderTextColor={colors.textSecondary}
                value={password}
                onChangeText={setPassword}
                secureTextEntry={secureText}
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
              style={[
                compactRegStyles.compactPrimaryBtn,
                {
                  backgroundColor: primary,
                  shadowOpacity: isDarkMode ? 0 : 0.1,
                },
              ]}
              onPress={handleRegister}
              disabled={isLoading}
            >
              {isLoading ? (
                <ActivityIndicator color="#FFF" />
              ) : (
                <View style={compactRegStyles.btnRow}>
                  <Text style={compactRegStyles.compactPrimaryText}>
                    Complete Registration
                  </Text>
                  <Ionicons name="arrow-forward" size={20} color="#FFF" />
                </View>
              )}
            </TouchableOpacity>
          </View>
        </ScrollView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});
