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
    title: "Connectivity.",
    subtitle:
      "Instant airtime and data top-ups for all major networks in Nigeria.",
  },
  {
    type: "cable",
    title: "Entertainment.",
    subtitle:
      "Manage your cable and media subscriptions in one centralized place.",
  },
  {
    type: "electricity",
    title: "Utilities.",
    subtitle: "Effortless payment settlement for all utility providers.",
  },
];

export default function DefaultOnboarding({
  colors,
  primary,
  isDarkMode,
  fonts,
}: any) {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (currentStep === 0) {
      Animated.sequence([
        Animated.delay(1000),
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 0,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(scaleAnim, {
            toValue: 1.1,
            duration: 600,
            useNativeDriver: true,
          }),
        ]),
      ]).start(() => {
        setCurrentStep(1);
        fadeAnim.setValue(0);
        scaleAnim.setValue(1);
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 600,
          useNativeDriver: true,
        }).start();
      });
    }
  }, [currentStep]);

  const handleNext = () => {
    if (currentStep < 3) {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
      }).start(() => {
        setCurrentStep((prev) => prev + 1);
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        }).start();
      });
    }
  };

  const dashboardStyles = StyleSheet.create({
    miniSafe: { flex: 1 },
    miniSplash: { flex: 1, justifyContent: "center", alignItems: "center" },
    splashLogo: { width: 140, height: 140, marginBottom: 24 },
    miniSplashText: {
      fontSize: 42,
      fontWeight: "900",
      letterSpacing: 8,
      fontFamily: fonts.extraBold,
    },

    watermarkContainer: { position: "absolute", top: -40, right: -20 },
    watermarkText: {
      fontSize: 320,
      fontWeight: "900",
      fontFamily: fonts.extraBold,
    },

    miniContent: { flex: 1, padding: 32, justifyContent: "space-between" },
    miniHeader: { marginTop: 40 },
    miniSubtitle: {
      fontSize: 13,
      fontWeight: "700",
      textTransform: "uppercase",
      letterSpacing: 2,
      marginBottom: 8,
      fontFamily: fonts.bold,
    },
    miniTitle: {
      fontSize: 56,
      fontWeight: "900",
      letterSpacing: -2,
      lineHeight: 56,
      fontFamily: fonts.extraBold,
    },
    accentLine: { width: 40, height: 6, marginTop: 20, borderRadius: 3 },

    visualSection: { marginTop: 20 },
    logoGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 12,
      marginBottom: 24,
    },
    logoBox: {
      width: (width - 88) / 2,
      height: (width - 88) / 2,
      borderRadius: 28,
      padding: 24,
      justifyContent: "center",
      alignItems: "center",
    },
    logoImg: { width: "80%", height: "80%" },
    bodyText: {
      fontSize: 18,
      fontWeight: "500",
      lineHeight: 28,
      opacity: 0.8,
      fontFamily: fonts.medium,
    },

    bottomSection: { marginBottom: 20 },
    progressRow: { flexDirection: "row", gap: 8, marginBottom: 32 },
    progressDot: { height: 8, borderRadius: 4 },

    miniActionBtn: {
      height: 72,
      borderRadius: 24,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 12,
      elevation: 2,
    },
    btnText: {
      color: "#FFF",
      fontSize: 18,
      fontWeight: "800",
      fontFamily: fonts.bold,
    },

    actionRow: { gap: 12 },
    primaryBtn: {
      height: 72,
      borderRadius: 24,
      justifyContent: "center",
      alignItems: "center",
    },
    secondaryBtn: {
      height: 72,
      justifyContent: "center",
      alignItems: "center",
    },
    secondaryBtnText: {
      fontSize: 16,
      fontWeight: "700",
      fontFamily: fonts.bold,
    },
  });

  if (currentStep === 0) {
    return (
      <View
        style={[
          dashboardStyles.miniSplash,
          { backgroundColor: colors.background },
        ]}
      >
        <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
        <Animated.View
          style={{
            opacity: fadeAnim,
            transform: [{ scale: scaleAnim }],
            alignItems: "center",
          }}
        >
          <Image
            source={require("../../../assets/images/alfadatasub.png")}
            style={dashboardStyles.splashLogo}
            resizeMode="contain"
          />
          <Text
            style={[
              dashboardStyles.miniSplashText,
              { color: isDarkMode ? "#FFFFFF" : primary },
            ]}
          >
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
    <SafeAreaView
      style={[dashboardStyles.miniSafe, { backgroundColor: colors.background }]}
    >
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

      {/* Background Watermark */}
      <View style={dashboardStyles.watermarkContainer} pointerEvents="none">
        <Text
          style={[
            dashboardStyles.watermarkText,
            { color: primary, opacity: isDarkMode ? 0.03 : 0.05 },
          ]}
        >
          0{currentStep}
        </Text>
      </View>

      <View style={dashboardStyles.miniContent}>
        <View style={dashboardStyles.miniHeader}>
          <Text
            style={[
              dashboardStyles.miniSubtitle,
              { color: isDarkMode ? "#FFFFFF" : primary },
            ]}
          >
            Onboarding Step 0{currentStep}
          </Text>
          <Text
            style={[dashboardStyles.miniTitle, { color: colors.textPrimary }]}
          >
            {data.title}
          </Text>
          <View
            style={[dashboardStyles.accentLine, { backgroundColor: primary }]}
          />
        </View>

        <Animated.View
          style={[dashboardStyles.visualSection, { opacity: fadeAnim }]}
        >
          <View style={dashboardStyles.logoGrid}>
            {logos.map((img: any, i: number) => (
              <View
                key={i}
                style={[
                  dashboardStyles.logoBox,
                  {
                    backgroundColor: isDarkMode
                      ? "rgba(255,255,255,0.05)"
                      : `${primary}10`,
                  },
                ]}
              >
                <Image
                  source={img}
                  style={dashboardStyles.logoImg}
                  resizeMode="contain"
                />
              </View>
            ))}
          </View>
          <Text
            style={[dashboardStyles.bodyText, { color: colors.textSecondary }]}
          >
            {data.subtitle}
          </Text>
        </Animated.View>

        <View style={dashboardStyles.bottomSection}>
          <View style={dashboardStyles.progressRow}>
            {[1, 2, 3].map((s) => (
              <View
                key={s}
                style={[
                  dashboardStyles.progressDot,
                  {
                    backgroundColor: currentStep >= s ? primary : colors.border,
                    width: currentStep === s ? 32 : 8,
                  },
                ]}
              />
            ))}
          </View>

          {currentStep < 3 ? (
            <TouchableOpacity
              style={[
                dashboardStyles.miniActionBtn,
                { backgroundColor: primary },
              ]}
              onPress={handleNext}
            >
              <Text style={dashboardStyles.btnText}>Continue</Text>
              <Ionicons name="arrow-forward-circle" size={24} color="#FFF" />
            </TouchableOpacity>
          ) : (
            <View style={dashboardStyles.actionRow}>
              <TouchableOpacity
                style={[
                  dashboardStyles.primaryBtn,
                  { backgroundColor: primary },
                ]}
                onPress={() => router.push("/(auth)/register")}
              >
                <Text style={dashboardStyles.btnText}>Register</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={dashboardStyles.secondaryBtn}
                onPress={() => router.push("/(auth)/login")}
              >
                <Text
                  style={[
                    dashboardStyles.secondaryBtnText,
                    { color: colors.textPrimary },
                  ]}
                >
                  Login
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Legacy styles kept for reference
});
