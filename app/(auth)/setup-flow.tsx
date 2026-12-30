import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import * as LocalAuthentication from "expo-local-authentication";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Dimensions,
    StyleSheet,
    Text,
    TouchableOpacity,
    View
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import apiClient from "../../api/client";
import { useAlertStore } from "../../store/useAlertStore";
import { useAuthStore } from "../../store/useAuthStore";
import { useThemeStore } from "../../store/useThemeStore";

const { width } = Dimensions.get("window");

export default function SetupFlowScreen() {
  const router = useRouter();
  const { primary, secondary, getColors, isDarkMode } = useThemeStore();
  const colors = getColors();
  const { showAlert } = useAlertStore();
  const { user, userPassword, setBiometricActive } = useAuthStore();

  const [step, setStep] = useState(1); // 1: Set PIN, 2: Confirm PIN, 3: Enable Biometrics
  const [pin, setPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isBiometricSupported, setIsBiometricSupported] = useState(false);

  useEffect(() => {
    (async () => {
      const compatible = await LocalAuthentication.hasHardwareAsync();
      const enrolled = await LocalAuthentication.isEnrolledAsync();
      setIsBiometricSupported(compatible && enrolled);

      // Check if PIN setup was already completed on this device
      if (user?.email) {
        const sanitizedEmail = user.email.replace(/[^a-zA-Z0-9.\-_]/g, "_");
        const existingPin = await SecureStore.getItemAsync(
          `biometric_pin_${sanitizedEmail}`,
        );
        const pinSetupDone = await SecureStore.getItemAsync(
          `pin_setup_${sanitizedEmail}`,
        );
        if (existingPin) {
          setBiometricActive(true);
          router.replace("/(tabs)");
        } else if (pinSetupDone) {
          router.replace("/(tabs)");
        }
      }
    })();
  }, []);

  const handlePinPress = (num: string) => {
    if (step === 1) {
      if (pin.length < 5) setPin(pin + num);
    } else if (step === 2) {
      if (confirmPin.length < 5) setConfirmPin(confirmPin + num);
    }
  };

  const handleBackspace = () => {
    if (step === 1) setPin(pin.slice(0, -1));
    else if (step === 2) setConfirmPin(confirmPin.slice(0, -1));
  };

  useEffect(() => {
    if (pin.length === 5 && step === 1) {
      setTimeout(() => setStep(2), 300);
    }
  }, [pin]);

  useEffect(() => {
    if (confirmPin.length === 5 && step === 2) {
      if (pin === confirmPin) {
        handleSavePin();
      } else {
        showAlert({
          title: "Mismatch",
          message: "PINs do not match. Please try again.",
          type: "error",
          buttons: [
            {
              text: "Retry",
              onPress: () => {
                setPin("");
                setConfirmPin("");
                setStep(1);
              },
            },
          ],
        });
      }
    }
  }, [confirmPin]);

  const handleSavePin = async () => {
    if (!userPassword) {
      // If password is missing, we might need to ask them to login again or check SecureStore
      const sanitizedEmail = user?.email?.replace(/[^a-zA-Z0-9.\-_]/g, "_");
      const savedPass = sanitizedEmail
        ? await SecureStore.getItemAsync(`password_${sanitizedEmail}`)
        : null;
      if (!savedPass) {
        showAlert({
          title: "Session Expired",
          message: "Please login again to set your transaction PIN.",
          type: "warning",
          buttons: [
            {
              text: "Go to Login",
              onPress: () => router.replace("/(auth)/login"),
            },
          ],
        });
        return;
      }
      // Continue with savedPass
      performPinChange(savedPass);
    } else {
      performPinChange(userPassword);
    }
  };

  const performPinChange = async (pass: string) => {
    setIsLoading(true);
    try {
      // 1. Update PIN on server
      await apiClient.post("/change-pin", {
        password: pass,
        newPin: pin,
      });

      // 2. Mark PIN setup complete locally (save biometric PIN only if user enables biometrics in step 3)
      if (user?.email) {
        const sanitizedEmail = user.email.replace(/[^a-zA-Z0-9.\-_]/g, "_");
        await SecureStore.setItemAsync(`pin_setup_${sanitizedEmail}`, "true");
      }

      // 3. Move to biometric step or finish
      if (isBiometricSupported) {
        setStep(3);
      } else {
        setBiometricActive(false);
        finishSetup();
      }
    } catch (err: any) {
      showAlert({
        title: "Error",
        message:
          err.response?.data?.message ||
          "Failed to set PIN. Please check your password.",
        type: "error",
        buttons: [
          {
            text: "Back to Login",
            onPress: () => router.replace("/(auth)/login"),
          },
        ],
      });
    } finally {
      setIsLoading(false);
    }
  };

  const handleEnableBiometrics = async () => {
    try {
      const result = await LocalAuthentication.authenticateAsync({
        promptMessage: "Enable Biometric Authentication",
        fallbackLabel: "Use PIN",
      });

      if (result.success) {
        if (user?.email && pin.length === 5) {
          const sanitizedEmail = user.email.replace(/[^a-zA-Z0-9.\-_]/g, "_");
          await SecureStore.setItemAsync(`biometric_pin_${sanitizedEmail}`, pin);
        }
        setBiometricActive(true);
        finishSetup();
      }
    } catch (e) {
      console.error("Biometric error", e);
    }
  };

  const finishSetup = () => {
    showAlert({
      title: "Setup Complete",
      message: "Your security preferences have been saved.",
      type: "success",
      buttons: [
        { text: "Get Started", onPress: () => router.replace("/(tabs)") },
      ],
    });
  };

  return (
    <SafeAreaView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <LinearGradient
        colors={[primary + "10", "transparent"]}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.header}>
        <View style={styles.progressContainer}>
          {(isBiometricSupported ? [1, 2, 3] : [1, 2]).map((i) => (
            <View
              key={i}
              style={[
                styles.progressBar,
                { backgroundColor: i <= step ? primary : colors.border },
              ]}
            />
          ))}
        </View>
        <Text style={[styles.title, { color: colors.textPrimary }]}>
          {step === 1 && "Set Transaction PIN"}
          {step === 2 && "Confirm Transaction PIN"}
          {step === 3 && "Enable Fingerprint"}
        </Text>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          {step === 1 && "Create a 5-digit PIN for secure transactions."}
          {step === 2 && "Enter the same 5-digit PIN to confirm."}
          {step === 3 && "Use your fingerprint for faster access and payments."}
        </Text>
      </View>

      <View style={styles.content}>
        {step < 3 ? (
          <>
            <View style={styles.dotsContainer}>
              {Array(5)
                .fill(0)
                .map((_, i) => (
                  <View
                    key={i}
                    style={[
                      styles.pinDot,
                      { borderColor: colors.border },
                      (step === 1 ? pin.length : confirmPin.length) > i && {
                        backgroundColor: primary,
                        borderColor: primary,
                      },
                    ]}
                  />
                ))}
            </View>

            <View style={styles.keypad}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, "", 0, "del"].map((item, i) => (
                <TouchableOpacity
                  key={i}
                  style={styles.key}
                  onPress={() =>
                    item === "del"
                      ? handleBackspace()
                      : item !== "" && handlePinPress(item.toString())
                  }
                  disabled={item === ""}
                >
                  {item === "del" ? (
                    <Ionicons
                      name="backspace-outline"
                      size={32}
                      color={colors.textPrimary}
                    />
                  ) : (
                    <Text
                      style={[styles.keyText, { color: colors.textPrimary }]}
                    >
                      {item}
                    </Text>
                  )}
                </TouchableOpacity>
              ))}
            </View>
          </>
        ) : (
          <View style={styles.biometricContainer}>
            <View
              style={[
                styles.biometricIconCircle,
                { backgroundColor: primary + "15" },
              ]}
            >
              <Ionicons name="finger-print" size={80} color={primary} />
            </View>
            <TouchableOpacity
              style={[styles.enableBtn, { backgroundColor: primary }]}
              onPress={handleEnableBiometrics}
            >
              <Text style={styles.enableBtnText}>Enable Fingerprint</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.skipBtn}
              onPress={() => {
                setBiometricActive(false);
                finishSetup();
              }}
            >
              <Text
                style={[styles.skipBtnText, { color: colors.textSecondary }]}
              >
                Maybe Later
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>

      {isLoading && (
        <View style={styles.overlay}>
          <ActivityIndicator size="large" color={primary} />
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: { padding: 32, alignItems: "center" },
  progressContainer: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 40,
    width: "60%",
  },
  progressBar: { flex: 1, height: 4, borderRadius: 2 },
  title: {
    fontSize: 28,
    fontWeight: "900",
    marginBottom: 12,
    textAlign: "center",
  },
  subtitle: { fontSize: 16, textAlign: "center", opacity: 0.8, lineHeight: 24 },
  content: { flex: 1, alignItems: "center" },
  dotsContainer: {
    flexDirection: "row",
    gap: 20,
    marginBottom: 60,
    marginTop: 20,
  },
  pinDot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2 },
  keypad: {
    width: "85%",
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
  },
  key: {
    width: "33%",
    height: 80,
    justifyContent: "center",
    alignItems: "center",
  },
  keyText: { fontSize: 32, fontWeight: "600" },
  biometricContainer: {
    alignItems: "center",
    paddingVertical: 40,
    width: "100%",
  },
  biometricIconCircle: {
    width: 160,
    height: 160,
    borderRadius: 80,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 60,
  },
  enableBtn: {
    width: "80%",
    height: 64,
    borderRadius: 20,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 20,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.1,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  enableBtnText: { color: "#FFF", fontSize: 18, fontWeight: "800" },
  skipBtn: { padding: 16 },
  skipBtnText: { fontSize: 16, fontWeight: "600" },
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(255,255,255,0.7)",
    justifyContent: "center",
    alignItems: "center",
  },
});
