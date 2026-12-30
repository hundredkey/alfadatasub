import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import {
  Animated,
  Dimensions,
  Image,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Config } from "../../../constants/Config";

import { useThemeStore } from "../../../store/useThemeStore";

const { width } = Dimensions.get("window");

const NETWORKS = [
  require("../../../assets/images/networks/mtn.png"),
  require("../../../assets/images/networks/airtel.png"),
  require("../../../assets/images/networks/glo.png"),
  require("../../../assets/images/networks/9mobile.png"),
];

const CABLES = [
  require("../../../assets/images/cable/dstv.png"),
  require("../../../assets/images/cable/gotv.png"),
  require("../../../assets/images/cable/startimes.png"),
  require("../../../assets/images/cable/showmax.png"),
];

const DISCOS = [
  require("../../../assets/images/electricity/ikeja.jpg"),
  require("../../../assets/images/electricity/eko.jpg"),
  require("../../../assets/images/electricity/abuja.jpg"),
  require("../../../assets/images/electricity/ibadan.jpg"),
];

const ONBOARDING_DATA = [
  {
    type: "networks",
    title: "Airtime & Data",
    subtitle: "Instant top-ups for all major networks in Nigeria.",
  },
  {
    type: "cable",
    title: "TV & Streaming",
    subtitle: "Renew DStv, GOtv, Netflix and others in seconds.",
  },
  {
    type: "electricity",
    title: "Power Bills",
    subtitle: "Seamless settlement for all major providers.",
  },
];

