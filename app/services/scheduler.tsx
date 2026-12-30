import { normalizeNigerianPhone } from '../../utils/phone';
import { Ionicons } from "@expo/vector-icons";
import DateTimePicker from "@react-native-community/datetimepicker";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Dimensions,
    Image,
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
    FadeInRight,
    useAnimatedStyle,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";
import apiClient from "../../api/client";
import ContactPickerButton from "../../components/ContactPickerButton";
import { useAlertStore } from "../../store/useAlertStore";
import { useThemeStore } from "../../store/useThemeStore";

const { width } = Dimensions.get("window");

const REPEAT_OPTIONS = [
  { id: "everyday", label: "Every Day", icon: "refresh" },
  { id: "Monday", label: "Mon", icon: "calendar-outline" },
  { id: "Tuesday", label: "Tue", icon: "calendar-outline" },
  { id: "Wednesday", label: "Wed", icon: "calendar-outline" },
  { id: "Thursday", label: "Thu", icon: "calendar-outline" },
  { id: "Friday", label: "Fri", icon: "calendar-outline" },
  { id: "Saturday", label: "Sat", icon: "calendar-outline" },
  { id: "Sunday", label: "Sun", icon: "calendar-outline" },
];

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

export default function SchedulerScreen() {
  const router = useRouter();
  const searchParams = useLocalSearchParams();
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
  const { showAlert } = useAlertStore();

  const [service, setService] = useState<"Airtime" | "Data">(
    (searchParams.service as any) || "Airtime",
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
  const [repeat, setRepeat] = useState("everyday");
  const [startDate, setStartDate] = useState("");
  const [dateObj, setDateObj] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [pin, setPin] = useState("");
  const [pinVisible, setPinVisible] = useState(false);
  const [networks, setNetworks] = useState<Network[]>([]);
  const [dataTypes, setDataTypes] = useState<DataType[]>([]);
  const [dataPlans, setDataPlans] = useState<DataPlan[]>([]);
  const [loading, setLoading] = useState({
    nets: true,
    types: false,
    plans: false,
    submit: false,
  });
  const [step, setStep] = useState<"details" | "pin">("details");

  const toggleTranslateX = useSharedValue(service === "Airtime" ? 0 : 1);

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
      fontFamily: fonts.extraBold,
    },
    headerSubtitle: {
      fontSize: 13,
      fontWeight: "600",
      marginTop: 2,
      fontFamily: fonts.semiBold,
    },
    historyBtn: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: "center",
      alignItems: "center",
    },
    progressContainer: { paddingHorizontal: 24, marginVertical: 16 },
    progressTrack: {
      height: 6,
      borderRadius: 3,
      position: "relative",
      overflow: "hidden",
    },
    progressLine: { ...StyleSheet.absoluteFill },
    progressFill: { height: "100%", borderRadius: 3 },
    stepNodes: {
      flexDirection: "row",
      justifyContent: "space-between",
      marginTop: -11,
    },
    stepNode: {
      width: 16,
      height: 16,
      borderRadius: 8,
      justifyContent: "center",
      alignItems: "center",
    },
    scrollContent: { padding: 20, paddingBottom: 100 },
    toggleContainer: {
      flexDirection: "row",
      padding: 4,
      borderRadius: 20,
      marginBottom: 28,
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
      borderRadius: 28,
      borderWidth: 1,
      padding: 20,
      marginBottom: 24,
      elevation: 2,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.05,
      shadowRadius: 12,
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginBottom: 20,
    },
    sectionIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
    },
    sectionLabel: {
      fontSize: 16,
      fontWeight: "800",
      fontFamily: fonts.extraBold,
    },
    inputWrapper: { borderRadius: 20, padding: 16, position: "relative" },
    textArea: {
      fontSize: 16,
      fontWeight: "600",
      minHeight: 80,
      textAlignVertical: "top",
      fontFamily: fonts.semiBold,
    },
    contactIconBtn: {
      position: "absolute",
      right: 12,
      bottom: 12,
      width: 40,
      height: 40,
      justifyContent: "center",
      alignItems: "center",
    },
    configGroup: { marginBottom: 20 },
    configLabel: {
      fontSize: 12,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 1,
      marginBottom: 12,
      marginLeft: 4,
      fontFamily: fonts.bold,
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
      height: 64,
      borderRadius: 20,
      paddingHorizontal: 20,
      borderWidth: 1,
    },
    currency: {
      fontSize: 24,
      fontWeight: "900",
      marginRight: 10,
      fontFamily: fonts.extraBold,
    },
    flexInput: {
      flex: 1,
      fontSize: 20,
      fontWeight: "800",
      fontFamily: fonts.extraBold,
    },
    typeScroll: { gap: 12, paddingBottom: 4 },
    typeTab: {
      paddingHorizontal: 20,
      paddingVertical: 10,
      borderRadius: 14,
      borderBottomWidth: 0,
    },
    typeTabText: { fontSize: 14, fontWeight: "700", fontFamily: fonts.bold },
    planGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "flex-start",
      gap: 10,
    },
    planCard: {
      width: "31%",
      borderRadius: 20,
      borderWidth: 1.5,
      padding: 12,
      alignItems: "center",
      position: "relative",
      marginBottom: 12,
    },
    planSize: {
      fontSize: 13,
      fontWeight: "800",
      marginBottom: 4,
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
    datePickerBtn: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      height: 60,
      borderRadius: 20,
      paddingHorizontal: 20,
      borderWidth: 1,
    },
    dateInfo: { flexDirection: "row", alignItems: "center", gap: 12 },
    dateText: { fontSize: 16, fontWeight: "700", fontFamily: fonts.bold },
    repeatGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "flex-start",
      gap: 10,
    },
    repeatChip: {
      width: "31%",
      paddingVertical: 12,
      borderRadius: 16,
      borderWidth: 1,
      alignItems: "center",
      marginBottom: 10,
    },
    repeatText: { fontSize: 12, fontWeight: "700", fontFamily: fonts.bold },
    summaryBox: {
      padding: 20,
      borderRadius: 24,
      borderWidth: 1,
      marginVertical: 28,
      gap: 12,
    },
    summaryHeader: { flexDirection: "row", alignItems: "center", gap: 10 },
    summaryTitle: {
      fontSize: 15,
      fontWeight: "800",
      fontFamily: fonts.extraBold,
    },
    summaryText: {
      fontSize: 14,
      fontWeight: "600",
      lineHeight: 22,
      fontFamily: fonts.medium,
    },
    primaryBtn: {
      height: 56,
      borderRadius: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 12,
      elevation: 1,
      shadowColor: "#000",
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.05,
      shadowRadius: 4,
      marginTop: 10,
    },
    primaryBtnText: {
      color: "#FFF",
      fontSize: 16,
      fontWeight: "800",
      fontFamily: fonts.extraBold,
    },
    pinStep: { alignItems: "center", paddingTop: 20 },
    pinIconHeader: { alignItems: "center", marginBottom: 40 },
    lockCircle: {
      width: 88,
      height: 88,
      borderRadius: 44,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 24,
    },
    pinTitle: {
      fontSize: 26,
      fontWeight: "900",
      marginBottom: 10,
      fontFamily: fonts.extraBold,
    },
    pinSubtitle: {
      fontSize: 15,
      textAlign: "center",
      paddingHorizontal: 40,
      lineHeight: 22,
      fontFamily: fonts.regular,
    },
    pinSummary: {
      width: "100%",
      borderRadius: 28,
      padding: 24,
      gap: 16,
      marginBottom: 40,
    },
    summaryItem: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    summaryLabel: { fontSize: 14, fontWeight: "700", fontFamily: fonts.bold },
    summaryVal: {
      fontSize: 16,
      fontWeight: "900",
      fontFamily: fonts.extraBold,
    },
    pinContainer: { width: "100%", position: "relative", marginBottom: 20 },
    pinInput: {
      width: "100%",
      height: 80,
      fontSize: 36,
      fontWeight: "900",
      textAlign: "center",
      letterSpacing: 16,
      borderBottomWidth: 3,
      fontFamily: fonts.extraBold,
    },
    eyeBtn: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 16,
      marginBottom: 40,
    },
    eyeText: { fontSize: 14, fontWeight: "700", fontFamily: fonts.bold },
    pinActionRow: { flexDirection: "row", gap: 16, width: "100%" },
    backStepBtn: {
      flex: 1,
      height: 56,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
    },
    backStepText: { fontSize: 16, fontWeight: "800", fontFamily: fonts.bold },
    submitBtn: {
      flex: 2,
      height: 56,
      borderRadius: 16,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 12,
    },
    submitBtnText: {
      color: "#FFF",
      fontSize: 16,
      fontWeight: "900",
      fontFamily: fonts.extraBold,
    },
  });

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
      const parsed = data.map((n: any) => ({
        id: n?.network || n?.id || (typeof n === "string" ? n : ""),
        name: n?.name || n?.network || (typeof n === "string" ? n : "Unknown"),
        prefix: n?.prefix || null,
      }));
      setNetworks(parsed);
      if (parsed.length > 0 && !network) setNetwork(parsed[0].id);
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
      const parsed = data.map((t: any) =>
        typeof t === "string"
          ? { id: t, name: t }
          : { id: t.type || t.id, name: t.name || t.type },
      );
      setDataTypes(parsed);
      if (parsed.length > 0 && !dataType) setDataType(parsed[0].id);
    } catch (err) {
      setDataTypes([]);
    } finally {
      setLoading((prev) => ({ ...prev, types: false }));
    }
  };

  const fetchDataPlans = async () => {
    setLoading((prev) => ({ ...prev, plans: true }));
    try {
      const res = await apiClient.get(`/get-data-plans/${network}/${dataType}`);
      const data = res.data?.data || res.data || [];
      const parsed = data.map((p: any) => ({
        id: p.id?.toString() || p.plan_id?.toString(),
        plan_id: p.plan_id?.toString() || p.id?.toString(),
        name: p.name || p.datasize || "Plan",
        datasize: p.datasize || "Plan",
        price: p.price || p.amount || "0",
        amount: p.amount || p.price || "0",
      }));
      setDataPlans(parsed);
      if (parsed.length > 0 && !planId) setPlanId(parsed[0].id);
    } catch (err) {
      setDataPlans([]);
    } finally {
      setLoading((prev) => ({ ...prev, plans: false }));
    }
  };

  const onDateChange = (event: any, selectedDate?: Date) => {
    setShowDatePicker(Platform.OS === "ios");
    if (selectedDate) {
      setDateObj(selectedDate);
      const y = selectedDate.getFullYear();
      const m = String(selectedDate.getMonth() + 1).padStart(2, "0");
      const d = String(selectedDate.getDate()).padStart(2, "0");
      setStartDate(`${y}-${m}-${d}`);
    }
  };

  const handleSubmit = async () => {
    const pin = "23456";
    setLoading((prev) => ({ ...prev, submit: true }));
    try {
      const payload: any = {
        network,
        pin,
        sType: "schedule",
        repeat: repeat,
        fullDateTime: startDate,
        phone: phone.replace(/\s+/g, ""),
        service: service.toLowerCase(),
      };

      if (service === "Airtime") {
        payload.type = "VTU";
        payload.amount = parseInt(amount || "0");
      } else {
        const plan = dataPlans.find((p) => p.id === planId);
        payload.type = dataType;
        payload.plan = planId;
        payload.amount = parseInt(plan?.amount || "0");
      }

      const response = await apiClient.post("/bulk/purchase", payload);
      setLoading((prev) => ({ ...prev, submit: false }));

      router.push({
        pathname: "/pages/transaction-status",
        params: {
          ...response.data,
          status: response.data?.status || "success",
          message:
            response.data?.message ||
            `${service} purchase scheduled successfully.`,
          amount: payload.amount,
          service: `Scheduled ${service}`,
        },
      } as any);
    } catch (err: any) {
      setLoading((prev) => ({ ...prev, submit: false }));
      const errorData = err.response?.data || {};
      const msg = errorData.message || "An error occurred while scheduling.";
      showAlert({ title: "Schedule Failed", message: msg, type: "error" });
    }
  };

  const handleContinue = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
    handleSubmit();
  };

  const handleBack = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    if (step === "pin") {
      setStep("details");
    } else {
      router.back();
    }
  };

  const isFormValid =
    phone.trim().length >= 10 &&
    startDate.length === 10 &&
    (service === "Airtime" ? parseInt(amount) >= 50 : !!planId);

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
            Smart Scheduler
          </Text>
          <Text
            style={[styles.headerSubtitle, { color: colors.textSecondary }]}
          >
            Automate your tasks
          </Text>
        </View>
        <TouchableOpacity
          style={[styles.historyBtn, { backgroundColor: primary + "15" }]}
          onPress={() => router.push("/(tabs)/transactions")}
        >
          <Ionicons name="time-outline" size={20} color={primary} />
        </TouchableOpacity>
      </View>

      <View style={styles.progressContainer}>
        <View style={styles.progressTrack}>
          <View
            style={[styles.progressLine, { backgroundColor: colors.border }]}
          />
          <Animated.View
            style={[
              styles.progressFill,
              {
                backgroundColor: primary,
                width: step === "details" ? "50%" : "100%",
              },
            ]}
          />
        </View>
        <View style={styles.stepNodes}>
          <View style={[styles.stepNode, { backgroundColor: primary }]}>
            <Ionicons name="settings-outline" size={10} color="#FFF" />
          </View>
          <View
            style={[
              styles.stepNode,
              {
                backgroundColor: step === "pin" ? primary : colors.inputBg,
                borderColor: step === "pin" ? primary : colors.border,
                borderWidth: 1,
              },
            ]}
          >
            <Ionicons
              name="lock-closed-outline"
              size={10}
              color={step === "pin" ? "#FFF" : colors.textSecondary}
            />
          </View>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
      >
        {step === "details" ? (
          <Animated.View entering={FadeInDown.duration(600).springify()}>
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
              entering={FadeInDown.delay(100).duration(600)}
              style={[
                styles.sectionCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.sectionHeader}>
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
                  Recipient Details
                </Text>
              </View>
              <View
                style={[
                  styles.inputWrapper,
                  { backgroundColor: colors.inputBg },
                ]}
              >
                <TextInput
                  style={[styles.flexInput, { color: colors.textPrimary }]}
                  placeholder="Recipient phone number"
                  placeholderTextColor={colors.textSecondary}
                  value={phone}
                  onChangeText={(text) => setPhone(normalizeNigerianPhone(text))}
                  keyboardType="phone-pad"
                  maxLength={18}
                />
                <TouchableOpacity
                  style={styles.contactIconBtn}
                  onPress={() =>
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
                  }
                >
                  <ContactPickerButton
                    onSelect={(n) => setPhone(n)}
                    color={primary}
                  />
                </TouchableOpacity>
              </View>
            </Animated.View>

            <Animated.View
              entering={FadeInDown.delay(200).duration(600)}
              style={[
                styles.sectionCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.sectionHeader}>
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
                          Haptics.impactAsync(
                            Haptics.ImpactFeedbackStyle.Light,
                          );
                          setNetwork(net.id);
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
                    style={[
                      styles.configLabel,
                      { color: colors.textSecondary },
                    ]}
                  >
                    Top-up Amount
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
                            }}
                            style={[
                              styles.typeTab,
                              dataType === t.id && {
                                borderBottomColor: primary,
                                backgroundColor: primary + "08",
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
                                backgroundColor: primary + "05",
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
                            <Text
                              style={[styles.planPrice, { color: primary }]}
                            >
                              ₦{p.price}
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

            <Animated.View
              entering={FadeInDown.delay(300).duration(600)}
              style={[
                styles.sectionCard,
                { backgroundColor: colors.surface, borderColor: colors.border },
              ]}
            >
              <View style={styles.sectionHeader}>
                <View
                  style={[
                    styles.sectionIcon,
                    { backgroundColor: primary + "15" },
                  ]}
                >
                  <Ionicons name="calendar" size={20} color={primary} />
                </View>
                <Text
                  style={[styles.sectionLabel, { color: colors.textPrimary }]}
                >
                  Schedule Settings
                </Text>
              </View>
              <View style={styles.configGroup}>
                <Text
                  style={[styles.configLabel, { color: colors.textSecondary }]}
                >
                  Starting Date
                </Text>
                <TouchableOpacity
                  style={[
                    styles.datePickerBtn,
                    {
                      backgroundColor: colors.inputBg,
                      borderColor: colors.border,
                    },
                  ]}
                  onPress={() => setShowDatePicker(true)}
                >
                  <View style={styles.dateInfo}>
                    <Ionicons
                      name="calendar-outline"
                      size={18}
                      color={primary}
                    />
                    <Text
                      style={[
                        styles.dateText,
                        {
                          color: startDate
                            ? colors.textPrimary
                            : colors.textSecondary,
                        },
                      ]}
                    >
                      {startDate || "Select Date"}
                    </Text>
                  </View>
                  <Ionicons
                    name="chevron-forward"
                    size={16}
                    color={colors.textSecondary}
                  />
                </TouchableOpacity>
                {showDatePicker && (
                  <DateTimePicker
                    value={dateObj}
                    mode="date"
                    display={Platform.OS === "ios" ? "spinner" : "default"}
                    onChange={onDateChange}
                    minimumDate={new Date()}
                  />
                )}
              </View>
              <View
                style={[styles.divider, { backgroundColor: colors.border }]}
              />
              <View style={styles.configGroup}>
                <Text
                  style={[styles.configLabel, { color: colors.textSecondary }]}
                >
                  Frequency
                </Text>
                <View style={styles.repeatGrid}>
                  {REPEAT_OPTIONS.map((opt) => (
                    <TouchableOpacity
                      key={opt.id}
                      onPress={() => {
                        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                        setRepeat(opt.id);
                      }}
                      style={[
                        styles.repeatChip,
                        {
                          backgroundColor: colors.inputBg,
                          borderColor: colors.border,
                        },
                        repeat === opt.id && {
                          backgroundColor: primary,
                          borderColor: primary,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.repeatText,
                          {
                            color:
                              repeat === opt.id ? "#FFF" : colors.textPrimary,
                          },
                        ]}
                      >
                        {opt.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
            </Animated.View>

            {isFormValid && (
              <Animated.View
                entering={FadeInDown.duration(500)}
                style={[
                  styles.summaryBox,
                  {
                    backgroundColor: primary + "08",
                    borderColor: primary + "20",
                  },
                ]}
              >
                <View style={styles.summaryHeader}>
                  <Ionicons name="receipt-outline" size={20} color={primary} />
                  <Text style={[styles.summaryTitle, { color: primary }]}>
                    Schedule Preview
                  </Text>
                </View>
                <Text
                  style={[styles.summaryText, { color: colors.textPrimary }]}
                >
                  {service === "Airtime"
                    ? `₦${amount || "0"} Airtime`
                    : `${dataPlans.find((p) => p.id === planId)?.datasize || "Data plan"}`}{" "}
                  will be sent to {phone || "..."} repeating{" "}
                  {REPEAT_OPTIONS.find((o) => o.id === repeat)?.label || "..."}{" "}
                  starting {startDate || "..."}.
                </Text>
              </Animated.View>
            )}

            <TouchableOpacity
              style={[
                styles.primaryBtn,
                { backgroundColor: primary },
                !isFormValid && { opacity: 0.5 },
              ]}
              onPress={() => isFormValid && handleContinue()}
              disabled={!isFormValid}
            >
              <Text style={styles.primaryBtnText}>
                Continue to Confirmation
              </Text>
              <Ionicons name="arrow-forward" size={20} color="#FFF" />
            </TouchableOpacity>
          </Animated.View>
        ) : (
          <Animated.View
            entering={FadeInRight.duration(500)}
            style={styles.pinStep}
          >
            <View style={styles.pinIconHeader}>
              <Animated.View
                entering={FadeInDown.delay(100).duration(500).springify()}
                style={[styles.lockCircle, { backgroundColor: primary + "15" }]}
              >
                <Ionicons name="lock-closed" size={36} color={primary} />
              </Animated.View>
              <Text style={[styles.pinTitle, { color: colors.textPrimary }]}>
                Transaction PIN
              </Text>
              <Text
                style={[styles.pinSubtitle, { color: colors.textSecondary }]}
              >
                Enter your secure 4-6 digit PIN to authorize this schedule
              </Text>
            </View>

            <Animated.View
              entering={FadeInDown.delay(200).duration(600)}
              style={[
                styles.pinSummary,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.border,
                  borderWidth: 1,
                },
              ]}
            >
              <View style={styles.summaryItem}>
                <Text
                  style={[styles.summaryLabel, { color: colors.textSecondary }]}
                >
                  Total Amount
                </Text>
                <Text style={[styles.summaryVal, { color: primary }]}>
                  ₦
                  {service === "Airtime"
                    ? amount
                    : dataPlans.find((p) => p.id === planId)?.price}
                </Text>
              </View>
              <View style={styles.summaryItem}>
                <Text
                  style={[styles.summaryLabel, { color: colors.textSecondary }]}
                >
                  Frequency
                </Text>
                <Text
                  style={[styles.summaryVal, { color: colors.textPrimary }]}
                >
                  {REPEAT_OPTIONS.find((o) => o.id === repeat)?.label}
                </Text>
              </View>
            </Animated.View>

            <View style={styles.pinContainer}>
              <TextInput
                style={[
                  styles.pinInput,
                  { color: colors.textPrimary, borderBottomColor: primary },
                ]}
                placeholder="••••••"
                placeholderTextColor={colors.textSecondary}
                secureTextEntry={!pinVisible}
                keyboardType="numeric"
                maxLength={6}
                value={pin}
                onChangeText={(v) => {
                  setPin(v);
                  if (v.length >= 4) Haptics.selectionAsync();
                }}
                autoFocus
              />
            </View>

            <TouchableOpacity
              onPress={() => {
                Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                setPinVisible(!pinVisible);
              }}
              style={styles.eyeBtn}
            >
              <Ionicons
                name={pinVisible ? "eye-off-outline" : "eye-outline"}
                size={20}
                color={colors.textSecondary}
              />
              <Text style={[styles.eyeText, { color: colors.textSecondary }]}>
                {pinVisible ? "Hide PIN" : "Show PIN"}
              </Text>
            </TouchableOpacity>

            <View style={styles.pinActionRow}>
              <TouchableOpacity
                style={[
                  styles.backStepBtn,
                  { backgroundColor: colors.inputBg },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                  setStep("details");
                }}
              >
                <Text
                  style={[styles.backStepText, { color: colors.textPrimary }]}
                >
                  Back
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  styles.submitBtn,
                  { backgroundColor: "#10B981" },
                  (loading.submit || pin.length < 4) && { opacity: 0.6 },
                ]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);
                  handleSubmit();
                }}
                disabled={loading.submit || pin.length < 4}
              >
                {loading.submit ? (
                  <ActivityIndicator color="#FFF" />
                ) : (
                  <>
                    <Ionicons name="checkmark-circle" size={22} color="#FFF" />
                    <Text style={styles.submitBtnText}>Confirm Schedule</Text>
                  </>
                )}
              </TouchableOpacity>
            </View>
          </Animated.View>
        )}
      </ScrollView>
    </View>
  );
}

const legacyStyles = StyleSheet.create({
  // Legacy cleanup
});
