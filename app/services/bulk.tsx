import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, {
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import apiClient from "../../api/client";
import ContactPickerButton from "../../components/ContactPickerButton";
import TransactionModal from "../../components/TransactionModal";
import { useAlertStore } from "../../store/useAlertStore";
import { useAuthStore } from "../../store/useAuthStore";
import { useThemeStore } from "../../store/useThemeStore";

const { width } = Dimensions.get("window");

type Network = { id: string; name: string; color?: string; prefix?: string };
type DataType = { id: string; name: string };
type DataPlan = {
  id: string;
  plan_id: string;
  name: string;
  datasize: string;
  price: string;
  amount: string;
};

type BulkItemResult = {
  phone: string;
  status: string;
  message?: string;
  transref?: string;
};

type BulkSummary = {
  total: number;
  success: number;
  failed: number;
  pending: number;
};

type BulkResponseData = {
  status?: string;
  message?: string;
  amount?: number;
  old_balance?: number;
  new_balance?: number;
  "request-id"?: string;
  total?: number;
  summary?: BulkSummary;
  results?: BulkItemResult[];
};

const normalizePhoneToken = (raw: string): string => {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("234") && digits.length === 13) {
    return "0" + digits.slice(3);
  }
  return digits;
};

const parseBulkPhones = (input: string) => {
  const rawTokens = (input || "")
    .split(/[\s,;\n]+/)
    .map((t) => normalizePhoneToken(t.trim()))
    .filter(Boolean);

  const seen = new Set<string>();
  const unique: string[] = [];
  const duplicates: string[] = [];
  const dupSet = new Set<string>();

  for (const num of rawTokens) {
    if (seen.has(num)) {
      if (!dupSet.has(num)) {
        dupSet.add(num);
        duplicates.push(num);
      }
    } else {
      seen.add(num);
      unique.push(num);
    }
  }

  return {
    all: rawTokens,
    unique,
    duplicates,
    count: rawTokens.length,
  };
};

