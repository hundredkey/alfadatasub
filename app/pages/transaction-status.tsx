import { Ionicons } from "@expo/vector-icons";
import { runWithoutAppLock } from '../../utils/appLockGuard';
import * as Clipboard from "expo-clipboard";
import * as FileSystem from "expo-file-system";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import * as Sharing from "expo-sharing";
import React, { useRef, useState } from "react";
import {
  Image,
  Modal,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  ToastAndroid,
  TouchableOpacity,
  View,
  DeviceEventEmitter,
} from 'react-native';
import { useSafeAreaInsets } from "react-native-safe-area-context";
import ViewShot from "react-native-view-shot";
import apiClient from "../../api/client";
import TransactionModal from "../../components/TransactionModal";
import { useAlertStore } from "../../store/useAlertStore";
import { useThemeStore } from "../../store/useThemeStore";
import { getProviderInfo } from "../../utils/providerLogos";

export default function TransactionStatusScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const topInset = Platform.OS === "ios" ? Math.max(insets.top, 54) : Math.max(insets.top, StatusBar.currentHeight || 28);
  const bottomInset = Math.max(insets.bottom, 16);
  const handleClose = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace("/(tabs)" as any);
    }
  };
  const { getColors, isDarkMode, primary, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: "Outfit_300Light",
    regular: "Outfit_400Regular",
    medium: "Outfit_500Medium",
    semiBold: "Outfit_600SemiBold",
    bold: "Outfit_700Bold",
    extraBold: "Outfit_800ExtraBold",
  };
  const { showAlert } = useAlertStore();
  const colors = getColors();
  const params = useLocalSearchParams();
  const viewShotRef = useRef<any>(null);

  // Helper to ensure we get a single string for params
  const getParam = (val: string | string[] | undefined) =>
    Array.isArray(val) ? val[0] : val;

  const [isResendModalVisible, setIsResendModalVisible] = React.useState(false);
  const [isResending, setIsResending] = React.useState(false);
  const [isSelfServiceModalVisible, setIsSelfServiceModalVisible] = useState(false);
  const [isShareOptionsModalVisible, setIsShareOptionsModalVisible] = useState(false);
  const [hideFinancialsOnShare, setHideFinancialsOnShare] = useState(false);
  const [isSharingProcessing, setIsSharingProcessing] = useState(false);

  const status = getParam(params.status);
  const isSuccess = status === "success" || status === "Completed";

  const handleResendTransaction = async (pin: string) => {
    setIsResending(true);
    try {
      const transref =
        getParam(params["request-id"]) || getParam(params.reference);
      const payload = {
        pin,
        transref: transref,
      };
      const response = await apiClient.post("/resend-transaction", payload);
      setIsResending(false);
      setIsResendModalVisible(false);

      showAlert({
        title: "Success",
        message:
          response.data?.message ||
          "Transaction resend request submitted successfully.",
        type: "success",
      });

      router.replace("/(tabs)/transactions" as any);
    } catch (err: any) {
      setIsResending(false);
      const errorData = err.response?.data || {};
      showAlert({
        title: "Resend Failed",
        message:
          errorData.message || "An error occurred while resending transaction.",
        type: "error",
      });
    }
  };

  const message =
    getParam(params.message) ||
    (isSuccess ? "Transaction Successful" : "Transaction Failed");
  const rawAmount = getParam(params.amount) || "0";
  const amount = parseFloat(rawAmount.toString().replace(/[^0-9.]/g, "")) || 0;

  const rawNewBal = getParam(params.new_balance);
  const newBalance = rawNewBal
    ? parseFloat(rawNewBal.toString().replace(/[^0-9.]/g, ""))
    : null;

  const rawOldBal = getParam(params.old_balance);
  const oldBalance = rawOldBal
    ? parseFloat(rawOldBal.toString().replace(/[^0-9.]/g, ""))
    : null;

  const service = getParam(params.service) || "Service";
  const reference =
    getParam(params["request-id"]) ||
    getParam(params.reference) ||
    `TRX-${Date.now()}`;
  // Parse api_response_log or api_response if provided as JSON string or object
  let apiLog: Record<string, any> = {};
  const rawLog =
    getParam(params.api_response_log) ||
    getParam(params.api_response) ||
    getParam(params.response);
  if (rawLog) {
    if (typeof rawLog === "object") {
      apiLog = rawLog;
    } else if (typeof rawLog === "string") {
      try {
        const parsed = JSON.parse(rawLog);
        if (parsed && typeof parsed === "object") {
          apiLog = parsed;
        }
      } catch (e) { }
    }
  }

  const token =
    apiLog.token ||
    apiLog.Token ||
    apiLog.CreditToken ||
    apiLog.pin ||
    apiLog.PIN ||
    apiLog.Pin ||
    getParam(params.token) ||
    getParam(params.main_token) ||
    getParam(params.token_code) ||
    null;

  const unit =
    apiLog.unit ||
    apiLog.units ||
    apiLog.token_uinit ||
    apiLog.token_unit ||
    apiLog.tokenAmount ||
    getParam(params.unit) ||
    getParam(params.units) ||
    null;

  const customerName =
    apiLog.name ||
    apiLog.customer_name ||
    apiLog.Customer_name ||
    apiLog.Customer_Name ||
    apiLog.customerName ||
    apiLog.customer ||
    apiLog.CustomerName ||
    getParam(params.customer_name) ||
    getParam(params.customerName) ||
    null;

  const customerAddress =
    apiLog.address ||
    apiLog.customer_address ||
    apiLog.Address ||
    apiLog.CustomerAddress ||
    getParam(params.customer_address) ||
    getParam(params.address) ||
    null;

  // Determine if this is an electricity transaction
  const serviceText = `${getParam(params.servicedesc) || ""} ${service || ""} ${getParam(params.remark) || ""} ${message || ""}`.toLowerCase();
  const isElectricity =
    serviceText.includes("electric") ||
    serviceText.includes("meter") ||
    serviceText.includes("disco") ||
    serviceText.includes("token") ||
    serviceText.includes("ikeja") ||
    serviceText.includes("eko") ||
    serviceText.includes("ibadan") ||
    serviceText.includes("abuja") ||
    serviceText.includes("kano") ||
    serviceText.includes("enugu") ||
    serviceText.includes("jos") ||
    serviceText.includes("kaduna") ||
    serviceText.includes("benin") ||
    serviceText.includes("yola") ||
    serviceText.includes("phdc") ||
    serviceText.includes("aba") ||
    !!unit;

  // Format current date
  const now = new Date();
  const displayDate = now.toLocaleString("en-NG", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

  // Trigger the share confirmation modal
  const promptShareReceipt = () => {
    setIsShareOptionsModalVisible(true);
  };

  // Perform receipt image generation and sharing based on user choice
  const executeShareReceipt = async (hideFinancials: boolean) => {
    setIsShareOptionsModalVisible(false);
    setIsSharingProcessing(true);
    setHideFinancialsOnShare(hideFinancials);

    // Wait a brief tick for the UI to update viewShot layout before capturing
    setTimeout(async () => {
      try {
        if (viewShotRef.current && viewShotRef.current.capture) {
          const uri = await viewShotRef.current.capture();
          const isAvailable = await Sharing.isAvailableAsync();
          if (isAvailable) {
            try {
              const rawRef = reference || "Receipt";
              const cleanRef = rawRef.toString().replace(/[^a-z0-9_-]/gi, "_");

              if ((FileSystem as any).cacheDirectory) {
                const newPath = `${(FileSystem as any).cacheDirectory}alfadatasub_Receipt_${cleanRef}.png`;
                await (FileSystem as any).copyAsync({ from: uri, to: newPath });
                await runWithoutAppLock(() => Sharing.shareAsync(newPath));
              } else {
                await runWithoutAppLock(() => Sharing.shareAsync(uri));
              }
            } catch (err) {
              console.error(
                "Renaming failed, falling back to original URI:",
                err,
              );
              await runWithoutAppLock(() => Sharing.shareAsync(uri));
            }
          }
        }
      } catch (error: any) {
        showAlert({
          title: "Error",
          message: error.message || "Failed to capture or share.",
          type: "error",
        });
      } finally {
        setIsSharingProcessing(false);
        setHideFinancialsOnShare(false);
      }
    }, 350);
  };

  const copyToClipboard = async (text: string) => {
    if (!text) return;
    await Clipboard.setStringAsync(text);
    if (Platform.OS === "android") {
      ToastAndroid.show("Copied to clipboard", ToastAndroid.SHORT);
    }
  };

  const handleBuyAgain = () => {
    const rawRepeatPhone =
      getParam(params.phone) ||
      getParam(params.recipient) ||
      apiLog.phone ||
      apiLog.mobile_number ||
      (String(message || "").match(/\b0\d{10}\b/)?.[0] ?? "");
    const repeatPhone = String(rawRepeatPhone || "").trim();
    if (repeatPhone) {
      DeviceEventEmitter.emit("REPEAT_TRANSACTION_PREFILL", {
        phone: repeatPhone,
        service: String(service || "").toLowerCase(),
      });
    }
    router.back();
  };

  const handleGoToHistory = () => {
    router.push("/(tabs)/transactions" as any);
  };

  const servicedesc =
    getParam(params.servicedesc) ||
    getParam(params.description) ||
    getParam(params.remark) ||
    getParam(params.plan) ||
    "";

  // Resolve provider name and logo primarily from servicedesc
  const providerInfo = getProviderInfo(
    servicedesc,
    service,
    getParam(params.network),
    getParam(params.biller),
    getParam(params.provider),
    message
  );
  const providerLogo = providerInfo?.logo || null;
  const providerName = providerInfo?.name || null;

  const statusColor = isSuccess ? "#10B981" : "#EF4444";
  const statusBg = isSuccess
    ? isDarkMode ? "rgba(16,185,129,0.12)" : "#ECFDF5"
    : isDarkMode ? "rgba(239,68,68,0.12)" : "#FEF2F2";

  const isPinService =
    (service?.toString().toLowerCase().includes("pin") ||
      service?.toString().toLowerCase().includes("recharge pin")) &&
    isSuccess;

  const s = StyleSheet.create({
    safeArea: { flex: 1 },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      height: 56,
    },
    backBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: isDarkMode ? colors.surface : "#F1F5F9",
      justifyContent: "center",
      alignItems: "center",
    },
    title: {
      fontSize: 17,
      fontWeight: "700",
      fontFamily: fonts.bold,
      color: colors.textPrimary,
    },
    shareBtn: {
      width: 40,
      height: 40,
      borderRadius: 20,
      backgroundColor: `${primary}15`,
      justifyContent: "center",
      alignItems: "center",
    },
    scrollContent: { paddingBottom: 40 },
    viewShotWrap: {
      paddingHorizontal: 16,
      paddingTop: 8,
      paddingBottom: 16,
    },

    // ── Receipt Card ──
    receiptCard: {
      borderRadius: 24,
      backgroundColor: isDarkMode ? colors.surface : "#FFFFFF",
      paddingTop: 28,
      paddingBottom: 24,
      paddingHorizontal: 20,
      shadowColor: "#000",
      shadowOpacity: isDarkMode ? 0.25 : 0.08,
      shadowOffset: { width: 0, height: 6 },
      shadowRadius: 20,
      elevation: 8,
      borderWidth: isDarkMode ? 1 : 0,
      borderColor: colors.border,
    },

    // ── Status Badge at Top ──
    statusBadgeWrap: {
      alignItems: "center",
      marginBottom: 16,
    },
    statusRing: {
      width: 80,
      height: 80,
      borderRadius: 40,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 12,
    },
    statusIconCircle: {
      width: 60,
      height: 60,
      borderRadius: 30,
      justifyContent: "center",
      alignItems: "center",
    },
    providerLogoInRing: {
      width: 62,
      height: 62,
      borderRadius: 31,
      backgroundColor: "#FFFFFF",
      justifyContent: "center",
      alignItems: "center",
      overflow: "hidden",
      borderWidth: 1.5,
      borderColor: isDarkMode ? `${colors.border}80` : "#E2E8F0",
    },
    providerLogoImg: {
      width: "100%",
      height: "100%",
      borderRadius: 31,
    },
    statusText: {
      fontSize: 13,
      fontWeight: "800",
      letterSpacing: 0.8,
      textTransform: "uppercase",
      fontFamily: fonts.bold,
    },

    // ── Amount Section ──
    amountSection: {
      alignItems: "center",
      marginBottom: 16,
      paddingBottom: 16,
      borderBottomWidth: 1,
      borderBottomColor: isDarkMode ? colors.border : "#F1F5F9",
    },
    amountText: {
      fontSize: 36,
      fontWeight: "900",
      letterSpacing: -1,
      fontFamily: fonts.extraBold,
      color: colors.textPrimary,
      marginBottom: 8,
    },
    mainDescBox: {
      paddingHorizontal: 14,
      paddingVertical: 10,
      borderRadius: 12,
      backgroundColor: isDarkMode ? "rgba(255,255,255,0.04)" : "#F8FAFC",
      borderWidth: 1,
      borderColor: isDarkMode ? colors.border : "#E2E8F0",
      width: "100%",
      alignItems: "center",
    },
    mainDescText: {
      fontSize: 13,
      fontWeight: "600",
      textAlign: "center",
      lineHeight: 19,
      fontFamily: fonts.medium,
      color: colors.textPrimary,
    },

    // ── Token Card ──
    tokenCard: {
      borderRadius: 16,
      padding: 16,
      marginBottom: 18,
      borderWidth: 1.5,
      borderStyle: "dashed",
    },
    tokenLabel: {
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.2,
      marginBottom: 10,
      fontFamily: fonts.bold,
      color: colors.textSecondary,
    },
    tokenRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    tokenText: {
      flex: 1,
      fontSize: 20,
      fontWeight: "900",
      letterSpacing: 1.5,
      fontFamily: fonts.extraBold,
      color: colors.textPrimary,
    },
    copyTokenBtn: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: 10,
      marginLeft: 10,
    },
    copyTokenBtnText: {
      color: "#FFFFFF",
      fontWeight: "700",
      fontSize: 12,
      marginLeft: 4,
      fontFamily: fonts.bold,
    },

    // ── Balances Bar: Balance Before (Left) & Balance After (Right) ──
    balancesContainer: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      padding: 14,
      borderRadius: 14,
      backgroundColor: isDarkMode ? "rgba(255,255,255,0.03)" : "#F8FAFC",
      borderWidth: 1,
      borderColor: isDarkMode ? colors.border : "#E2E8F0",
      marginBottom: 16,
    },
    balanceLeft: {
      flex: 1,
      alignItems: "flex-start",
    },
    balanceRight: {
      flex: 1,
      alignItems: "flex-end",
    },
    balanceDivider: {
      width: 1,
      height: 28,
      backgroundColor: isDarkMode ? colors.border : "#CBD5E1",
      marginHorizontal: 10,
    },
    balanceLabel: {
      fontSize: 11,
      fontWeight: "600",
      fontFamily: fonts.medium,
      color: colors.textSecondary,
      marginBottom: 2,
    },
    balanceValue: {
      fontSize: 14,
      fontWeight: "800",
      fontFamily: fonts.bold,
      color: colors.textPrimary,
    },

    // ── Details Section ──
    detailsSectionTitle: {
      fontSize: 13,
      fontWeight: "800",
      letterSpacing: 0.6,
      textTransform: "uppercase",
      marginBottom: 12,
      fontFamily: fonts.bold,
      color: colors.textSecondary,
    },
    detailRow: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 12,
      borderBottomWidth: 1,
      borderBottomColor: isDarkMode ? `${colors.border}60` : "#F1F5F9",
    },
    detailRowLast: {
      borderBottomWidth: 0,
    },
    detailLabel: {
      fontSize: 12,
      fontWeight: "500",
      marginBottom: 3,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
    },
    detailValue: {
      fontSize: 14,
      fontWeight: "700",
      fontFamily: fonts.bold,
      color: colors.textPrimary,
    },
    detailRowLogo: {
      width: 34,
      height: 34,
      borderRadius: 17,
      overflow: "hidden",
      backgroundColor: "#FFFFFF",
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
      marginRight: 10,
    },
    detailRowLogoImg: {
      width: "100%",
      height: "100%",
      borderRadius: 17,
    },
    actionIcon: {
      width: 32,
      height: 32,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
      marginLeft: 8,
    },

    // ── Self Service Button (Inside Rounded Card after reference) ──
    selfServiceCardBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      height: 50,
      borderRadius: 14,
      marginTop: 20,
    },
    selfServiceCardBtnText: {
      color: "#FFFFFF",
      fontSize: 15,
      fontWeight: "800",
      marginLeft: 8,
      fontFamily: fonts.bold,
    },

    // ── Self Service Bottom Modal ──
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.55)",
      justifyContent: "flex-end",
    },
    modalSheet: {
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingHorizontal: 20,
      paddingTop: 16,
      paddingBottom: Platform.OS === "ios" ? 40 : 28,
    },
    modalHandle: {
      width: 44,
      height: 4,
      borderRadius: 2,
      backgroundColor: "#CBD5E1",
      alignSelf: "center",
      marginBottom: 16,
    },
    modalHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 16,
    },
    modalTitle: {
      fontSize: 18,
      fontWeight: "800",
      fontFamily: fonts.extraBold,
      color: colors.textPrimary,
    },
    modalCloseBtn: {
      width: 34,
      height: 34,
      borderRadius: 17,
      backgroundColor: isDarkMode ? colors.surface : "#F1F5F9",
      justifyContent: "center",
      alignItems: "center",
    },
    modalOptionCard: {
      flexDirection: "row",
      alignItems: "center",
      padding: 14,
      borderRadius: 16,
      backgroundColor: isDarkMode ? colors.surface : "#FFFFFF",
      borderWidth: 1,
      borderColor: isDarkMode ? colors.border : "#F1F5F9",
      marginBottom: 10,
    },
    modalOptionIcon: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 14,
    },
    modalOptionTextWrap: { flex: 1 },
    modalOptionTitle: {
      fontSize: 15,
      fontWeight: "700",
      marginBottom: 2,
      fontFamily: fonts.bold,
      color: colors.textPrimary,
    },
    modalOptionDesc: {
      fontSize: 11,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
    },
  });

  // ── InfoRow component ──
  const InfoRow = ({
    label,
    value,
    canCopy = false,
    icon,
    logo,
    isLast = false,
  }: {
    label: string;
    value: string;
    canCopy?: boolean;
    icon?: any;
    logo?: any;
    isLast?: boolean;
  }) => (
    <View style={[s.detailRow, isLast && s.detailRowLast]}>
      {logo ? (
        <View style={s.detailRowLogo}>
          <Image
            source={logo}
            style={s.detailRowLogoImg}
            resizeMode="cover"
          />
        </View>
      ) : null}
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Text style={s.detailLabel}>{label}</Text>
        <Text style={s.detailValue} numberOfLines={2}>
          {value || "N/A"}
        </Text>
      </View>
      {icon && !logo ? (
        <View style={[s.actionIcon, { backgroundColor: `${primary}12` }]}>
          <Ionicons name={icon} size={16} color={primary} />
        </View>
      ) : null}
      {canCopy && (
        <TouchableOpacity
          style={[s.actionIcon, { backgroundColor: `${primary}12` }]}
          onPress={() => copyToClipboard(value)}
        >
          <Ionicons name="copy-outline" size={16} color={primary} />
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <View style={[s.safeArea, { backgroundColor: colors.background, paddingTop: topInset, paddingBottom: bottomInset }]}>
      {/* ── Header ── */}
      <View style={s.header}>
        <TouchableOpacity style={s.backBtn} onPress={handleClose} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Ionicons name="close" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={s.title}>Transaction Status</Text>
        <TouchableOpacity style={s.shareBtn} onPress={promptShareReceipt} hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}>
          <Ionicons name="share-outline" size={20} color={primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={s.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ViewShot
          ref={viewShotRef}
          options={{ format: "png", quality: 1.0 }}
          style={[s.viewShotWrap, { backgroundColor: colors.background }]}
        >
          <View style={s.receiptCard}>
            {/* ── Status Badge with Provider Logo ── */}
            <View style={s.statusBadgeWrap}>
              <View style={[s.statusRing, { backgroundColor: statusBg }]}>
                {providerLogo ? (
                  <View style={s.providerLogoInRing}>
                    <Image
                      source={providerLogo}
                      style={s.providerLogoImg}
                      resizeMode="cover"
                    />
                  </View>
                ) : (
                  <View
                    style={[
                      s.statusIconCircle,
                      { backgroundColor: statusColor },
                    ]}
                  >
                    <Ionicons
                      name={isSuccess ? "checkmark" : "close"}
                      size={28}
                      color="#FFFFFF"
                    />
                  </View>
                )}
              </View>
              <Text style={[s.statusText, { color: statusColor }]}>
                {isSuccess
                  ? "✓ Successful"
                  : `✕ ${status?.toString().toUpperCase() || "FAILED"}`}
              </Text>
            </View>

            {/* ── Amount & Main Description (Amount hidden if user chooses to hide) ── */}
            <View style={s.amountSection}>
              {!hideFinancialsOnShare && (
                <Text style={s.amountText}>
                  -₦{Number(amount || 0).toLocaleString()}
                </Text>
              )}
              <View style={s.mainDescBox}>
                <Text style={s.mainDescText}>
                  {servicedesc || service?.toString() || "Transaction"}
                </Text>
              </View>
            </View>

            {/* ── Token Display ── */}
            {isSuccess && token && (
              <View
                style={[
                  s.tokenCard,
                  {
                    backgroundColor: isDarkMode
                      ? `${primary}15`
                      : `${primary}08`,
                    borderColor: `${primary}40`,
                  },
                ]}
              >
                <Text style={s.tokenLabel}>TOKEN / PIN</Text>
                <View style={s.tokenRow}>
                  <Text style={s.tokenText} numberOfLines={2}>
                    {token as string}
                  </Text>
                  <TouchableOpacity
                    onPress={() => copyToClipboard(token as string)}
                    style={[s.copyTokenBtn, { backgroundColor: primary }]}
                  >
                    <Ionicons name="copy" size={14} color="#FFF" />
                    <Text style={s.copyTokenBtnText}>Copy</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* ── Balances Bar: Balance Before (Left) & Balance After (Right) (Hidden on share if selected) ── */}
            {!hideFinancialsOnShare && (oldBalance != null || newBalance != null) && (
              <View style={s.balancesContainer}>
                <View style={s.balanceLeft}>
                  <Text style={s.balanceLabel}>Balance Before</Text>
                  <Text style={s.balanceValue}>
                    {oldBalance != null ? `₦${Number(oldBalance).toLocaleString()}` : "—"}
                  </Text>
                </View>
                <View style={s.balanceDivider} />
                <View style={s.balanceRight}>
                  <Text style={s.balanceLabel}>Balance After</Text>
                  <Text style={s.balanceValue}>
                    {newBalance != null ? `₦${Number(newBalance).toLocaleString()}` : "—"}
                  </Text>
                </View>
              </View>
            )}

            {/* ── Transaction Details (Response and Date placed here) ── */}
            <Text style={s.detailsSectionTitle}>
              Transaction Details
            </Text>

            <InfoRow
              label="To / Service"
              value={
                providerName
                  ? `${providerName} — ${service as string}`
                  : (service as string)
              }
              icon={providerLogo ? undefined : "cellular-outline"}
              logo={providerLogo}
            />

            {/* Electricity specific metadata (unit, customer name, customer address) */}
            {unit && (
              <InfoRow
                label="Units"
                value={`${unit} kWh`}
                icon="flash-outline"
              />
            )}

            {customerName && (
              <InfoRow
                label="Customer Name"
                value={customerName}
                icon="person-outline"
              />
            )}

            {customerAddress && (
              <InfoRow
                label="Customer Address"
                value={customerAddress}
                icon="location-outline"
              />
            )}

            {/* Server Response row - hide for electricity or when units/tokens are displayed */}
            {!isElectricity && (
              <InfoRow
                label="Server Response"
                value={message}
              />
            )}

            {/* Date placed here */}
            <InfoRow
              label="Transaction Date"
              value={displayDate}
            />

            <InfoRow
              label="Transaction Reference"
              value={reference as string}
              canCopy
              isLast
            />

            {/* ── Self Service Button inside the rounded card after reference ── */}
            <TouchableOpacity
              activeOpacity={0.88}
              onPress={() => setIsSelfServiceModalVisible(true)}
            >
              <LinearGradient
                colors={[primary, `${primary}E6`]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={s.selfServiceCardBtn}
              >
                <Ionicons name="construct-outline" size={18} color="#FFFFFF" />
                <Text style={s.selfServiceCardBtnText}>Self Service</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </ViewShot>

        <View style={{ paddingHorizontal: 16, paddingTop: 4, paddingBottom: 12 }}>
          <TouchableOpacity
            activeOpacity={0.85}
            onPress={handleClose}
            style={{
              height: 50,
              borderRadius: 16,
              backgroundColor: isDarkMode ? colors.surface : "#FFFFFF",
              borderWidth: 1,
              borderColor: colors.border,
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <Ionicons name="arrow-back" size={18} color={colors.textPrimary} />
            <Text style={{ fontSize: 15, fontWeight: "700", fontFamily: fonts.bold, color: colors.textPrimary }}>
              Done
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* ── Self Service Bottom Modal ── */}
      <Modal
        visible={isSelfServiceModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsSelfServiceModalVisible(false)}
      >
        <TouchableOpacity
          style={s.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsSelfServiceModalVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[s.modalSheet, { backgroundColor: colors.surface }]}
          >
            <View style={s.modalHandle} />
            <View style={s.modalHeader}>
              <Text style={s.modalTitle}>Self Service Options</Text>
              <TouchableOpacity
                style={s.modalCloseBtn}
                onPress={() => setIsSelfServiceModalVisible(false)}
              >
                <Ionicons name="close" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Option 1: Repeat Transaction */}
            <TouchableOpacity
              style={s.modalOptionCard}
              onPress={() => {
                setIsSelfServiceModalVisible(false);
                handleBuyAgain();
              }}
            >
              <LinearGradient
                colors={[`${primary}20`, `${primary}10`]}
                style={s.modalOptionIcon}
              >
                <Ionicons name="sync" size={20} color={primary} />
              </LinearGradient>
              <View style={s.modalOptionTextWrap}>
                <Text style={s.modalOptionTitle}>Repeat Transaction</Text>
                <Text style={s.modalOptionDesc}>Make this payment again</Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>

            {/* Option 2: Share Receipt */}
            <TouchableOpacity
              style={s.modalOptionCard}
              onPress={() => {
                setIsSelfServiceModalVisible(false);
                setTimeout(promptShareReceipt, 350);
              }}
            >
              <LinearGradient
                colors={[`${primary}20`, `${primary}10`]}
                style={s.modalOptionIcon}
              >
                <Ionicons name="share-social" size={20} color={primary} />
              </LinearGradient>
              <View style={s.modalOptionTextWrap}>
                <Text style={s.modalOptionTitle}>Share Receipt</Text>
                <Text style={s.modalOptionDesc}>
                  Save or send this transaction receipt
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>

            {/* Option 3: Resend (if failed) */}
            {!isSuccess && (
              <TouchableOpacity
                style={s.modalOptionCard}
                onPress={() => {
                  setIsSelfServiceModalVisible(false);
                  setTimeout(() => setIsResendModalVisible(true), 350);
                }}
              >
                <LinearGradient
                  colors={[`${primary}20`, `${primary}10`]}
                  style={s.modalOptionIcon}
                >
                  <Ionicons
                    name="refresh-circle-outline"
                    size={22}
                    color={primary}
                  />
                </LinearGradient>
                <View style={s.modalOptionTextWrap}>
                  <Text style={s.modalOptionTitle}>Resend Transaction</Text>
                  <Text style={s.modalOptionDesc}>
                    Retry this transaction now
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            )}

            {/* Option 4: View History */}
            <TouchableOpacity
              style={s.modalOptionCard}
              onPress={() => {
                setIsSelfServiceModalVisible(false);
                handleGoToHistory();
              }}
            >
              <View
                style={[
                  s.modalOptionIcon,
                  { backgroundColor: isDarkMode ? `${colors.border}80` : "#F1F5F9" },
                ]}
              >
                <Ionicons name="list" size={20} color={colors.textPrimary} />
              </View>
              <View style={s.modalOptionTextWrap}>
                <Text style={s.modalOptionTitle}>View History</Text>
                <Text style={s.modalOptionDesc}>
                  See all your past transactions
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>

            {/* Option 5: Print PINs (conditional) */}
            {isPinService && (
              <TouchableOpacity
                style={s.modalOptionCard}
                onPress={() => {
                  setIsSelfServiceModalVisible(false);
                  router.push({
                    pathname: "/pages/print-pin",
                    params: { id: `${reference}` },
                  } as any);
                }}
              >
                <LinearGradient
                  colors={[`${primary}20`, `${primary}10`]}
                  style={s.modalOptionIcon}
                >
                  <Ionicons name="print" size={20} color={primary} />
                </LinearGradient>
                <View style={s.modalOptionTextWrap}>
                  <Text style={s.modalOptionTitle}>Print PINs</Text>
                  <Text style={s.modalOptionDesc}>
                    View or download purchased PINs
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            )}

            {/* Option 6: Report Issue */}
            <TouchableOpacity
              style={s.modalOptionCard}
              onPress={() => {
                setIsSelfServiceModalVisible(false);
                const prefill = `I have an issue with this transaction:\n\nReference: ${reference}\nService: ${servicedesc || service}\nStatus: ${status}`;
                router.push({
                  pathname: "/pages/support-chat",
                  params: { prefill },
                } as any);
              }}
            >
              <View
                style={[
                  s.modalOptionIcon,
                  { backgroundColor: isDarkMode ? "rgba(239,68,68,0.15)" : "#FEF2F2" },
                ]}
              >
                <Ionicons name="warning-outline" size={20} color="#EF4444" />
              </View>
              <View style={s.modalOptionTextWrap}>
                <Text style={s.modalOptionTitle}>Report Issue</Text>
                <Text style={s.modalOptionDesc}>
                  Chat with customer support regarding this issue
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* ── Share Options Prompt Modal ── */}
      <Modal
        visible={isShareOptionsModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsShareOptionsModalVisible(false)}
      >
        <TouchableOpacity
          style={s.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsShareOptionsModalVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[s.modalSheet, { backgroundColor: colors.surface }]}
          >
            <View style={s.modalHandle} />
            <View style={s.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={s.modalTitle}>Share Receipt</Text>
                <Text
                  style={{
                    fontSize: 13,
                    fontFamily: fonts.regular,
                    color: colors.textSecondary,
                    marginTop: 3,
                  }}
                >
                  Do you want to hide your amount and balances?
                </Text>
              </View>
              <TouchableOpacity
                style={s.modalCloseBtn}
                onPress={() => setIsShareOptionsModalVisible(false)}
              >
                <Ionicons name="close" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Option A: Yes, Hide Amount & Balance */}
            <TouchableOpacity
              style={s.modalOptionCard}
              onPress={() => executeShareReceipt(true)}
            >
              <LinearGradient
                colors={[`${primary}20`, `${primary}10`]}
                style={s.modalOptionIcon}
              >
                <Ionicons name="eye-off-outline" size={22} color={primary} />
              </LinearGradient>
              <View style={s.modalOptionTextWrap}>
                <Text style={s.modalOptionTitle}>
                  Yes, Hide Amount & Balances
                </Text>
                <Text style={s.modalOptionDesc}>
                  Excludes amount and balances from the shared receipt
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>

            {/* Option B: No, Include Everything */}
            <TouchableOpacity
              style={s.modalOptionCard}
              onPress={() => executeShareReceipt(false)}
            >
              <View
                style={[
                  s.modalOptionIcon,
                  {
                    backgroundColor: isDarkMode
                      ? "rgba(16,185,129,0.15)"
                      : "#ECFDF5",
                  },
                ]}
              >
                <Ionicons name="eye-outline" size={22} color="#10B981" />
              </View>
              <View style={s.modalOptionTextWrap}>
                <Text style={s.modalOptionTitle}>
                  No, Include Everything
                </Text>
                <Text style={s.modalOptionDesc}>
                  Shares full receipt with amount and account balances
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>
          </TouchableOpacity>
        </TouchableOpacity>
      </Modal>

      {/* ── Transaction PIN Modal ── */}
      <TransactionModal
        visible={isResendModalVisible}
        onClose={() => setIsResendModalVisible(false)}
        onConfirm={handleResendTransaction}
        isLoading={isResending}
        amount={amount}
        title="Resend Transaction"
        subtitle={`Enter PIN to resend ₦${Number(amount || 0).toLocaleString()} ${service?.toString() || ""} transaction.`}
      />
    </View>
  );
}
