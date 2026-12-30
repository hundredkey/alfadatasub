import { Ionicons } from "@expo/vector-icons";
import { runWithoutAppLock } from '../../utils/appLockGuard';
import * as LocalAuthentication from "expo-local-authentication";
import { useRouter } from "expo-router";
import * as SecureStore from "expo-secure-store";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import AvatarSelector from "../../components/AvatarSelector";
import { Config } from "../../constants/Config";
import { useAlertStore } from "../../store/useAlertStore";
import { useAuthStore } from "../../store/useAuthStore";
import { useThemeStore } from "../../store/useThemeStore";
import { sanitizeBiometricEmailKey, sanitizeEmailKey } from "../../utils/offlineAuth";

export default function SettingsScreen() {
  const router = useRouter();
  const { user, logout, isBiometricActive, setBiometricActive , appLockMode, setAppLockMode } =
    useAuthStore();
  const { showAlert } = useAlertStore();
  const {
    isDarkMode,
    toggleDarkMode,
    getColors,
    themeMode,
    setThemeMode,
    primary,
    fonts: storeFonts,
  } = useThemeStore();
  const fonts = storeFonts || {
    light: "Outfit_300Light",
    regular: "Outfit_400Regular",
    medium: "Outfit_500Medium",
    semiBold: "Outfit_600SemiBold",
    bold: "Outfit_700Bold",
    extraBold: "Outfit_800ExtraBold",
  };
  const colors = getColors();

  const [hardwareSupported, setHardwareSupported] = useState(false);
  const [biometricPinModalVisible, setBiometricPinModalVisible] = useState(false);
  const [appLockModalVisible, setAppLockModalVisible] = useState(false);
  const [biometricPin, setBiometricPin] = useState("");
  const [isEnablingBiometric, setIsEnablingBiometric] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const compatible = await LocalAuthentication.hasHardwareAsync();
        setHardwareSupported(compatible);
      } catch {
        setHardwareSupported(false);
      }
    })();
  }, []);

  const toggleBiometrics = async () => {
    if (isBiometricActive) {
      if (user?.email) {
        const sanitizedEmail = sanitizeBiometricEmailKey(user.email);
        const lowerEmail = sanitizeEmailKey(user.email);
        await SecureStore.deleteItemAsync(`password_${sanitizedEmail}`);
        await SecureStore.deleteItemAsync(`biometric_pin_${sanitizedEmail}`);
        if (lowerEmail !== sanitizedEmail) {
          await SecureStore.deleteItemAsync(`password_${lowerEmail}`);
          await SecureStore.deleteItemAsync(`biometric_pin_${lowerEmail}`);
        }
      }
      setBiometricActive(false);
      showAlert({
        title: "Success",
        message: "Biometrics disabled.",
        type: "success",
      });
    } else {
      try {
        const compatible = await LocalAuthentication.hasHardwareAsync();
        const enrolled = await LocalAuthentication.isEnrolledAsync();
        if (!compatible || !enrolled) {
          showAlert({
            title: "Unsupported",
            message: "Biometrics not supported or enrolled on this device.",
            type: "warning",
          });
          return;
        }
      } catch {
        showAlert({
          title: "Unsupported",
          message: "Biometrics not supported or enrolled on this device.",
          type: "warning",
        });
        return;
      }

      setBiometricPin("");
      setBiometricPinModalVisible(true);
    }
  };

  const closeBiometricPinModal = () => {
    if (isEnablingBiometric) return;
    setBiometricPinModalVisible(false);
    setBiometricPin("");
  };

  const handleConfirmEnableBiometrics = async () => {
    if (biometricPin.length < 5) {
      showAlert({
        title: "PIN Required",
        message: "Please enter your 5-digit transaction PIN.",
        type: "warning",
      });
      return;
    }

    setIsEnablingBiometric(true);
    try {
      const result = await runWithoutAppLock(() => LocalAuthentication.authenticateAsync({
        promptMessage: "Verify identity to enable biometrics",
        cancelLabel: "Cancel",
        disableDeviceFallback: false,
      }));

      if (result.success) {
        if (user?.email) {
          const sanitizedEmail = sanitizeBiometricEmailKey(user.email);
          await SecureStore.setItemAsync(
            `biometric_pin_${sanitizedEmail}`,
            biometricPin,
          );
        }
        setBiometricActive(true);
        setBiometricPinModalVisible(false);
        setBiometricPin("");
        showAlert({
          title: "Success",
          message: "Biometrics enabled for quick login and transactions.",
          type: "success",
        });
      } else if (result.error !== "user_cancel" && result.error !== "system_cancel") {
        showAlert({
          title: "Verification Failed",
          message: "Biometric authentication failed. Please try again.",
          type: "error",
        });
      }
    } catch {
      showAlert({
        title: "Error",
        message: "Biometric authentication failed.",
        type: "error",
      });
    } finally {
      setIsEnablingBiometric(false);
    }
  };


  const handleLogout = () => {
    showAlert({
      title: "Sign Out",
      message: "Are you sure you want to sign out of your account?",
      type: "info",
      buttons: [
        { text: "Cancel", style: "cancel" },
        {
          text: "Sign Out",
          style: "destructive",
          onPress: () => {
            const authState = useAuthStore.getState();
            const email = authState.lastEmail || user?.email || null;
            if (!authState.lastEmail && email) {
              authState.setLastEmail(email);
            }
            logout();
            router.replace(email ? "/(auth)/pin-entry" : "/(auth)/login");
},
        },
      ],
    });
  };

  const settingsStyles = StyleSheet.create({
    safeArea: { flex: 1 },
    container: { paddingHorizontal: 20, paddingTop: 20 },
    title: {
      fontSize: 28,
      fontWeight: "800",
      marginBottom: 24,
      fontFamily: fonts.extraBold,
    },
    profileSection: {
      alignItems: "center",
      padding: 24,
      borderRadius: 28,
      marginBottom: 30,
      shadowColor: "#000",
      shadowOpacity: 0.04,
      shadowOffset: { width: 0, height: 8 },
      shadowRadius: 16,
      elevation: 3,
    },
    profileInfo: { alignItems: "center", marginTop: 16 },
    name: {
      fontSize: 22,
      fontWeight: "900",
      marginBottom: 4,
      fontFamily: fonts.extraBold,
      textAlign: "center",
    },
    email: {
      fontSize: 14,
      fontFamily: fonts.regular,
      textAlign: "center",
      opacity: 0.7,
    },
    phone: {
      fontSize: 13,
      fontFamily: fonts.medium,
      textAlign: "center",
      marginTop: 2,
      opacity: 0.6,
    },
    kycBadge: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 6,
      borderRadius: 14,
      marginTop: 12,
    },
    kycLevel: {
      fontSize: 11,
      fontWeight: "800",
      marginLeft: 4,
      fontFamily: fonts.bold,
      textTransform: "uppercase",
    },
    sectionTitle: {
      fontSize: 16,
      fontWeight: "800",
      marginBottom: 12,
      marginLeft: 4,
      fontFamily: fonts.extraBold,
    },
    menuGroup: {
      borderRadius: 20,
      paddingHorizontal: 16,
      marginBottom: 24,
      shadowColor: "#000",
      shadowOpacity: 0.03,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 10,
      elevation: 2,
    },
    menuItem: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingVertical: 16,
    },
    menuItemBorder: { borderBottomWidth: 1 },
    menuItemLeft: { flexDirection: "row", alignItems: "center" },
    menuIconWrap: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 16,
    },
    menuText: { fontSize: 16, fontWeight: "600", fontFamily: fonts.bold },
    logoutButton: {
      flexDirection: "row",
      backgroundColor: "#FEF2F2",
      padding: 16,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
      marginTop: 8,
      marginBottom: 24,
    },
    logoutText: {
      fontSize: 16,
      fontWeight: "800",
      color: "#EF4444",
      marginLeft: 8,
      fontFamily: fonts.extraBold,
    },
    versionText: {
      textAlign: "center",
      color: "#9CA3AF",
      fontSize: 13,
      marginBottom: 40,
      fontFamily: fonts.regular,
    },
    deactivateButton: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: "#FEF2F2",
      borderWidth: 1,
      borderColor: "#FCA5A5",
      padding: 16,
      borderRadius: 16,
      marginBottom: 20,
      gap: 12,
    },
    deactivateText: {
      fontSize: 15,
      fontWeight: "700",
      color: "#EF4444",
      fontFamily: fonts.bold,
    },
    themeToggleGroup: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 24,
      gap: 10,
    },
    themeOption: {
      flex: 1,
      paddingVertical: 16,
      borderRadius: 16,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      gap: 8,
      elevation: 1,
      shadowColor: "#000",
      shadowOpacity: 0.05,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 4,
    },
    themeOptionText: { fontSize: 13, fontFamily: fonts.bold },
    modalBg: { flex: 1, justifyContent: "flex-end" },
    modalPanel: {
      borderTopLeftRadius: 36,
      borderTopRightRadius: 36,
      padding: 24,
      paddingBottom: Platform.OS === "ios" ? 40 : 24,
      alignItems: "center",
    },
    modalDragBar: { width: 40, height: 5, borderRadius: 3, marginBottom: 18 },
    modalTitle: {
      fontSize: 22,
      fontWeight: "800",
      fontFamily: fonts.bold,
      marginBottom: 6,
      textAlign: "center",
    },
    modalSubtitle: {
      fontSize: 14,
      fontFamily: fonts.regular,
      textAlign: "center",
      marginBottom: 20,
      paddingHorizontal: 12,
      lineHeight: 20,
    },
    pinDotsContainer: {
      flexDirection: "row",
      justifyContent: "center",
      gap: 16,
      marginBottom: 24,
    },
    pinDot: {
      width: 18,
      height: 18,
      borderRadius: 9,
      borderWidth: 2,
    },
    keypadContainer: {
      width: "100%",
      paddingHorizontal: 20,
      marginBottom: 12,
    },
    keypadRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginBottom: 12,
    },
    keypadBtn: {
      width: 66,
      height: 66,
      borderRadius: 33,
      justifyContent: "center",
      alignItems: "center",
    },
    keypadBtnText: {
      fontSize: 24,
      fontWeight: "600",
      fontFamily: fonts.semiBold,
    },
    changePinLink: { marginBottom: 20, paddingVertical: 4 },
    changePinText: { fontSize: 14, fontWeight: "700", fontFamily: fonts.bold },
    modalBtns: { flexDirection: "row", gap: 14, width: "100%" },
    modalCancelBtn: {
      flex: 1,
      height: 54,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
    },
    modalCancelTxt: { fontSize: 16, fontWeight: "700", fontFamily: fonts.bold },
    modalConfirmBtn: {
      flex: 1,
      height: 54,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
    },
    modalConfirmTxt: {
      color: "#FFFFFF",
      fontSize: 16,
      fontWeight: "700",
      fontFamily: fonts.bold,
    },
  });

  return (
    <SafeAreaView style={[settingsStyles.safeArea, { backgroundColor: colors.background }]}>
      <ScrollView
        style={settingsStyles.container}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[settingsStyles.title, { color: colors.textPrimary }]}>
          Settings
        </Text>

        <View
          style={[
            settingsStyles.profileSection,
            { backgroundColor: colors.surface },
          ]}
        >
          <AvatarSelector size={80} />
          <View style={settingsStyles.profileInfo}>
            <Text style={[settingsStyles.name, { color: colors.textPrimary }]}>
              {user ? `${user.name} ${user.surname}` : "User"}
            </Text>
            <Text
              style={[settingsStyles.email, { color: colors.textSecondary }]}
            >
              {user?.email || "N/A"}
            </Text>
            {user?.phone && (
              <Text
                style={[settingsStyles.phone, { color: colors.textSecondary }]}
              >
                {user.phone}
              </Text>
            )}
            <View
              style={[
                settingsStyles.kycBadge,
                {
                  backgroundColor:
                    user?.KycStatus === "Verified"
                      ? isDarkMode
                        ? "#064E3B"
                        : "#ECFDF5"
                      : isDarkMode
                        ? "#1F2937"
                        : "#F3F4F6",
                },
              ]}
            >
              <Ionicons
                name={
                  user?.KycStatus === "Verified"
                    ? "checkmark-circle"
                    : "alert-circle"
                }
                size={14}
                color={
                  user?.KycStatus === "Verified"
                    ? "#10B981"
                    : isDarkMode
                      ? "#9CA3AF"
                      : "#6B7280"
                }
              />
              <Text
                style={[
                  settingsStyles.kycLevel,
                  {
                    color:
                      user?.KycStatus === "Verified"
                        ? "#10B981"
                        : isDarkMode
                          ? "#9CA3AF"
                          : "#6B7280",
                  },
                ]}
              >
                {user?.KycStatus || "Not Verified"}
              </Text>
            </View>
          </View>
        </View>

        <Text
          style={[settingsStyles.sectionTitle, { color: colors.textSecondary }]}
        >
          Appearance
        </Text>
        <View style={settingsStyles.themeToggleGroup}>
          {[
            { id: "light", icon: "sunny-outline", label: "Light" },
            { id: "dark", icon: "moon-outline", label: "Dark" },
            { id: "system", icon: "settings-outline", label: "System" },
          ].map((mode) => (
            <TouchableOpacity
              key={mode.id}
              style={[
                settingsStyles.themeOption,
                {
                  backgroundColor: colors.surface,
                  borderColor: themeMode === mode.id ? primary : colors.border,
                },
                themeMode === mode.id && { borderWidth: 2 },
              ]}
              onPress={() => setThemeMode(mode.id as any)}
            >
              <Ionicons
                name={mode.icon as any}
                size={20}
                color={themeMode === mode.id ? primary : colors.textSecondary}
              />
              <Text
                style={[
                  settingsStyles.themeOptionText,
                  {
                    color:
                      themeMode === mode.id
                        ? colors.textPrimary
                        : colors.textSecondary,
                    fontWeight: themeMode === mode.id ? "800" : "500",
                  },
                ]}
              >
                {mode.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        <Text
          style={[settingsStyles.sectionTitle, { color: colors.textSecondary }]}
        >
          Account Preferences
        </Text>
        <View
          style={[
            settingsStyles.menuGroup,
            { backgroundColor: colors.surface },
          ]}
        >
          <SettingItem
            icon="person-outline"
            title="Personal Details"
            color="#3B82F6"
            theme={colors}
            fonts={fonts}
            onPress={() => router.push("/pages/profile-details")}
          />
          <SettingItem
            icon="trending-up-outline"
            title="Upgrade Account"
            color="#F59E0B"
            theme={colors}
            fonts={fonts}
            onPress={() => router.push("/pages/upgrade-account")}
          />
          <SettingItem
            icon="shield-checkmark-outline"
            title="Verify Identity (KYC)"
            color="#10B981"
            theme={colors}
            fonts={fonts}
            onPress={() => router.push("/pages/kyc")}
          />

          {hardwareSupported && (
            <SettingItem
              icon="finger-print-outline"
              title="Enable Biometrics"
              color="#8B5CF6"
              theme={colors}
              fonts={fonts}
              rightElement={
                <Switch
                  value={isBiometricActive}
                  onValueChange={toggleBiometrics}
                  thumbColor={isBiometricActive ? primary : "#f4f3f4"}
                  trackColor={{ false: "#767577", true: "#c4b5fd" }}
                />
              }
              onPress={toggleBiometrics}
            />
          )}
          <SettingItem
            icon="lock-closed-outline"
            title="App Lock"
            color="#6366F1"
            theme={colors}
            fonts={fonts}
            rightElement={
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text
                  style={{
                    fontSize: 13,
                    color: colors.textSecondary,
                    fontFamily: fonts.medium,
                  }}
                >
                  {appLockMode === "immediate"
                    ? "Immediately"
                    : appLockMode === "never"
                      ? "Never"
                      : "After 30 min"}
                </Text>
                <Ionicons name="chevron-forward" size={18} color={colors.border} />
              </View>
            }
            onPress={() => setAppLockModalVisible(true)}
          />
          <SettingItem
            icon="notifications-outline"
            title="Notifications"
            color="#F59E0B"
            theme={colors}
            fonts={fonts}
            onPress={() => router.push("/pages/notifications")}
          />
          <SettingItem
            icon="shield-checkmark-outline"
            title="Security & Devices"
            color="#059669"
            hasBorder={false}
            theme={colors}
            fonts={fonts}
            onPress={() => router.push("/pages/security-settings" as any)}
          />
        </View>

        <Text
          style={[settingsStyles.sectionTitle, { color: colors.textSecondary }]}
        >
          Finance
        </Text>
        <View
          style={[
            settingsStyles.menuGroup,
            { backgroundColor: colors.surface },
          ]}
        >
          <SettingItem
            icon="wallet-outline"
            title="Fund Wallet"
            color="#3B82F6"
            theme={colors}
            fonts={fonts}
            onPress={() => router.push("/pages/payment")}
          />
          <SettingItem
            icon="bar-chart-outline"
            title="Sales Analysis"
            color="#6366F1"
            theme={colors}
            fonts={fonts}
            onPress={() => router.push("/pages/sales-analysis")}
          />
          <SettingItem
            icon="gift-outline"
            title="Withdraw Cashback"
            color="#10B981"
            hasBorder={false}
            theme={colors}
            fonts={fonts}
            onPress={() => router.push("/pages/withdraw-cashback")}
          />
        </View>

        <Text
          style={[settingsStyles.sectionTitle, { color: colors.textSecondary }]}
        >
          Support & Legal
        </Text>
        <View
          style={[
            settingsStyles.menuGroup,
            { backgroundColor: colors.surface },
          ]}
        >
          <SettingItem
            icon="headset-outline"
            title="Help Center"
            color="#0EA5E9"
            theme={colors}
            fonts={fonts}
            onPress={() => router.push("/pages/help")}
          />
          <SettingItem
            icon="document-text-outline"
            title="Terms & Conditions"
            color="#64748B"
            theme={colors}
            fonts={fonts}
            onPress={() => router.push("/pages/terms")}
          />
          <SettingItem
            icon="information-circle-outline"
            title="About App"
            color="#64748B"
            hasBorder={false}
            theme={colors}
            fonts={fonts}
            onPress={() => router.push("/pages/about")}
          />
        </View>

        {/* Danger Zone */}
        <TouchableOpacity
          style={[settingsStyles.deactivateButton]}
          onPress={() => router.push("/pages/deactivate-account")}
        >
          <Ionicons name="trash-outline" size={20} color="#EF4444" />
          <Text style={settingsStyles.deactivateText}>Delete Account</Text>
          <Ionicons
            name="chevron-forward"
            size={18}
            color="#EF4444"
            style={{ marginLeft: "auto" }}
          />
        </TouchableOpacity>

        <TouchableOpacity
          style={settingsStyles.logoutButton}
          onPress={handleLogout}
        >
          <Ionicons name="log-out-outline" size={22} color="#EF4444" />
          <Text style={settingsStyles.logoutText}>Log Out</Text>
        </TouchableOpacity>

        <Text style={settingsStyles.versionText}>
          App Version {Config.APP_VERSION}
        </Text>
      </ScrollView>

      <Modal
        visible={appLockModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setAppLockModalVisible(false)}
      >
        <View
          style={[
            settingsStyles.modalBg,
            {
              backgroundColor: isDarkMode
                ? "rgba(0,0,0,0.85)"
                : "rgba(17,24,39,0.7)",
            },
          ]}
        >
          <View
            style={[
              settingsStyles.modalPanel,
              { backgroundColor: colors.surface, alignItems: "stretch" },
            ]}
          >
            <View
              style={[
                settingsStyles.modalDragBar,
                { backgroundColor: colors.border, alignSelf: "center" },
              ]}
            />
            <Text
              style={[
                settingsStyles.modalTitle,
                { color: colors.textPrimary, textAlign: "center" },
              ]}
            >
              App Lock
            </Text>
            <Text
              style={[
                settingsStyles.modalSubtitle,
                { color: colors.textSecondary, textAlign: "center" },
              ]}
            >
              Choose when the app should lock automatically
            </Text>

            {(
              [
                {
                  id: "immediate",
                  title: "Lock immediately",
                  desc: "Lock as soon as you leave the app",
                  icon: "flash-outline",
                },
                {
                  id: "30m",
                  title: "After 30 minutes",
                  desc: "Lock after 30 minutes of inactivity",
                  icon: "time-outline",
                },
                {
                  id: "never",
                  title: "Never lock",
                  desc: "Keep the app unlocked",
                  icon: "lock-open-outline",
                },
              ] as const
            ).map((opt) => {
              const selected = (appLockMode || "30m") === opt.id;
              return (
                <TouchableOpacity
                  key={opt.id}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    padding: 16,
                    borderRadius: 16,
                    borderWidth: selected ? 2 : 1,
                    borderColor: selected ? primary : colors.border,
                    backgroundColor: selected ? `${primary}12` : colors.background,
                    marginBottom: 12,
                  }}
                  onPress={() => {
                    setAppLockMode(opt.id);
                    setAppLockModalVisible(false);
                  }}
                >
                  <Ionicons
                    name={opt.icon as any}
                    size={22}
                    color={selected ? primary : colors.textSecondary}
                    style={{ marginRight: 12 }}
                  />
                  <View style={{ flex: 1 }}>
                    <Text
                      style={{
                        fontSize: 15,
                        fontWeight: "700",
                        color: colors.textPrimary,
                        fontFamily: fonts.bold,
                      }}
                    >
                      {opt.title}
                    </Text>
                    <Text
                      style={{
                        fontSize: 12,
                        color: colors.textSecondary,
                        fontFamily: fonts.regular,
                        marginTop: 2,
                      }}
                    >
                      {opt.desc}
                    </Text>
                  </View>
                  <Ionicons
                    name={selected ? "radio-button-on" : "radio-button-off"}
                    size={22}
                    color={selected ? primary : colors.border}
                  />
                </TouchableOpacity>
              );
            })}

            <TouchableOpacity
              style={[
                settingsStyles.modalCancelBtn,
                {
                  flex: 0,
                  width: "100%",
                  marginTop: 4,
                  backgroundColor: isDarkMode ? colors.inputBg : "#F3F4F6",
                },
              ]}
              onPress={() => setAppLockModalVisible(false)}
            >
              <Text
                style={[
                  settingsStyles.modalCancelTxt,
                  { color: colors.textSecondary },
                ]}
              >
                Close
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      <Modal
        visible={biometricPinModalVisible}
        animationType="slide"
        transparent
        onRequestClose={closeBiometricPinModal}
      >
        <View
          style={[
            settingsStyles.modalBg,
            {
              backgroundColor: isDarkMode
                ? "rgba(0,0,0,0.85)"
                : "rgba(17,24,39,0.7)",
            },
          ]}
        >
          <View
            style={[
              settingsStyles.modalPanel,
              { backgroundColor: colors.surface },
            ]}
          >
            <View
              style={[
                settingsStyles.modalDragBar,
                { backgroundColor: colors.border },
              ]}
            />
            <Text
              style={[
                settingsStyles.modalTitle,
                { color: colors.textPrimary },
              ]}
            >
              Enable Biometrics
            </Text>
            <Text
              style={[
                settingsStyles.modalSubtitle,
                { color: colors.textSecondary },
              ]}
            >
              Enter your 5-digit transaction PIN to enable biometric
              authentication.
            </Text>

            <View style={settingsStyles.pinDotsContainer}>
              {Array(5)
                .fill(0)
                .map((_, i) => (
                  <View
                    key={i}
                    style={[
                      settingsStyles.pinDot,
                      {
                        backgroundColor:
                          i < biometricPin.length ? primary : colors.inputBg,
                        borderColor:
                          i < biometricPin.length ? primary : colors.border,
                      },
                    ]}
                  />
                ))}
            </View>

            <View style={settingsStyles.keypadContainer}>
              {[
                ["1", "2", "3"],
                ["4", "5", "6"],
                ["7", "8", "9"],
                ["", "0", "del"],
              ].map((row, rowIdx) => (
                <View key={rowIdx} style={settingsStyles.keypadRow}>
                  {row.map((keyItem, colIdx) => {
                    if (keyItem === "") {
                      return (
                        <View
                          key={`empty-${colIdx}`}
                          style={settingsStyles.keypadBtn}
                        />
                      );
                    }
                    if (keyItem === "del") {
                      return (
                        <TouchableOpacity
                          key="del"
                          style={settingsStyles.keypadBtn}
                          onPress={() =>
                            setBiometricPin((prev) => prev.slice(0, -1))
                          }
                          disabled={isEnablingBiometric}
                        >
                          <Ionicons
                            name="backspace-outline"
                            size={26}
                            color={colors.textPrimary}
                          />
                        </TouchableOpacity>
                      );
                    }
                    return (
                      <TouchableOpacity
                        key={keyItem}
                        style={[
                          settingsStyles.keypadBtn,
                          {
                            backgroundColor: isDarkMode
                              ? colors.inputBg
                              : "#F9FAFB",
                          },
                        ]}
                        onPress={() =>
                          setBiometricPin((prev) =>
                            prev.length < 5 ? prev + keyItem : prev,
                          )
                        }
                        disabled={isEnablingBiometric}
                      >
                        <Text
                          style={[
                            settingsStyles.keypadBtnText,
                            { color: colors.textPrimary },
                          ]}
                        >
                          {keyItem}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={settingsStyles.changePinLink}
              onPress={() => {
                setBiometricPinModalVisible(false);
                setBiometricPin("");
                router.push("/(auth)/change-pin");
              }}
              disabled={isEnablingBiometric}
            >
              <Text
                style={[
                  settingsStyles.changePinText,
                  { color: isDarkMode ? "#FFFFFF" : primary },
                ]}
              >
                Change PIN
              </Text>
            </TouchableOpacity>

            <View style={settingsStyles.modalBtns}>
              <TouchableOpacity
                style={[
                  settingsStyles.modalCancelBtn,
                  {
                    backgroundColor: isDarkMode ? colors.inputBg : "#F3F4F6",
                  },
                ]}
                onPress={closeBiometricPinModal}
                disabled={isEnablingBiometric}
              >
                <Text
                  style={[
                    settingsStyles.modalCancelTxt,
                    { color: colors.textSecondary },
                  ]}
                >
                  Cancel
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  settingsStyles.modalConfirmBtn,
                  { backgroundColor: primary },
                  biometricPin.length < 5 && {
                    backgroundColor: isDarkMode ? colors.border : "#C7D2FE",
                  },
                ]}
                onPress={handleConfirmEnableBiometrics}
                disabled={isEnablingBiometric || biometricPin.length < 5}
              >
                {isEnablingBiometric ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={settingsStyles.modalConfirmTxt}>Confirm</Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const SettingItem = ({
  icon,
  title,
  color,
  hasBorder = true,
  onPress,
  theme,
  fonts,
  rightElement,
}: {
  icon: any;
  title: string;
  color: string;
  hasBorder?: boolean;
  onPress?: () => void;
  theme: any;
  fonts: any;
  rightElement?: React.ReactNode;
}) => (
  <TouchableOpacity
    style={[
      {
        flexDirection: "row",
        justifyContent: "space-between",
        alignItems: "center",
        paddingVertical: 16,
      },
      hasBorder && { borderBottomWidth: 1, borderBottomColor: theme.border },
    ]}
    onPress={onPress}
  >
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      <View
        style={{
          width: 40,
          height: 40,
          borderRadius: 12,
          justifyContent: "center",
          alignItems: "center",
          marginRight: 16,
          backgroundColor: `${color}15`,
        }}
      >
        <Ionicons name={icon} size={22} color={color} />
      </View>
      <Text
        style={{
          fontSize: 16,
          fontWeight: "600",
          color: theme.textPrimary,
          fontFamily: fonts.bold,
        }}
      >
        {title}
      </Text>
    </View>
    {rightElement ? (
      rightElement
    ) : (
      <Ionicons name="chevron-forward" size={20} color={theme.textSecondary} />
    )}
  </TouchableOpacity>
);
