import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import {
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useThemeStore } from "../../store/useThemeStore";
import { useCallSubAvailability } from "../../utils/callSub";

export default function ServicesTab() {
  const router = useRouter();
  const { isDarkMode, getColors, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: "Outfit_300Light",
    regular: "Outfit_400Regular",
    medium: "Outfit_500Medium",
    semiBold: "Outfit_600SemiBold",
    bold: "Outfit_700Bold",
    extraBold: "Outfit_800ExtraBold",
  };
  const colors = getColors();
  const [search, setSearch] = useState("");
  const { hasCallSubPlans } = useCallSubAvailability();

  const categories = [
    {
      title: "Telecom & Mobile Data",
      services: [
        {
          icon: "call",
          color: "#E11D48",
          bg: "#FDF2F4",
          title: "Airtime",
          route: "/services/airtime",
          desc: "Instant top-up for all networks",
        },
        ...(hasCallSubPlans
          ? [
              {
                icon: "headset",
                color: "#7C3AED",
                bg: "#F3E8FF",
                title: "Call Subscription",
                route: "/services/call-sub",
                desc: "Subscribe to call bundles",
              },
            ]
          : []),
        {
          icon: "bar-chart",
          color: "#0284C7",
          bg: "#E6F7FA",
          title: "Data Bundle",
          route: "/services/data",
          desc: "SME, CG & Gifting bundles",
        },
        {
          icon: "print",
          color: "#EF4444",
          bg: "#FDF2F2",
          title: "Data Pin",
          route: "/services/data-card",
          desc: "Print data recharge PINs",
        },
        {
          icon: "keypad",
          color: "#0D9488",
          bg: "#E6F8F6",
          title: "Airtime Pin",
          route: "/services/recharge-pin",
          desc: "Recharge card printing",
        },
        {
          icon: "cash",
          color: "#EA580C",
          bg: "#FDF3EE",
          title: "Airtime2Cash",
          route: "/services/airtime-swap",
          desc: "Convert excess airtime to money",
        },
        {
          icon: "layers",
          color: "#8B5CF6",
          bg: "#F5EEFD",
          title: "Bulk SMS",
          route: "/services/sms",
          desc: "Send broadcast messages",
        },
      ],
    },
    {
      title: "Bills & Utilities",
      services: [
        {
          icon: "flash",
          color: "#65A30D",
          bg: "#EDF7ED",
          title: "Electricity",
          route: "/services/electricity",
          desc: "Prepaid meter token recharge",
        },
        {
          icon: "tv",
          color: "#0284C7",
          bg: "#EBF5FE",
          title: "Cable TV",
          route: "/services/cable",
          desc: "DStv, GOtv, Startimes",
        },
      ],
    },
    {
      title: "Education & Exams",
      services: [
        {
          icon: "school",
          color: "#F59E0B",
          bg: "#FFF8EB",
          title: "Exam Pins",
          route: "/services/exam",
          desc: "WAEC, NECO, NABTEB result tokens",
        },
      ],
    },
    {
      title: "Banking & Transfers",
      services: [
        {
          icon: "paper-plane",
          color: "#059669",
          bg: "#ECFDF5",
          title: "Bank Transfer",
          route: "/services/transfer",
          desc: "Send money to any Nigerian bank",
        },
        {
          icon: "wallet",
          color: "#3B82F6",
          bg: "#EFF6FF",
          title: "Add Money",
          route: "/pages/payment",
          desc: "Fund your alfadatasub wallet",
        },
        {
          icon: "pricetag",
          color: "#D97706",
          bg: "#FFFBEB",
          title: "Pricing List",
          route: "/services/pricing",
          desc: "Check current data & bill rates",
        },
      ],
    },
  ];

  const filteredCategories = categories
    .map((cat) => ({
      ...cat,
      services: cat.services.filter(
        (s) =>
          s.title.toLowerCase().includes(search.toLowerCase()) ||
          s.desc.toLowerCase().includes(search.toLowerCase()),
      ),
    }))
    .filter((cat) => cat.services.length > 0);

  const styles = StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      paddingHorizontal: 20,
      paddingTop: 12,
      paddingBottom: 16,
      backgroundColor: colors.surface,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerTitle: {
      fontSize: 24,
      fontWeight: "800",
      color: colors.textPrimary,
      fontFamily: fonts.extraBold,
      marginBottom: 12,
    },
    searchContainer: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.inputBg,
      borderRadius: 16,
      paddingHorizontal: 14,
      height: 48,
      borderWidth: 1,
      borderColor: colors.border,
    },
    searchInput: {
      flex: 1,
      marginLeft: 10,
      fontSize: 14,
      color: colors.textPrimary,
      fontFamily: fonts.medium,
    },
    content: {
      padding: 20,
      paddingBottom: 100,
    },
    categorySection: {
      marginBottom: 28,
    },
    categoryTitle: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.textSecondary,
      textTransform: "uppercase",
      letterSpacing: 1.2,
      marginBottom: 14,
      fontFamily: fonts.bold,
    },
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
    },
    card: {
      width: "48%",
      backgroundColor: colors.surface,
      borderRadius: 20,
      padding: 16,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: "#000",
      shadowOpacity: isDarkMode ? 0 : 0.03,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 6,
      elevation: 2,
    },
    iconCircle: {
      width: 46,
      height: 46,
      borderRadius: 23,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 12,
    },
    cardTitle: {
      fontSize: 15,
      fontWeight: "800",
      color: colors.textPrimary,
      fontFamily: fonts.bold,
      marginBottom: 4,
    },
    cardDesc: {
      fontSize: 12,
      color: colors.textSecondary,
      fontFamily: fonts.regular,
      lineHeight: 16,
    },
  });

  return (
    <SafeAreaView style={styles.safeArea} edges={["top"]}>
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

      <View style={styles.header}>
        <Text style={styles.headerTitle}>All Services</Text>
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color={colors.textSecondary} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search services (Airtime, Data, Bills...)"
            placeholderTextColor={colors.textSecondary}
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
            </TouchableOpacity>
          )}
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {filteredCategories.map((cat, idx) => (
          <View key={idx} style={styles.categorySection}>
            <Text style={styles.categoryTitle}>{cat.title}</Text>
            <View style={styles.grid}>
              {cat.services.map((item, sIdx) => (
                <TouchableOpacity
                  key={sIdx}
                  style={styles.card}
                  onPress={() => item.route && router.push(item.route as any)}
                  activeOpacity={0.75}
                >
                  <View
                    style={[
                      styles.iconCircle,
                      { backgroundColor: isDarkMode ? "rgba(255,255,255,0.08)" : item.bg },
                    ]}
                  >
                    <Ionicons name={item.icon as any} size={22} color={item.color} />
                  </View>
                  <Text style={styles.cardTitle}>{item.title}</Text>
                  <Text style={styles.cardDesc} numberOfLines={2}>
                    {item.desc}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