export default function BulkPurchaseScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const searchParams = useLocalSearchParams();
  const { primary, getColors, isDarkMode, fonts: storeFonts } =
    useThemeStore() as any;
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
  const { user, setUser } = useAuthStore();

  const initialServiceParam = String(searchParams.service || "").toLowerCase();
  const [service, setService] = useState<"Airtime" | "Data">(
    initialServiceParam === "data" ? "Data" : "Airtime",
  );
  const [network, setNetwork] = useState(
    (searchParams.network as string) || "",
  );
  const [phone, setPhone] = useState((searchParams.phone as string) || "");
  const [amount, setAmount] = useState((searchParams.amount as string) || "");
  const [dataType, setDataType] = useState(
    (searchParams.dataType as string) || "",
  );
  const [planId, setPlanId] = useState((searchParams.planId as string) || "");

  const [networks, setNetworks] = useState<Network[]>([]);
  const [dataTypes, setDataTypes] = useState<DataType[]>([]);
  const [dataPlans, setDataPlans] = useState<DataPlan[]>([]);
  const [loading, setLoading] = useState({
    nets: true,
    types: false,
    plans: false,
    submit: false,
  });

  const [showPinModal, setShowPinModal] = useState(false);
  const [bulkResultModal, setBulkResultModal] =
    useState<BulkResponseData | null>(null);

  const toggleTranslateX = useSharedValue(service === "Airtime" ? 0 : 1);

  const parsedPhones = useMemo(() => parseBulkPhones(phone), [phone]);
  const selectedPlan = useMemo(
    () => dataPlans.find((p) => p.id === planId),
    [dataPlans, planId],
  );

  const unitPrice = useMemo(() => {
    if (service === "Airtime") {
      const n = Number(amount);
      return Number.isFinite(n) && n > 0 ? n : 0;
    }
    const raw = selectedPlan?.price ?? selectedPlan?.amount ?? 0;
    const n = Number(raw);
    return Number.isFinite(n) && n > 0 ? n : 0;
  }, [service, amount, selectedPlan]);

  const totalCost = useMemo(
    () => unitPrice * parsedPhones.count,
    [unitPrice, parsedPhones.count],
  );

  const hasDuplicates = parsedPhones.duplicates.length > 0;
  const isQueuedOrder = parsedPhones.count > 5;

  useEffect(() => {
    fetchNetworks();
  }, [service]);

  useEffect(() => {
    if (service === "Data" && network) {
      fetchDataTypes();
    }
  }, [network, service]);

  useEffect(() => {
    if (service === "Data" && network && dataType) {
      fetchDataPlans();
    }
  }, [dataType, network, service]);

  useEffect(() => {
    toggleTranslateX.value = withSpring(service === "Airtime" ? 0 : 1, {
      damping: 15,
    });
  }, [service]);

  const fetchNetworks = async () => {
    setLoading((prev) => ({ ...prev, nets: true }));
    try {
      const endpoint =
        service === "Airtime" ? "/get-airtime-networks" : "/get-data-networks";
      const res = await apiClient.get(endpoint);
      const data = res.data?.data || res.data || [];
      const parsed: Network[] = Array.isArray(data)
        ? data.map((n: any) => ({
            id: n?.network || n?.id || (typeof n === "string" ? n : ""),
            name:
              n?.name ||
              n?.network ||
              (typeof n === "string" ? n : "Unknown"),
            prefix: n?.prefix || null,
          }))
        : [];
      setNetworks(parsed);
      if (parsed.length > 0) {
        const exists = parsed.some((n) => n.id === network);
        if (!network || !exists) {
          setNetwork(parsed[0].id);
        }
      }
    } catch (err) {
      console.log("Error fetching networks", err);
    } finally {
      setLoading((prev) => ({ ...prev, nets: false }));
    }
  };

  const fetchDataTypes = async () => {
    setLoading((prev) => ({ ...prev, types: true }));
    try {
      const res = await apiClient.get(`/get-data-types/${network}`);
      const data = res.data?.data || res.data || [];
      const parsed: DataType[] = Array.isArray(data)
        ? data.map((t: any) =>
            typeof t === "string"
              ? { id: t, name: t }
              : { id: t.type || t.id, name: t.name || t.type },
          )
        : [];
      setDataTypes(parsed);
      if (parsed.length > 0) {
        const exists = parsed.some((t) => t.id === dataType);
        if (!dataType || !exists) {
          setDataType(parsed[0].id);
        }
      } else {
        setDataType("");
        setDataPlans([]);
        setPlanId("");
      }
    } catch {
      setDataTypes([]);
      setDataType("");
      setDataPlans([]);
      setPlanId("");
    } finally {
      setLoading((prev) => ({ ...prev, types: false }));
    }
  };

  const fetchDataPlans = async () => {
    setLoading((prev) => ({ ...prev, plans: true }));
    try {
      const res = await apiClient.get(`/get-data-plans/${network}/${dataType}`);
      const data = res.data?.data || res.data || [];
      const parsed: DataPlan[] = Array.isArray(data)
        ? data.map((p: any) => ({
            id: p.id?.toString() || p.plan_id?.toString(),
            plan_id: p.plan_id?.toString() || p.id?.toString(),
            name: p.name || p.datasize || "Plan",
            datasize: p.datasize || p.name || "Plan",
            price: String(p.price ?? p.amount ?? "0"),
            amount: String(p.amount ?? p.price ?? "0"),
          }))
        : [];
      setDataPlans(parsed);
      if (parsed.length > 0) {
        const exists = parsed.some((p) => p.id === planId);
        if (!planId || !exists) {
          setPlanId(parsed[0].id);
        }
      } else {
        setPlanId("");
      }
    } catch {
      setDataPlans([]);
      setPlanId("");
    } finally {
      setLoading((prev) => ({ ...prev, plans: false }));
    }
  };

  const refreshWalletSilently = async (newBalance?: number | string | null) => {
    if (
      newBalance !== undefined &&
      newBalance !== null &&
      String(newBalance).trim() !== "" &&
      user
    ) {
      setUser({ ...user, wallet: String(newBalance) });
      return;
    }
    try {
      const res = await apiClient.get("/get-user");
      const freshUser = res.data?.user || res.data?.data || res.data;
      if (freshUser && typeof freshUser === "object") {
        setUser(freshUser);
      }
    } catch {
      // ignore silent refresh errors
    }
  };

  const resetFormAfterSubmit = () => {
    setPhone("");
    if (service === "Airtime") {
      setAmount("");
    } else {
      setPlanId("");
    }
  };

  const handleRemoveDuplicates = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    setPhone(parsedPhones.unique.join("\n"));
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

    if (parsedPhones.count === 0) {
      showAlert({
        title: "Recipients Required",
        message: "Please enter at least one valid phone number.",
        type: "warning",
      });
      return;
    }

    if (hasDuplicates) {
      showAlert({
        title: "Duplicate Phone Numbers",
        message: `Duplicate phone numbers are not allowed (${parsedPhones.duplicates.join(", ")}). Please remove duplicates before continuing.`,
        type: "warning",
      });
      return;
    }

    if (!network) {
      showAlert({
        title: "Select Network",
        message: "Please select a network provider.",
        type: "warning",
      });
      return;
    }

    if (service === "Airtime" && unitPrice < 50) {
      showAlert({
        title: "Invalid Amount",
        message: "Minimum airtime amount per recipient is ₦50.",
        type: "warning",
      });
      return;
    }

    if (service === "Data" && !selectedPlan) {
      showAlert({
        title: "Select Plan",
        message: "Please select a data plan.",
        type: "warning",
      });
      return;
    }

    setShowPinModal(true);
  };

  const handleSubmit = async (
    pinValue: string,
    onResult?: (success: boolean, message?: string) => void,
  ) => {
    if (!pinValue) {
      showAlert({
        title: "PIN Required",
        message: "Please enter your Transaction PIN.",
        type: "warning",
      });
      return;
    }

    const phonesJoined = parsedPhones.all.join(",");

    setLoading((prev) => ({ ...prev, submit: true }));
    try {
      const payload: Record<string, any> = {
        sType: "bulk",
        service, // Capitalized "Airtime" or "Data"
        network,
        amount: unitPrice,
        phone: phonesJoined,
        bulkPhones: phonesJoined,
        pin: pinValue,
      };

      if (service === "Airtime") {
        payload.type = "VTU";
      } else {
        const numericPlan = Number(selectedPlan?.plan_id || planId);
        const resolvedPlanId =
          Number.isFinite(numericPlan) && numericPlan > 0
            ? numericPlan
            : selectedPlan?.plan_id || planId;
        payload.type = dataType;
        payload.datatype = dataType;
        payload.plan = resolvedPlanId;
        payload.plan_id = resolvedPlanId;
      }

      const response = await apiClient.post("/bulk/purchase", payload);
      const data: BulkResponseData = response.data || {};
      const topStatus = String(data.status || "").toLowerCase();

      setLoading((prev) => ({ ...prev, submit: false }));

      // Mode A: Immediate Bulk Result (1-5 numbers, has results[] array)
      if (Array.isArray(data.results) && data.results.length > 0) {
        onResult?.(true, data.message);
        setShowPinModal(false);
        refreshWalletSilently(data.new_balance);
        resetFormAfterSubmit();

        // Compute fallback summary if backend omitted summary object
        const computedSummary: BulkSummary = data.summary || {
          total: data.results.length,
          success: data.results.filter(
            (r) => String(r.status || "").toLowerCase() === "success",
          ).length,
          failed: data.results.filter(
            (r) =>
              String(r.status || "").toLowerCase() === "failed" ||
              String(r.status || "").toLowerCase() === "fail",
          ).length,
          pending: data.results.filter((r) => {
            const s = String(r.status || "").toLowerCase();
            return s === "pending" || s === "in_progress";
          }).length,
        };

        setBulkResultModal({
          ...data,
          summary: computedSummary,
        });

        const alertType: "success" | "error" | "warning" =
          topStatus === "success"
            ? "success"
            : topStatus === "fail" || topStatus === "error"
              ? "error"
              : "warning";

        if (data.message) {
          showAlert({
            title:
              topStatus === "success"
                ? "Bulk Purchase Successful"
                : topStatus === "fail"
                  ? "Bulk Purchase Failed"
                  : "Bulk Purchase Processed",
            message: data.message,
            type: alertType,
          });
        }
        return;
      }

      // Mode B: No results[] array — either Error/Fail or Queued (202 Accepted)
      if (topStatus === "error" || topStatus === "fail") {
        const errMsg =
          data.message || "Bulk purchase could not be processed.";
        onResult?.(false, errMsg);
        setShowPinModal(false);
        showAlert({
          title: "Purchase Failed",
          message: errMsg,
          type: "error",
        });
        return;
      }

      // 202 Accepted / Queued background order
      onResult?.(true, data.message);
      setShowPinModal(false);
      refreshWalletSilently(data.new_balance);
      resetFormAfterSubmit();

      showAlert({
        title: "Bulk Order Queued",
        message:
          data.message ||
          "Your bulk order has been queued and will be processed shortly.",
        type: "success",
      });

      router.push("/(tabs)/transactions");
    } catch (err: any) {
      setLoading((prev) => ({ ...prev, submit: false }));
      const errorData = err?.response?.data || {};
      const msg =
        errorData.message || "An error occurred during bulk purchase.";
      onResult?.(false, msg);
      setShowPinModal(false);
      showAlert({
        title: "Purchase Failed",
        message: msg,
        type: "error",
      });
    }
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    router.back();
  };

  const isFormValid =
    parsedPhones.count > 0 &&
    !hasDuplicates &&
    !!network &&
    (service === "Airtime" ? unitPrice >= 50 : !!selectedPlan);

  const getNetworkLogo = (netId: string) => {
    const lower = netId.toLowerCase();
    if (lower.includes("mtn"))
      return require("../../assets/images/networks/mtn.png");
    if (lower.includes("glo"))
      return require("../../assets/images/networks/glo.png");
    if (lower.includes("airtel"))
      return require("../../assets/images/networks/airtel.png");
    if (lower.includes("9mobile"))
      return require("../../assets/images/networks/9mobile.png");
    return null;
  };

  const animatedToggleIndicator = useAnimatedStyle(() => {
    return {
      transform: [{ translateX: toggleTranslateX.value * ((width - 48) / 2) }],
    };
  });

  const getItemBadgeStyle = (statusRaw: string) => {
    const s = String(statusRaw || "").toLowerCase();
    if (s === "success" || s === "successful" || s === "completed") {
      return { bg: "#10B98118", text: "#10B981", label: "Success" };
    }
    if (s === "in_progress" || s === "processing") {
      return { bg: "#3B82F618", text: "#3B82F6", label: "In Progress" };
    }
    if (s === "pending") {
      return { bg: "#F59E0B18", text: "#F59E0B", label: "Pending" };
    }
    return { bg: "#EF444418", text: "#EF4444", label: "Failed" };
  };

  const getTopStatusMeta = (statusRaw?: string) => {
    const s = String(statusRaw || "").toLowerCase();
    if (s === "success") {
      return {
        color: "#10B981",
        bg: "#10B98115",
        icon: "checkmark-circle" as const,
        title: "Bulk Purchase Completed",
      };
    }
    if (s === "fail" || s === "error") {
      return {
        color: "#EF4444",
        bg: "#EF444415",
        icon: "close-circle" as const,
        title: "Bulk Purchase Failed",
      };
    }
    if (s === "pending") {
      return {
        color: "#F59E0B",
        bg: "#F59E0B15",
        icon: "time" as const,
        title: "Bulk Purchase Pending",
      };
    }
    return {
      color: "#F59E0B",
      bg: "#F59E0B15",
      icon: "alert-circle" as const,
      title: "Partial Bulk Result",
    };
  };

  const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      paddingHorizontal: 20,
      paddingVertical: 16,
      paddingTop: Platform.OS === "ios" ? 60 : 40,
    },
    backBtn: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
    },
    headerTitleContainer: { flex: 1, marginLeft: 16 },
    headerTitle: {
      fontSize: 20,
      fontWeight: "900",
      letterSpacing: -0.5,
      fontFamily: fonts.bold,
    },
    headerSubtitle: {
      fontSize: 13,
      fontWeight: "600",
      marginTop: 2,
      fontFamily: fonts.regular,
    },
    historyBtn: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
    },
    scrollContent: { padding: 20, paddingBottom: 100 },
    toggleContainer: {
      flexDirection: "row",
      padding: 4,
      borderRadius: 20,
      marginBottom: 24,
      position: "relative",
    },
    toggleIndicator: { height: "100%", borderRadius: 16, position: "absolute" },
    toggleBtn: {
      flex: 1,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 14,
      gap: 8,
      zIndex: 1,
    },
    toggleText: { fontSize: 14, fontWeight: "800", fontFamily: fonts.bold },
    sectionCard: {
      borderRadius: 24,
      borderWidth: 1,
      padding: 20,
      marginBottom: 20,
      elevation: 2,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.05,
      shadowRadius: 12,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 16,
    },
    sectionHeaderLeft: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },
    sectionIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
    },
    sectionLabel: { fontSize: 16, fontWeight: "800", fontFamily: fonts.bold },
    countBadge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 12,
    },
    countBadgeText: {
      fontSize: 12,
      fontWeight: "700",
      fontFamily: fonts.semiBold,
    },
    inputWrapper: { borderRadius: 18, padding: 14, position: "relative" },
    textArea: {
      fontSize: 15,
      fontWeight: "600",
      minHeight: 100,
      textAlignVertical: "top",
      paddingRight: 44,
      fontFamily: fonts.medium,
    },
    contactIconBtn: {
      position: "absolute",
      right: 10,
      bottom: 10,
      width: 40,
      height: 40,
      justifyContent: "center",
      alignItems: "center",
    },
    warningBanner: {
      marginTop: 12,
      padding: 12,
      borderRadius: 14,
      backgroundColor: "#EF444412",
      borderWidth: 1,
      borderColor: "#EF444435",
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 10,
    },
    warningText: {
      flex: 1,
      fontSize: 12,
      color: "#EF4444",
      fontWeight: "600",
      lineHeight: 18,
      fontFamily: fonts.medium,
    },
    dedupeBtn: {
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 10,
      backgroundColor: "#EF4444",
    },
    dedupeBtnText: {
      color: "#FFF",
      fontSize: 11,
      fontWeight: "700",
      fontFamily: fonts.bold,
    },
    queueNoteBanner: {
      marginTop: 12,
      padding: 12,
      borderRadius: 14,
      backgroundColor: "#3B82F612",
      borderWidth: 1,
      borderColor: "#3B82F630",
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    queueNoteText: {
      flex: 1,
      fontSize: 12,
      color: "#3B82F6",
      fontWeight: "600",
      lineHeight: 18,
      fontFamily: fonts.medium,
    },
    configGroup: { marginBottom: 18 },
    configLabel: {
      fontSize: 12,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 1,
      marginBottom: 12,
      marginLeft: 4,
      fontFamily: fonts.semiBold,
    },
    divider: { height: 1, marginVertical: 12, opacity: 0.5 },
    networkScroll: { gap: 12, paddingRight: 10 },
    netChip: {
      flexDirection: "row",
      alignItems: "center",
      paddingHorizontal: 16,
      paddingVertical: 10,
      borderRadius: 18,
      borderWidth: 1,
      gap: 10,
    },
    netLogo: { width: 28, height: 28, borderRadius: 8 },
    netName: { fontSize: 14, fontWeight: "700", fontFamily: fonts.bold },
    amtInput: {
      flexDirection: "row",
      alignItems: "center",
      height: 60,
      borderRadius: 18,
      paddingHorizontal: 18,
      borderWidth: 1,
    },
    currency: { fontSize: 22, fontWeight: "900", marginRight: 10 },
    flexInput: {
      flex: 1,
      fontSize: 20,
      fontWeight: "800",
      fontFamily: fonts.bold,
    },
    typeScroll: { gap: 10, paddingBottom: 4 },
    typeTab: {
      paddingHorizontal: 18,
      paddingVertical: 10,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: "transparent",
    },
    typeTabText: { fontSize: 13, fontWeight: "700", fontFamily: fonts.bold },
    planGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "flex-start",
      gap: 10,
    },
    planCard: {
      width: "31%",
      borderRadius: 18,
      borderWidth: 1.5,
      padding: 12,
      alignItems: "center",
      position: "relative",
      marginBottom: 4,
    },
    planSize: {
      fontSize: 13,
      fontWeight: "800",
      marginBottom: 4,
      textAlign: "center",
      fontFamily: fonts.bold,
    },
    planPrice: { fontSize: 11, fontWeight: "700", fontFamily: fonts.semiBold },
    planDot: {
      position: "absolute",
      top: 8,
      right: 8,
      width: 6,
      height: 6,
      borderRadius: 3,
    },
    summaryBox: {
      padding: 18,
      borderRadius: 20,
      borderWidth: 1,
      marginBottom: 20,
      gap: 8,
    },
    summaryHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    summaryHeaderLeft: { flexDirection: "row", alignItems: "center", gap: 8 },
    summaryTitle: { fontSize: 15, fontWeight: "800", fontFamily: fonts.bold },
    summaryTotal: { fontSize: 18, fontWeight: "900", fontFamily: fonts.bold },
    summaryText: {
      fontSize: 13,
      fontWeight: "600",
      lineHeight: 20,
      fontFamily: fonts.medium,
    },
    primaryBtn: {
      height: 56,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      elevation: 1,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
    },
    primaryBtnText: {
      color: "#FFF",
      fontSize: 16,
      fontWeight: "800",
      fontFamily: fonts.bold,
    },
    // Bulk Results Modal
    modalOverlay: {
      flex: 1,
      backgroundColor: "rgba(0,0,0,0.6)",
      justifyContent: "flex-end",
    },
    resultSheet: {
      borderTopLeftRadius: 28,
      borderTopRightRadius: 28,
      paddingTop: 12,
      paddingHorizontal: 20,
      maxHeight: "88%",
    },
    sheetHandle: {
      width: 44,
      height: 4,
      borderRadius: 2,
      alignSelf: "center",
      marginBottom: 16,
    },
    resultHeader: {
      alignItems: "center",
      marginBottom: 16,
    },
    resultIconBadge: {
      width: 60,
      height: 60,
      borderRadius: 30,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 10,
    },
    resultTitle: {
      fontSize: 19,
      fontWeight: "800",
      textAlign: "center",
      fontFamily: fonts.bold,
    },
    resultMessage: {
      fontSize: 13,
      textAlign: "center",
      marginTop: 6,
      lineHeight: 19,
      fontFamily: fonts.regular,
    },
    summaryStatsRow: {
      flexDirection: "row",
      gap: 8,
      marginBottom: 16,
    },
    statCard: {
      flex: 1,
      borderRadius: 14,
      paddingVertical: 10,
      paddingHorizontal: 6,
      alignItems: "center",
      borderWidth: 1,
    },
    statValue: {
      fontSize: 17,
      fontWeight: "900",
      fontFamily: fonts.bold,
    },
    statLabel: {
      fontSize: 11,
      fontWeight: "600",
      marginTop: 2,
      fontFamily: fonts.medium,
    },
    resultsListTitle: {
      fontSize: 12,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 0.8,
      marginBottom: 10,
      fontFamily: fonts.semiBold,
    },
    resultsList: {
      maxHeight: 280,
      marginBottom: 16,
    },
    resultRow: {
      borderRadius: 14,
      borderWidth: 1,
      padding: 12,
      marginBottom: 8,
    },
    resultRowTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 4,
    },
    resultPhone: {
      fontSize: 15,
      fontWeight: "800",
      fontFamily: fonts.bold,
    },
    statusPill: {
      paddingHorizontal: 10,
      paddingVertical: 3,
      borderRadius: 10,
    },
    statusPillText: {
      fontSize: 11,
      fontWeight: "800",
      fontFamily: fonts.bold,
    },
    resultRowMsg: {
      fontSize: 12,
      lineHeight: 17,
      fontFamily: fonts.regular,
    },
    resultActions: {
      flexDirection: "row",
      gap: 12,
      paddingTop: 6,
    },
    secondaryActionBtn: {
      flex: 1,
      height: 50,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
    },
    secondaryActionText: {
      fontSize: 14,
      fontWeight: "700",
      fontFamily: fonts.bold,
    },
    primaryActionBtn: {
      flex: 1,
      height: 50,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
    },
    primaryActionText: {
      color: "#FFF",
      fontSize: 14,
      fontWeight: "700",
      fontFamily: fonts.bold,
    },
  });

  const modalDetails = useMemo(() => {
    const items: { label: string; value?: string | number | null }[] = [
      { label: "Service", value: `Bulk ${service}` },
      { label: "Network", value: network },
    ];
    if (service === "Data") {
      items.push({ label: "Data Type", value: dataType });
      items.push({
        label: "Plan",
        value: selectedPlan?.datasize || selectedPlan?.name || planId,
      });
    } else {
      items.push({ label: "Type", value: "VTU" });
    }
    items.push({
      label: "Recipients",
      value: `${parsedPhones.count} ${parsedPhones.count === 1 ? "number" : "numbers"}`,
    });
    items.push({
      label: "Unit Price",
      value: `₦${unitPrice.toLocaleString()}`,
    });
    items.push({
      label: "Total Cost",
      value: `₦${totalCost.toLocaleString()}`,
    });
    return items;
  }, [
    service,
    network,
    dataType,
    selectedPlan,
    planId,
    parsedPhones.count,
    unitPrice,
    totalCost,
  ]);

  const topMeta = getTopStatusMeta(bulkResultModal?.status);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <LinearGradient
        colors={isDarkMode ? ["#020617", "#0f172a"] : ["#F8FAFC", "#EFF6FF"]}
        style={StyleSheet.absoluteFill}
      />

      <View style={styles.header}>
        <TouchableOpacity
          onPress={handleBack}
          style={[styles.backBtn, { backgroundColor: colors.inputBg }]}
        >
          <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
        </TouchableOpacity>
        <View style={styles.headerTitleContainer}>
          <Text style={[styles.headerTitle, { color: colors.textPrimary }]}>
            Bulk Purchase
          </Text>
          <Text
            style={[styles.headerSubtitle, { color: colors.textSecondary }]}
          >
            Send to multiple recipients
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.historyBtn, { backgroundColor: "#10B98115" }]}
          onPress={() => router.push("/(tabs)/transactions")}
        >
          <Ionicons name="time-outline" size={20} color="#10B981" />
        </TouchableOpacity>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        <Animated.View entering={FadeInDown.duration(500).springify()}>
          <View
            style={[
              styles.toggleContainer,
              { backgroundColor: colors.inputBg },
            ]}
          >
            <Animated.View
              style={[
                styles.toggleIndicator,
                { backgroundColor: primary, width: "48%", margin: 4 },
                animatedToggleIndicator,
              ]}
            />
            <TouchableOpacity
              style={styles.toggleBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setService("Airtime");
              }}
            >
              <Ionicons
                name="phone-portrait"
                size={18}
                color={service === "Airtime" ? "#FFF" : colors.textSecondary}
              />
              <Text
                style={[
                  styles.toggleText,
                  {
                    color:
                      service === "Airtime" ? "#FFF" : colors.textSecondary,
                  },
                ]}
              >
                Airtime
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.toggleBtn}
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setService("Data");
              }}
            >
              <Ionicons
                name="wifi"
                size={18}
                color={service === "Data" ? "#FFF" : colors.textSecondary}
              />
              <Text
                style={[
                  styles.toggleText,
                  {
                    color: service === "Data" ? "#FFF" : colors.textSecondary,
                  },
                ]}
              >
                Data
              </Text>
            </TouchableOpacity>
          </View>

          <Animated.View
            entering={FadeInDown.delay(80).duration(500)}
            style={[
              styles.sectionCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderLeft}>
                <View
                  style={[
                    styles.sectionIcon,
                    { backgroundColor: primary + "15" },
                  ]}
                >
                  <Ionicons name="people" size={20} color={primary} />
                </View>
                <Text
                  style={[styles.sectionLabel, { color: colors.textPrimary }]}
                >
                  Recipient Numbers
                </Text>
              </View>
              {parsedPhones.count > 0 && (
                <View
                  style={[
                    styles.countBadge,
                    {
                      backgroundColor: hasDuplicates
                        ? "#EF444418"
                        : primary + "15",
                    },
                  ]}
                >
                  <Text
                    style={[
                      styles.countBadgeText,
                      { color: hasDuplicates ? "#EF4444" : primary },
                    ]}
                  >
                    {parsedPhones.count}{" "}
                    {parsedPhones.count === 1 ? "number" : "numbers"}
                  </Text>
                </View>
              )}
            </View>

            <View
              style={[
                styles.inputWrapper,
                { backgroundColor: colors.inputBg },
              ]}
            >
              <TextInput
                style={[styles.textArea, { color: colors.textPrimary }]}
                placeholder="Enter numbers (comma, space, or newline separated)"
                placeholderTextColor={colors.textSecondary}
                multiline
                numberOfLines={4}
                value={phone}
                onChangeText={setPhone}
                keyboardType="phone-pad"
              />
              <View style={styles.contactIconBtn}>
                <ContactPickerButton
                  onSelect={(n) =>
                    setPhone((prev) => (prev ? prev + "\n" + n : n))
                  }
                  color={primary}
                />
              </View>
            </View>

            <Text
              style={{
                fontSize: 11,
                color: colors.textSecondary,
                marginTop: 8,
                fontStyle: "italic",
                fontFamily: fonts.regular,
              }}
            >
              Tip: Separate multiple numbers with commas, spaces, or new lines.
            </Text>

            {hasDuplicates && (
              <View style={styles.warningBanner}>
                <Ionicons name="warning" size={18} color="#EF4444" />
                <Text style={styles.warningText}>
                  Duplicate numbers detected ({parsedPhones.duplicates.join(", ")}
                  ). Duplicates are not allowed.
                </Text>
                <TouchableOpacity
                  style={styles.dedupeBtn}
                  onPress={handleRemoveDuplicates}
                >
                  <Text style={styles.dedupeBtnText}>Remove</Text>
                </TouchableOpacity>
              </View>
            )}

            {isQueuedOrder && !hasDuplicates && (
              <View style={styles.queueNoteBanner}>
                <Ionicons
                  name="information-circle"
                  size={18}
                  color="#3B82F6"
                />
                <Text style={styles.queueNoteText}>
                  Orders with more than 5 numbers are processed in the
                  background.
                </Text>
              </View>
            )}
          </Animated.View>

          <Animated.View
            entering={FadeInDown.delay(160).duration(500)}
            style={[
              styles.sectionCard,
              { backgroundColor: colors.surface, borderColor: colors.border },
            ]}
          >
            <View style={styles.sectionHeader}>
              <View style={styles.sectionHeaderLeft}>
                <View
                  style={[
                    styles.sectionIcon,
                    { backgroundColor: primary + "15" },
                  ]}
                >
                  <Ionicons name="options" size={20} color={primary} />
                </View>
                <Text
                  style={[styles.sectionLabel, { color: colors.textPrimary }]}
                >
                  Configuration
                </Text>
              </View>
            </View>

            <View style={styles.configGroup}>
              <Text
                style={[styles.configLabel, { color: colors.textSecondary }]}
              >
                Network Provider
              </Text>
              {loading.nets ? (
                <ActivityIndicator color={primary} />
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.networkScroll}
                >
                  {networks.map((net) => (
                    <TouchableOpacity
                      key={net.id}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setNetwork(net.id);
                        setDataType("");
                        setPlanId("");
                      }}
                      style={[
                        styles.netChip,
                        {
                          backgroundColor: colors.inputBg,
                          borderColor: colors.border,
                        },
                        network === net.id && {
                          borderColor: primary,
                          backgroundColor: primary + "10",
                        },
                      ]}
                    >
                      {getNetworkLogo(net.id) && (
                        <Image
                          source={getNetworkLogo(net.id)}
                          style={styles.netLogo}
                        />
                      )}
                      <Text
                        style={[
                          styles.netName,
                          {
                            color:
                              network === net.id
                                ? primary
                                : colors.textPrimary,
                          },
                        ]}
                      >
                        {net.name}
                      </Text>
                      {network === net.id && (
                        <Ionicons
                          name="checkmark-circle"
                          size={14}
                          color={primary}
                        />
                      )}
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              )}
            </View>

            <View
              style={[styles.divider, { backgroundColor: colors.border }]}
            />

            {service === "Airtime" ? (
              <View style={styles.configGroup}>
                <Text
                  style={[styles.configLabel, { color: colors.textSecondary }]}
                >
                  Amount per Recipient
                </Text>
                <View
                  style={[
                    styles.amtInput,
                    {
                      backgroundColor: colors.inputBg,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text style={[styles.currency, { color: primary }]}>₦</Text>
                  <TextInput
                    style={[styles.flexInput, { color: colors.textPrimary }]}
                    placeholder="0.00"
                    placeholderTextColor={colors.textSecondary}
                    keyboardType="numeric"
                    value={amount}
                    onChangeText={setAmount}
                  />
                </View>
              </View>
            ) : (
              <>
                <View style={styles.configGroup}>
                  <Text
                    style={[
                      styles.configLabel,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Data Type
                  </Text>
                  {loading.types ? (
                    <ActivityIndicator color={primary} />
                  ) : (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      contentContainerStyle={styles.typeScroll}
                    >
                      {dataTypes.map((t) => (
                        <TouchableOpacity
                          key={t.id}
                          onPress={() => {
                            Haptics.impactAsync(
                              Haptics.ImpactFeedbackStyle.Light,
                            );
                            setDataType(t.id);
                            setPlanId("");
                          }}
                          style={[
                            styles.typeTab,
                            { backgroundColor: colors.inputBg },
                            dataType === t.id && {
                              borderColor: primary,
                              backgroundColor: primary + "12",
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.typeTabText,
                              {
                                color:
                                  dataType === t.id
                                    ? primary
                                    : colors.textSecondary,
                              },
                            ]}
                          >
                            {t.name}
                          </Text>
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  )}
                </View>

                <View style={styles.configGroup}>
                  <Text
                    style={[
                      styles.configLabel,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Select Data Plan
                  </Text>
                  {loading.plans ? (
                    <ActivityIndicator size="small" color={primary} />
                  ) : (
                    <View style={styles.planGrid}>
                      {dataPlans.map((p) => (
                        <TouchableOpacity
                          key={p.id}
                          onPress={() => {
                            Haptics.impactAsync(
                              Haptics.ImpactFeedbackStyle.Light,
                            );
                            setPlanId(p.id);
                          }}
                          style={[
                            styles.planCard,
                            {
                              backgroundColor: colors.inputBg,
                              borderColor: colors.border,
                            },
                            planId === p.id && {
                              borderColor: primary,
                              backgroundColor: primary + "08",
                            },
                          ]}
                        >
                          <Text
                            style={[
                              styles.planSize,
                              { color: colors.textPrimary },
                            ]}
                          >
                            {p.datasize}
                          </Text>
                          <Text style={[styles.planPrice, { color: primary }]}>
                            ₦{Number(p.price || 0).toLocaleString()}
                          </Text>
                          {planId === p.id && (
                            <View
                              style={[
                                styles.planDot,
                                { backgroundColor: primary },
                              ]}
                            />
                          )}
                        </TouchableOpacity>
                      ))}
                    </View>
                  )}
                </View>
              </>
            )}
          </Animated.View>

          {isFormValid && (
            <Animated.View
              entering={FadeInDown.duration(400)}
              style={[
                styles.summaryBox,
                { backgroundColor: "#10B98108", borderColor: "#10B98125" },
              ]}
            >
              <View style={styles.summaryHeader}>
                <View style={styles.summaryHeaderLeft}>
                  <Ionicons name="receipt-outline" size={20} color="#10B981" />
                  <Text style={[styles.summaryTitle, { color: "#10B981" }]}>
                    Bulk Order Summary
                  </Text>
                </View>
                <Text style={[styles.summaryTotal, { color: primary }]}>
                  ₦{totalCost.toLocaleString()}
                </Text>
              </View>
              <Text style={[styles.summaryText, { color: colors.textPrimary }]}>
                {service === "Airtime"
                  ? `₦${unitPrice.toLocaleString()} ${network} Airtime`
                  : `${network} ${selectedPlan?.datasize || "Data"} (₦${unitPrice.toLocaleString()})`}{" "}
                × {parsedPhones.count}{" "}
                {parsedPhones.count === 1 ? "recipient" : "recipients"}
                {isQueuedOrder
                  ? " — will be queued for background processing."
                  : " — will be processed immediately."}
              </Text>
            </Animated.View>
          )}

          <TouchableOpacity
            style={[
              styles.primaryBtn,
              { backgroundColor: primary },
              !isFormValid && { opacity: 0.5 },
            ]}
            onPress={handleContinue}
            disabled={!isFormValid || loading.submit}
          >
            <Text style={styles.primaryBtnText}>
              {isFormValid
                ? `Continue • ₦${totalCost.toLocaleString()}`
                : "Continue"}
            </Text>
            <Ionicons name="arrow-forward" size={18} color="#FFF" />
          </TouchableOpacity>
        </Animated.View>
      </ScrollView>

      <TransactionModal
        visible={showPinModal}
        onClose={() => !loading.submit && setShowPinModal(false)}
        onConfirm={handleSubmit}
        isLoading={loading.submit}
        amount={totalCost}
        title={`Confirm Bulk ${service}`}
        subtitle={`${parsedPhones.count} ${parsedPhones.count === 1 ? "recipient" : "recipients"} × ₦${unitPrice.toLocaleString()}`}
        note={
          isQueuedOrder
            ? "Orders with more than 5 numbers are processed in the background."
            : undefined
        }
        details={modalDetails}
      />

      {/* Immediate Bulk Results Modal (1-5 numbers) */}
      <Modal
        visible={!!bulkResultModal}
        transparent
        animationType="slide"
        onRequestClose={() => setBulkResultModal(null)}
      >
        <View style={styles.modalOverlay}>
          <View
            style={[
              styles.resultSheet,
              {
                backgroundColor: colors.surface,
                paddingBottom: Math.max(insets.bottom, 20) + 8,
              },
            ]}
          >
            <View
              style={[styles.sheetHandle, { backgroundColor: colors.border }]}
            />

            <View style={styles.resultHeader}>
              <View
                style={[
                  styles.resultIconBadge,
                  { backgroundColor: topMeta.bg },
                ]}
              >
                <Ionicons
                  name={topMeta.icon}
                  size={34}
                  color={topMeta.color}
                />
              </View>
              <Text
                style={[styles.resultTitle, { color: colors.textPrimary }]}
              >
                {topMeta.title}
              </Text>
              {!!bulkResultModal?.message && (
                <Text
                  style={[
                    styles.resultMessage,
                    { color: colors.textSecondary },
                  ]}
                >
                  {bulkResultModal.message}
                </Text>
              )}
            </View>

            {bulkResultModal?.summary && (
              <View style={styles.summaryStatsRow}>
                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: colors.inputBg,
                      borderColor: colors.border,
                    },
                  ]}
                >
                  <Text
                    style={[styles.statValue, { color: colors.textPrimary }]}
                  >
                    {bulkResultModal.summary.total}
                  </Text>
                  <Text
                    style={[styles.statLabel, { color: colors.textSecondary }]}
                  >
                    Total
                  </Text>
                </View>
                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: "#10B98112",
                      borderColor: "#10B98130",
                    },
                  ]}
                >
                  <Text style={[styles.statValue, { color: "#10B981" }]}>
                    {bulkResultModal.summary.success}
                  </Text>
                  <Text style={[styles.statLabel, { color: "#10B981" }]}>
                    Success
                  </Text>
                </View>
                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: "#F59E0B12",
                      borderColor: "#F59E0B30",
                    },
                  ]}
                >
                  <Text style={[styles.statValue, { color: "#F59E0B" }]}>
                    {bulkResultModal.summary.pending}
                  </Text>
                  <Text style={[styles.statLabel, { color: "#F59E0B" }]}>
                    Pending
                  </Text>
                </View>
                <View
                  style={[
                    styles.statCard,
                    {
                      backgroundColor: "#EF444412",
                      borderColor: "#EF444430",
                    },
                  ]}
                >
                  <Text style={[styles.statValue, { color: "#EF4444" }]}>
                    {bulkResultModal.summary.failed}
                  </Text>
                  <Text style={[styles.statLabel, { color: "#EF4444" }]}>
                    Failed
                  </Text>
                </View>
              </View>
            )}

            <Text
              style={[
                styles.resultsListTitle,
                { color: colors.textSecondary },
              ]}
            >
              Recipient Breakdown
            </Text>

            <ScrollView
              style={styles.resultsList}
              showsVerticalScrollIndicator={false}
            >
              {(bulkResultModal?.results || []).map((item, idx) => {
                const badge = getItemBadgeStyle(item.status);
                return (
                  <View
                    key={`${item.phone}-${idx}`}
                    style={[
                      styles.resultRow,
                      {
                        backgroundColor: colors.inputBg,
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.resultRowTop}>
                      <Text
                        style={[
                          styles.resultPhone,
                          { color: colors.textPrimary },
                        ]}
                      >
                        {item.phone}
                      </Text>
                      <View
                        style={[
                          styles.statusPill,
                          { backgroundColor: badge.bg },
                        ]}
                      >
                        <Text
                          style={[
                            styles.statusPillText,
                            { color: badge.text },
                          ]}
                        >
                          {badge.label}
                        </Text>
                      </View>
                    </View>
                    {!!item.message && (
                      <Text
                        style={[
                          styles.resultRowMsg,
                          { color: colors.textSecondary },
                        ]}
                      >
                        {item.message}
                      </Text>
                    )}
                  </View>
                );
              })}
            </ScrollView>

            <View style={styles.resultActions}>
              <TouchableOpacity
                style={[
                  styles.secondaryActionBtn,
                  {
                    borderColor: colors.border,
                    backgroundColor: colors.inputBg,
                  },
                ]}
                onPress={() => {
                  setBulkResultModal(null);
                  router.push("/(tabs)/transactions");
                }}
              >
                <Text
                  style={[
                    styles.secondaryActionText,
                    { color: colors.textPrimary },
                  ]}
                >
                  View History
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[styles.primaryActionBtn, { backgroundColor: primary }]}
                onPress={() => setBulkResultModal(null)}
              >
                <Text style={styles.primaryActionText}>Done</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}
