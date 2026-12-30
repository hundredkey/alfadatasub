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
  StyleSheet,
  Text,
  ToastAndroid,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import ViewShot from "react-native-view-shot";
import apiClient from "../../api/client";
import TransactionModal from "../../components/TransactionModal";
import { useAlertStore } from "../../store/useAlertStore";
import { useThemeStore } from "../../store/useThemeStore";
import { getProviderInfo } from "../../utils/providerLogos";

export default function TransactionDetailsScreen() {
  const router = useRouter();
  const { data } = useLocalSearchParams();
  const { getColors, isDarkMode, primary, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: "Outfit_300Light",
    regular: "Outfit_400Regular",
    medium: "Outfit_500Medium",
    semiBold: "Outfit_600SemiBold",
    bold: "Outfit_700Bold",
    extraBold: "Outfit_800ExtraBold",
  };
  const colors = getColors();
  const { showAlert } = useAlertStore();
  const [isResendModalVisible, setIsResendModalVisible] = React.useState(false);
  const [isResending, setIsResending] = React.useState(false);
  const [isSelfServiceModalVisible, setIsSelfServiceModalVisible] = useState(false);
  const [isShareOptionsModalVisible, setIsShareOptionsModalVisible] = useState(false);
  const [hideFinancialsOnShare, setHideFinancialsOnShare] = useState(false);
  const [isSharingProcessing, setIsSharingProcessing] = useState(false);
  const viewShotRef = useRef<any>(null);

  let txn: any = {};
  if (data) {
    try {
      txn = JSON.parse(data as string) || {};
    } catch (e) { }
  }

  const handleResendTransaction = async (pin: string) => {
    setIsResending(true);
    try {
      const payload = {
        pin,
        transref: txn.transref || txn.reference,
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

      router.back();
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

  const isSuccess =
    txn.tStatus === "Completed" ||
    txn.tStatus === "success" ||
    txn.status === "Completed" ||
    txn.status === "success";

  // Parse api_response_log or api_response if provided as JSON string or object
  let apiLog: Record<string, any> = {};
  const rawLog = txn.api_response_log || txn.api_response || txn.response;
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

  const serverResponse = (() => {
    const fromLog =
      apiLog.api_response ||
      apiLog.message ||
      apiLog.msg ||
      apiLog.response_description ||
      apiLog.response ||
      apiLog.description;
    if (typeof fromLog === "string" && fromLog.trim()) {
      return fromLog.trim();
    }
    if (typeof txn.api_response_log === "string" && txn.api_response_log.trim()) {
      return txn.api_response_log.trim();
    }
    if (typeof txn.api_response === "string" && txn.api_response.trim()) {
      return txn.api_response.trim();
    }
    if (typeof rawLog === "string" && rawLog.trim()) {
      return rawLog.trim();
    }
    if (txn.api_response_log && typeof txn.api_response_log === "object") {
      try {
        return JSON.stringify(txn.api_response_log);
      } catch (e) {}
    }
    return null;
  })();

  // Token resolution
  const token =
    apiLog.token ||
    apiLog.Token ||
    apiLog.CreditToken ||
    apiLog.pin ||
    apiLog.PIN ||
    apiLog.Pin ||
    txn.token ||
    txn.main_token ||
    txn.token_code ||
    null;

  // Electricity / meter details extraction
  const unit =
    apiLog.unit ||
    apiLog.units ||
    apiLog.token_uinit ||
    apiLog.token_unit ||
    apiLog.tokenAmount ||
    txn.unit ||
    txn.units ||
    null;

  const customerName =
    apiLog.name ||
    apiLog.customer_name ||
    apiLog.Customer_name ||
    apiLog.Customer_Name ||
    apiLog.customerName ||
    apiLog.customer ||
    apiLog.CustomerName ||
    txn.customer_name ||
    txn.customerName ||
    null;

  const customerAddress =
    apiLog.address ||
    apiLog.customer_address ||
    apiLog.Address ||
    apiLog.CustomerAddress ||
    txn.customer_address ||
    txn.address ||
    null;

  // Determine if this is an electricity transaction
  const serviceText = `${txn.servicedesc || ""} ${txn.servicename || ""} ${txn.type || ""} ${txn.service || ""}`.toLowerCase();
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
              const rawRef = txn.transref || txn.reference || "Receipt";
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
      } catch (error) {
        console.error("Failed to share:", error);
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

  // Extract provider info from servicedesc primarily, fallback to servicename / type
  const providerInfo = getProviderInfo(
    txn.servicedesc,
    txn.servicename,
    txn.type,
    txn.remark,
    txn.service
  );
  const providerLogo = providerInfo?.logo || null;
  const providerName = providerInfo?.name || null;

  const statusColor = isSuccess ? "#10B981" : "#EF4444";
  const statusBg = isSuccess
    ? isDarkMode ? "rgba(16,185,129,0.12)" : "#ECFDF5"
    : isDarkMode ? "rgba(239,68,68,0.12)" : "#FEF2F2";

  const isPinService =
    ((txn.servicename || txn.type || "").toLowerCase().includes("pin") ||
      (txn.servicename || txn.type || "")
        .toLowerCase()
        .includes("recharge pin")) &&
    isSuccess;

  const styles = StyleSheet.create({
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
    <View style={[styles.detailRow, isLast && styles.detailRowLast]}>
      {logo ? (
        <View style={styles.detailRowLogo}>
          <Image
            source={logo}
            style={styles.detailRowLogoImg}
            resizeMode="cover"
          />
        </View>
      ) : null}
      <View style={{ flex: 1, justifyContent: "center" }}>
        <Text style={styles.detailLabel}>{label}</Text>
        <Text style={styles.detailValue} numberOfLines={2}>
          {value || "N/A"}
        </Text>
      </View>
      {icon && !logo ? (
        <View style={[styles.actionIcon, { backgroundColor: `${primary}12` }]}>
          <Ionicons name={icon} size={16} color={primary} />
        </View>
      ) : null}
      {canCopy && (
        <TouchableOpacity
          style={[styles.actionIcon, { backgroundColor: `${primary}12` }]}
          onPress={() => copyToClipboard(value)}
        >
          <Ionicons name="copy-outline" size={16} color={primary} />
        </TouchableOpacity>
      )}
    </View>
  );

  return (
    <SafeAreaView
      style={[styles.safeArea, { backgroundColor: colors.background }]}
    >
      {/* ── Header ── */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.title}>Transaction Receipt</Text>
        <TouchableOpacity style={styles.shareBtn} onPress={promptShareReceipt}>
          <Ionicons name="share-outline" size={20} color={primary} />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        <ViewShot
          ref={viewShotRef}
          options={{ format: "png", quality: 1.0 }}
          style={[styles.viewShotWrap, { backgroundColor: colors.background }]}
        >
          <View style={styles.receiptCard}>
            {/* ── Status Badge with Provider Logo ── */}
            <View style={styles.statusBadgeWrap}>
              <View style={[styles.statusRing, { backgroundColor: statusBg }]}>
                {providerLogo ? (
                  <View style={styles.providerLogoInRing}>
                    <Image
                      source={providerLogo}
                      style={styles.providerLogoImg}
                      resizeMode="cover"
                    />
                  </View>
                ) : (
                  <View
                    style={[
                      styles.statusIconCircle,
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
              <Text style={[styles.statusText, { color: statusColor }]}>
                {isSuccess
                  ? "✓ Successful"
                  : `✕ ${txn.tStatus || txn.status || "Failed"}`}
              </Text>
            </View>

            {/* ── Amount & Main Description (Amount hidden if user chooses to hide) ── */}
            <View style={styles.amountSection}>
              {!hideFinancialsOnShare && (
                <Text style={styles.amountText}>
                  {txn.isCredit ? "+" : "-"}₦
                  {Number(txn.amount || 0).toLocaleString()}
                </Text>
              )}
              <View style={styles.mainDescBox}>
                <Text style={styles.mainDescText}>
                  {txn.servicedesc || txn.remark || txn.servicename || "Transaction"}
                </Text>
              </View>
            </View>

            {/* ── Token Display ── */}
            {token && (
              <View
                style={[
                  styles.tokenCard,
                  {
                    backgroundColor: isDarkMode
                      ? `${primary}15`
                      : `${primary}08`,
                    borderColor: `${primary}40`,
                  },
                ]}
              >
                <Text style={styles.tokenLabel}>TOKEN / PIN</Text>
                <View style={styles.tokenRow}>
                  <Text style={styles.tokenText} numberOfLines={2}>
                    {token}
                  </Text>
                  <TouchableOpacity
                    onPress={() => copyToClipboard(token)}
                    style={[styles.copyTokenBtn, { backgroundColor: primary }]}
                  >
                    <Ionicons name="copy" size={14} color="#FFF" />
                    <Text style={styles.copyTokenBtnText}>Copy</Text>
                  </TouchableOpacity>
                </View>
              </View>
            )}

            {/* ── Balances Bar: Balance Before (Left) & Balance After (Right) (Hidden on share if selected) ── */}
            {!hideFinancialsOnShare && (txn.oldbal || txn.newbal) && (
              <View style={styles.balancesContainer}>
                <View style={styles.balanceLeft}>
                  <Text style={styles.balanceLabel}>Balance Before</Text>
                  <Text style={styles.balanceValue}>
                    {txn.oldbal ? `₦${Number(txn.oldbal).toLocaleString()}` : "—"}
                  </Text>
                </View>
                <View style={styles.balanceDivider} />
                <View style={styles.balanceRight}>
                  <Text style={styles.balanceLabel}>Balance After</Text>
                  <Text style={styles.balanceValue}>
                    {txn.newbal ? `₦${Number(txn.newbal).toLocaleString()}` : "—"}
                  </Text>
                </View>
              </View>
            )}

            {/* ── Transaction Details (Response and Date placed here) ── */}
            <Text style={styles.detailsSectionTitle}>
              Transaction Details
            </Text>

            <InfoRow
              label="To / Service"
              value={
                providerName
                  ? `${providerName} — ${txn.servicename || txn.type || "Service"}`
                  : txn.servicename || txn.type || "Unknown"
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
            {!isElectricity && (serverResponse || !isSuccess) && (
              <InfoRow
                label="Server Response"
                value={
                  serverResponse ||
                  (isSuccess
                    ? "Transaction was completed successfully."
                    : "Transaction could not be completed.")
                }
              />
            )}

            {(txn.servicedesc || txn.message || txn.remark) && (
              <InfoRow
                label="Message"
                value={txn.servicedesc || txn.message || txn.remark}
              />
            )}

            {/* Date row */}
            <InfoRow
              label="Transaction Date"
              value={txn.date || "Recent"}
            />

            <InfoRow
              label="Transaction Reference"
              value={txn.transref || txn.reference || txn.tId || "N/A"}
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
                style={styles.selfServiceCardBtn}
              >
                <Ionicons name="construct-outline" size={18} color="#FFFFFF" />
                <Text style={styles.selfServiceCardBtnText}>Self Service</Text>
              </LinearGradient>
            </TouchableOpacity>
          </View>
        </ViewShot>
      </ScrollView>

      {/* ── Self Service Bottom Modal ── */}
      <Modal
        visible={isSelfServiceModalVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setIsSelfServiceModalVisible(false)}
      >
        <TouchableOpacity
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsSelfServiceModalVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.modalSheet, { backgroundColor: colors.surface }]}
          >
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Self Service Options</Text>
              <TouchableOpacity
                style={styles.modalCloseBtn}
                onPress={() => setIsSelfServiceModalVisible(false)}
              >
                <Ionicons name="close" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Option 1: Share Receipt */}
            <TouchableOpacity
              style={styles.modalOptionCard}
              onPress={() => {
                setIsSelfServiceModalVisible(false);
                setTimeout(promptShareReceipt, 350);
              }}
            >
              <LinearGradient
                colors={[`${primary}20`, `${primary}10`]}
                style={styles.modalOptionIcon}
              >
                <Ionicons name="share-social" size={20} color={primary} />
              </LinearGradient>
              <View style={styles.modalOptionTextWrap}>
                <Text style={styles.modalOptionTitle}>Share Receipt</Text>
                <Text style={styles.modalOptionDesc}>
                  Save or send this transaction receipt
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>

            {/* Option 2: Print PINs (conditional) */}
            {isPinService && (
              <TouchableOpacity
                style={styles.modalOptionCard}
                onPress={() => {
                  setIsSelfServiceModalVisible(false);
                  router.push({
                    pathname: "/pages/print-pin",
                    params: { id: `${txn.transref || txn.reference}` },
                  } as any);
                }}
              >
                <LinearGradient
                  colors={[`${primary}20`, `${primary}10`]}
                  style={styles.modalOptionIcon}
                >
                  <Ionicons name="print" size={20} color={primary} />
                </LinearGradient>
                <View style={styles.modalOptionTextWrap}>
                  <Text style={styles.modalOptionTitle}>Print PINs</Text>
                  <Text style={styles.modalOptionDesc}>
                    View or download purchased token pins
                  </Text>
                </View>
                <Ionicons
                  name="chevron-forward"
                  size={18}
                  color={colors.textSecondary}
                />
              </TouchableOpacity>
            )}

            {/* Option 3: Resend Transaction */}
            <TouchableOpacity
              style={styles.modalOptionCard}
              onPress={() => {
                setIsSelfServiceModalVisible(false);
                setTimeout(() => setIsResendModalVisible(true), 350);
              }}
            >
              <LinearGradient
                colors={[`${primary}20`, `${primary}10`]}
                style={styles.modalOptionIcon}
              >
                <Ionicons
                  name="refresh-circle-outline"
                  size={22}
                  color={primary}
                />
              </LinearGradient>
              <View style={styles.modalOptionTextWrap}>
                <Text style={styles.modalOptionTitle}>Resend Transaction</Text>
                <Text style={styles.modalOptionDesc}>
                  Retry or requery this transaction
                </Text>
              </View>
              <Ionicons
                name="chevron-forward"
                size={18}
                color={colors.textSecondary}
              />
            </TouchableOpacity>

            {/* Option 4: Report Issue */}
            <TouchableOpacity
              style={styles.modalOptionCard}
              onPress={() => {
                setIsSelfServiceModalVisible(false);
                const status = txn.tStatus || txn.status || "Unknown";
                const ref = txn.transref || txn.reference || "N/A";
                const desc = txn.servicedesc || txn.remark || "Transaction";
                const prefill = `I have an issue with this transaction:\n\nReference: ${ref}\nService: ${desc}\nStatus: ${status}`;
                router.push({
                  pathname: "/pages/support-chat",
                  params: { prefill },
                } as any);
              }}
            >
              <View
                style={[
                  styles.modalOptionIcon,
                  { backgroundColor: isDarkMode ? "rgba(239,68,68,0.15)" : "#FEF2F2" },
                ]}
              >
                <Ionicons name="warning-outline" size={20} color="#EF4444" />
              </View>
              <View style={styles.modalOptionTextWrap}>
                <Text style={styles.modalOptionTitle}>Report Issue</Text>
                <Text style={styles.modalOptionDesc}>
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
          style={styles.modalOverlay}
          activeOpacity={1}
          onPress={() => setIsShareOptionsModalVisible(false)}
        >
          <TouchableOpacity
            activeOpacity={1}
            style={[styles.modalSheet, { backgroundColor: colors.surface }]}
          >
            <View style={styles.modalHandle} />
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Share Receipt</Text>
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
                style={styles.modalCloseBtn}
                onPress={() => setIsShareOptionsModalVisible(false)}
              >
                <Ionicons name="close" size={20} color={colors.textPrimary} />
              </TouchableOpacity>
            </View>

            {/* Option A: Yes, Hide Amount & Balance */}
            <TouchableOpacity
              style={styles.modalOptionCard}
              onPress={() => executeShareReceipt(true)}
            >
              <LinearGradient
                colors={[`${primary}20`, `${primary}10`]}
                style={styles.modalOptionIcon}
              >
                <Ionicons name="eye-off-outline" size={22} color={primary} />
              </LinearGradient>
              <View style={styles.modalOptionTextWrap}>
                <Text style={styles.modalOptionTitle}>
                  Yes, Hide Amount & Balances
                </Text>
                <Text style={styles.modalOptionDesc}>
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
              style={styles.modalOptionCard}
              onPress={() => executeShareReceipt(false)}
            >
              <View
                style={[
                  styles.modalOptionIcon,
                  {
                    backgroundColor: isDarkMode
                      ? "rgba(16,185,129,0.15)"
                      : "#ECFDF5",
                  },
                ]}
              >
                <Ionicons name="eye-outline" size={22} color="#10B981" />
              </View>
              <View style={styles.modalOptionTextWrap}>
                <Text style={styles.modalOptionTitle}>
                  No, Include Everything
                </Text>
                <Text style={styles.modalOptionDesc}>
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
        amount={txn.amount || 0}
        title="Resend Transaction"
        subtitle={`Enter PIN to resend ₦${Number(txn.amount || 0).toLocaleString()} ${txn.servicename || txn.type || ""} transaction.`}
      />
    </SafeAreaView>
  );
}
