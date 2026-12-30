import { Ionicons } from "@expo/vector-icons";
import * as LocalAuthentication from "expo-local-authentication";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import apiClient from "../../api/client";
import { useAlertStore } from "../../store/useAlertStore";
import { useAuthStore } from "../../store/useAuthStore";
import { useThemeStore } from "../../store/useThemeStore";
import { extractErrorMessage } from "../../utils/errorExtractor";
import { getStoredBiometricPin } from "../../utils/offlineAuth";

export default function PinEntryScreen() {
  const router = useRouter();
  const {
    lastEmail,
    setToken,
    setUser,
    setBiometricActive,
    clearLastEmail,
    isBiometricActive,
  } = useAuthStore();
  const { showAlert } = useAlertStore();
  const { primary, getColors, isDarkMode, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: "Outfit_300Light",
    regular: "Outfit_400Regular",
    medium: "Outfit_500Medium",
    semiBold: "Outfit_600SemiBold",
    bold: "Outfit_700Bold",
    extraBold: "Outfit_800ExtraBold",
  };
  const colors = getColors();

  const [pin, setPin] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [hasBiometricHardware, setHasBiometricHardware] = useState(false);

  useEffect(() => {
    const checkHardware = async () => {
      try {
        const compatible = await LocalAuthentication.hasHardwareAsync();
        const enrolled = await LocalAuthentication.isEnrolledAsync();
        setHasBiometricHardware(compatible && enrolled);
      } catch (e) {
        setHasBiometricHardware(false);
      }
    };
    checkHardware();
  }, []);

  useEffect(() => {
    if (isBiometricActive && lastEmail) {
      setTimeout(() => {
        handleBiometricAuth();
      }, 500);
    }
  }, [isBiometricActive, lastEmail]);

  const handleBiometricAuth = async () => {
    if (!lastEmail) return;

    try {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      if (!compatible) return;
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      if (!enrolled) return;

      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Unlock with Biometrics",
        fallbackLabel: "Use PIN",
      });

      if (result.success) {
        const savedPin = await getStoredBiometricPin(lastEmail);
        if (savedPin) {
          handlePinLogin(savedPin);
        }
      }
    } catch (e) {
      console.log("Biometric error", e);
    }
  };

  const handlePinLogin = async (currentPin: string) => {
    if (!lastEmail || currentPin.length < 5) return;

    setIsLoading(true);
    try {
      const response = await apiClient.post("/login-with-pin", {
        email: lastEmail,
        accesspin: currentPin,
      });

      if (response.data?.token) {
        setToken(response.data.token);
        setUser(response.data.user);
        router.replace("/(tabs)");
      } else {
        setPin("");
        showAlert({
          title: "Error",
          message: "Invalid PIN. Please try again.",
          type: "error",
        });
      }
    } catch (err: any) {
      setPin("");
      showAlert({
        title: "Error",
        message: extractErrorMessage(
          err,
          "Network Error. Could not verify PIN.",
        ),
        type: "error",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleKeyPress = (val: string) => {
    if (isLoading) return;
    if (pin.length < 5) {
      const newPin = pin + val;
      setPin(newPin);
      if (newPin.length === 5) {
        setTimeout(() => handlePinLogin(newPin), 300);
      }
    }
  };

  const handleBackspace = () => {
    if (isLoading) return;
    setPin(pin.slice(0, -1));
  };

  const handleSignOut = () => {
    setToken(null);
    setUser(null);
    clearLastEmail();
    router.replace("/(auth)/login");
  };

  const renderDot = (index: number) => {
    const isActive = pin.length > index;
    return (
      <View
        key={index}
        style={[
          styles.dot,
          { borderColor: colors.border },
          isActive && {
            backgroundColor: colors.textPrimary,
            borderColor: colors.textPrimary,
          },
        ]}
      />
    );
  };

  const styles = StyleSheet.create({
    container: { flex: 1 },
    content: {
      flex: 1,
      alignItems: "center",
      justifyContent: "space-between",
      paddingVertical: 40,
    },
    topSection: { alignItems: "center", marginTop: 20 },
    title: {
      fontSize: 20,
      fontWeight: "800",
      marginBottom: 20,
      letterSpacing: 0.5,
      fontFamily: fonts.extraBold,
    },
    dotsContainer: { flexDirection: "row", gap: 18 },
    dot: {
      width: 12,
      height: 12,
      borderRadius: 6,
      borderWidth: 1.5,
      backgroundColor: "transparent",
    },
    keypad: {
      width: "80%",
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "center",
      marginBottom: 20,
    },
    key: {
      width: "33.33%",
      height: 90,
      justifyContent: "center",
      alignItems: "center",
    },
    keyText: { fontSize: 34, fontWeight: "600", fontFamily: fonts.bold },
    signOutBtn: { paddingVertical: 20 },
    signOutText: { fontSize: 16, fontWeight: "700", fontFamily: fonts.bold },
    overlay: {
      ...StyleSheet.absoluteFill,
      justifyContent: "center",
      alignItems: "center",
    },
  });

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <StatusBar style={isDarkMode ? "light" : "dark"} />

      <View style={styles.content}>
        <View style={styles.topSection}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Enter PIN
          </Text>
          <View style={styles.dotsContainer}>
            {[0, 1, 2, 3, 4].map((i) => renderDot(i))}
          </View>
        </View>

        <View style={styles.keypad}>
          {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((num) => (
            <TouchableOpacity
              key={num}
              style={styles.key}
              onPress={() => handleKeyPress(num.toString())}
              activeOpacity={0.5}
            >
              <Text style={[styles.keyText, { color: colors.textPrimary }]}>
                {num}
              </Text>
            </TouchableOpacity>
          ))}

          {isLoading ? (
            <View style={styles.key}>
              <ActivityIndicator color={colors.textPrimary} />
            </View>
          ) : (
            isBiometricActive &&
            hasBiometricHardware && (
              <TouchableOpacity
                style={styles.key}
                onPress={handleBiometricAuth}
              >
                <Ionicons
                  name="finger-print"
                  size={40}
                  color={colors.textPrimary}
                />
              </TouchableOpacity>
            )
          )}

          <TouchableOpacity
            style={styles.key}
            onPress={() => handleKeyPress("0")}
            activeOpacity={0.5}
          >
            <Text style={[styles.keyText, { color: colors.textPrimary }]}>
              0
            </Text>
          </TouchableOpacity>

          <TouchableOpacity style={styles.key} onPress={handleBackspace}>
            <Ionicons
              name="backspace-outline"
              size={32}
              color={colors.textPrimary}
            />
          </TouchableOpacity>
        </View>

        <TouchableOpacity style={styles.signOutBtn} onPress={handleSignOut}>
          <Text style={[styles.signOutText, { color: colors.textSecondary }]}>
            Sign out
          </Text>
        </TouchableOpacity>
      </View>

      {isLoading && (
        <View
          style={[
            styles.overlay,
            {
              backgroundColor: isDarkMode
                ? "rgba(0,0,0,0.5)"
                : "rgba(255,255,255,0.4)",
            },
          ]}
        >
          <ActivityIndicator color={primary} size="large" />
        </View>
      )}
    </SafeAreaView>
  );
}