export default function CompactOnboarding({
  colors,
  primary,
  isDarkMode,
}: any) {
  const router = useRouter();
  const { fonts } = useThemeStore();
  const [currentStep, setCurrentStep] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (currentStep === 0) {
      const timer = setTimeout(() => handleNext(), 1500);
      return () => clearTimeout(timer);
    }
  }, [currentStep]);

  const handleNext = () => {
    if (currentStep < 3) {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }).start(() => {
        setCurrentStep((prev) => prev + 1);
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 300,
          useNativeDriver: true,
        }).start();
      });
    }
  };

  const compactOnboardingStyles = StyleSheet.create({
    compactSafe: { flex: 1 },
    compactSplash: { flex: 1, justifyContent: "center", alignItems: "center" },
    splashIconBg: { marginBottom: 16 },
    compactSplashLogo: { width: 120, height: 120 },
    compactSplashBrand: {
      color: "#FFF",
      fontSize: 24,
      fontWeight: "900",
      letterSpacing: 4,
      fontFamily: fonts.extraBold,
    },

    heroSection: {
      height: "35%",
      justifyContent: "center",
      alignItems: "center",
    },
    heroContent: { alignItems: "center" },
    iconCircle: {
      width: 120,
      height: 120,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 8,
    },
    heroLogo: { width: 100, height: 100 },
    heroTitle: {
      color: "#FFF",
      fontSize: 22,
      fontWeight: "900",
      fontFamily: fonts.extraBold,
    },
    heroSubtitle: {
      color: "rgba(255,255,255,0.7)",
      fontSize: 13,
      fontWeight: "600",
      fontFamily: fonts.semiBold,
    },

    bottomSheet: {
      height: "65%",
      borderTopLeftRadius: 40,
      borderTopRightRadius: 40,
      padding: 32,
      paddingBottom: 40,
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
    stepperContainer: { flexDirection: "row", gap: 6, marginTop: 8 },
    stepDot: { height: 6, borderRadius: 3 },
    skipLink: {
      fontSize: 14,
      fontWeight: "700",
      paddingTop: 4,
      fontFamily: fonts.bold,
    },

    contentSection: { flex: 1 },
    bodyText: {
      fontSize: 16,
      fontWeight: "500",
      lineHeight: 24,
      marginBottom: 24,
      fontFamily: fonts.medium,
    },
    logoGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
    logoItem: {
      width: (width - 76) / 2,
      height: 90,
      borderRadius: 24,
      justifyContent: "center",
      alignItems: "center",
      padding: 20,
    },
    logoImg: { width: "80%", height: "80%" },

    footerSection: { marginTop: 24 },
    actionBtn: {
      height: 72,
      borderRadius: 24,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
      elevation: 4,
    },
    btnText: {
      color: "#FFF",
      fontSize: 18,
      fontWeight: "800",
      fontFamily: fonts.extraBold,
    },

    actionRow: { gap: 12 },
    mainBtn: {
      height: 72,
      borderRadius: 24,
      justifyContent: "center",
      alignItems: "center",
    },
    subBtn: { height: 60, justifyContent: "center", alignItems: "center" },
    subBtnText: { fontSize: 16, fontWeight: "700", fontFamily: fonts.bold },
  });

  if (currentStep === 0) {
    return (
      <View
        style={[
          compactOnboardingStyles.compactSplash,
          { backgroundColor: primary },
        ]}
      >
        <StatusBar barStyle="light-content" />
        <Animated.View style={{ opacity: fadeAnim, alignItems: "center" }}>
          <View style={compactOnboardingStyles.splashIconBg}>
            <Image
              source={require("../../../assets/images/alfadatasub.png")}
              style={compactOnboardingStyles.compactSplashLogo}
              resizeMode="contain"
            />
          </View>
          <Text style={compactOnboardingStyles.compactSplashBrand}>
            {Config.APP_NAME.toUpperCase()}
          </Text>
        </Animated.View>
      </View>
    );
  }

  const data = ONBOARDING_DATA[currentStep - 1];
  const logos =
    data.type === "networks"
      ? NETWORKS
      : data.type === "cable"
        ? CABLES
        : DISCOS;

  return (
    <View
      style={[
        compactOnboardingStyles.compactSafe,
        { backgroundColor: primary },
      ]}
    >
      <StatusBar barStyle="light-content" />

      <SafeAreaView style={compactOnboardingStyles.heroSection}>
        <View style={compactOnboardingStyles.heroContent}>
          <View style={compactOnboardingStyles.iconCircle}>
            <Image
              source={require("../../../assets/images/alfadatasub.png")}
              style={{ width: "100%", height: "100%" }}
              resizeMode="contain"
            />
          </View>
          <Text style={compactOnboardingStyles.heroTitle}>
            {Config.APP_NAME}
          </Text>
          <Text style={compactOnboardingStyles.heroSubtitle}>
            Your One-Stop Shop
          </Text>
        </View>
      </SafeAreaView>

      <View
        style={[
          compactOnboardingStyles.bottomSheet,
          { backgroundColor: colors.background },
        ]}
      >
        <View style={compactOnboardingStyles.sheetHeader}>
          <View>
            <Text
              style={[
                compactOnboardingStyles.sheetTitle,
                { color: colors.textPrimary },
              ]}
            >
              {data.title}
            </Text>
            <View style={compactOnboardingStyles.stepperContainer}>
              {[1, 2, 3].map((s) => (
                <View
                  key={s}
                  style={[
                    compactOnboardingStyles.stepDot,
                    {
                      backgroundColor:
                        currentStep === s ? primary : colors.border,
                      width: currentStep === s ? 20 : 6,
                    },
                  ]}
                />
              ))}
            </View>
          </View>
          <TouchableOpacity onPress={() => router.replace("/(auth)/login")}>
            <Text
              style={[
                compactOnboardingStyles.skipLink,
                { color: colors.textSecondary },
              ]}
            >
              Skip
            </Text>
          </TouchableOpacity>
        </View>

        <Animated.View
          style={[
            compactOnboardingStyles.contentSection,
            { opacity: fadeAnim },
          ]}
        >
          <Text
            style={[
              compactOnboardingStyles.bodyText,
              { color: colors.textSecondary },
            ]}
          >
            {data.subtitle}
          </Text>

          <View style={compactOnboardingStyles.logoGrid}>
            {logos.map((img, i) => (
              <View
                key={i}
                style={[
                  compactOnboardingStyles.logoItem,
                  {
                    backgroundColor: isDarkMode
                      ? "rgba(255,255,255,0.05)"
                      : "#F1F5F9",
                  },
                ]}
              >
                <Image
                  source={img}
                  style={compactOnboardingStyles.logoImg}
                  resizeMode="contain"
                />
              </View>
            ))}
          </View>
        </Animated.View>

        <View style={compactOnboardingStyles.footerSection}>
          {currentStep < 3 ? (
            <TouchableOpacity
              style={[
                compactOnboardingStyles.actionBtn,
                { backgroundColor: primary },
              ]}
              onPress={handleNext}
            >
              <Text style={compactOnboardingStyles.btnText}>Continue</Text>
              <Ionicons name="arrow-forward" size={20} color="#FFF" />
            </TouchableOpacity>
          ) : (
            <View style={compactOnboardingStyles.actionRow}>
              <TouchableOpacity
                style={[
                  compactOnboardingStyles.mainBtn,
                  { backgroundColor: primary },
                ]}
                onPress={() => router.push("/(auth)/register")}
              >
                <Text style={compactOnboardingStyles.btnText}>
                  Create Account
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={compactOnboardingStyles.subBtn}
                onPress={() => router.push("/(auth)/login")}
              >
                <Text
                  style={[
                    compactOnboardingStyles.subBtnText,
                    { color: colors.textPrimary },
                  ]}
                >
                  Sign In
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});
