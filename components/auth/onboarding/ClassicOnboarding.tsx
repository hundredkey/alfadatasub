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
    title: "Mobile Top-up",
    subtitle:
      "Stay connected with instant airtime and data for all major networks in Nigeria.",
  },
  {
    type: "cable",
    id: "MEDIA.v2",
    title: "Cable & Media",
    subtitle:
      "Renew your TV subscriptions and streaming services with a single tap.",
  },
  {
    type: "electricity",
    id: "UTILITY.v3",
    title: "Utility Bills",
    subtitle:
      "Pay your electricity and other utility bills effortlessly from your phone.",
  },
];

const ServiceGallery = ({ type, colors, isDarkMode }: any) => {
  const logos =
    type === "networks" ? NETWORKS : type === "cable" ? CABLES : DISCOS;

  const galleryStyles = StyleSheet.create({
    galleryContainer: {
      width: width * 0.8,
      height: width * 0.8,
      borderRadius: 40,
      padding: 24,
      justifyContent: "center",
    },
    logoGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 16,
      justifyContent: "center",
    },
    logoItem: {
      width: width * 0.28,
      height: width * 0.28,
      borderRadius: 24,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#000",
      shadowRadius: 10,
      elevation: 2,
    },
    logoImg: { width: "65%", height: "65%" },
  });

  return (
    <View
      style={[
        galleryStyles.galleryContainer,
        { backgroundColor: isDarkMode ? "rgba(255,255,255,0.05)" : "#F1F5F9" },
      ]}
    >
      <View style={galleryStyles.logoGrid}>
        {logos.map((img, i) => (
          <View
            key={i}
            style={[
              galleryStyles.logoItem,
              {
                backgroundColor: colors.background,
                shadowOpacity: isDarkMode ? 0 : 0.05,
              },
            ]}
          >
            <Image
              source={img}
              style={galleryStyles.logoImg}
              resizeMode="contain"
            />
          </View>
        ))}
      </View>
    </View>
  );
};

export default function ClassicOnboarding({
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
    if (currentStep < 4) {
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

  const handleSkip = () => setCurrentStep(3);

  const classicOnboardingStyles = StyleSheet.create({
    modernSafe: { flex: 1 },
    splashScreen: { flex: 1, justifyContent: "center", alignItems: "center" },
    splashIconBg: { marginBottom: 20 },
    splashIcon: { width: 120, height: 120 },
    splashBrand: {
      color: "#FFF",
      fontSize: 26,
      fontWeight: "900",
      letterSpacing: 4,
      fontFamily: fonts.extraBold,
    },

    container: { flex: 1, padding: 32, paddingBottom: 60 },
    content: { flex: 1, justifyContent: "center", alignItems: "center" },

    textStack: { width: "100%", marginTop: 40, alignItems: "center" },
    titleText: {
      fontSize: 32,
      fontWeight: "800",
      textAlign: "center",
      letterSpacing: -1,
      fontFamily: fonts.extraBold,
    },
    bodyText: {
      fontSize: 16,
      textAlign: "center",
      marginTop: 12,
      opacity: 0.7,
      lineHeight: 24,
      paddingHorizontal: 12,
      fontFamily: fonts.medium,
    },

    indicatorRow: { flexDirection: "row", gap: 8, marginTop: 40 },
    indicatorBar: { height: 6, borderRadius: 3 },

    finalStage: { alignItems: "center" },
    finalIconBg: {
      width: 140,
      height: 140,
      borderRadius: 56,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 32,
    },
    finalTitle: {
      fontSize: 36,
      fontWeight: "900",
      letterSpacing: -1,
      fontFamily: fonts.extraBold,
    },
    finalSub: {
      fontSize: 16,
      textAlign: "center",
      marginTop: 12,
      opacity: 0.7,
      lineHeight: 24,
      paddingHorizontal: 20,
      fontFamily: fonts.medium,
    },

    footer: { marginTop: 40 },
    btnRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    skipBtn: { paddingVertical: 12, paddingHorizontal: 20 },
    skipBtnText: { fontSize: 16, fontWeight: "700", fontFamily: fonts.bold },
    nextBtn: {
      height: 64,
      width: 180,
      borderRadius: 24,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 10,
    },
    nextBtnText: {
      color: "#FFF",
      fontSize: 18,
      fontWeight: "800",
      fontFamily: fonts.extraBold,
    },

    finalStack: { gap: 16 },
    mainBtn: {
      height: 72,
      borderRadius: 28,
      justifyContent: "center",
      alignItems: "center",
    },
    mainBtnText: {
      color: "#FFF",
      fontSize: 18,
      fontWeight: "800",
      fontFamily: fonts.extraBold,
    },
    subBtn: {
      height: 72,
      borderRadius: 28,
      borderWidth: 2,
      justifyContent: "center",
      alignItems: "center",
    },
    subBtnText: { fontSize: 18, fontWeight: "800", fontFamily: fonts.bold },
  });

  if (currentStep === 0) {
    return (
      <View
        style={[
          classicOnboardingStyles.splashScreen,
          { backgroundColor: primary },
        ]}
      >
        <StatusBar barStyle="light-content" />
        <Animated.View style={{ opacity: fadeAnim, alignItems: "center" }}>
          <View style={classicOnboardingStyles.splashIconBg}>
            <Image
              source={require("../../../assets/images/alfadatasub.png")}
              style={classicOnboardingStyles.splashIcon}
              resizeMode="contain"
            />
          </View>
          <Text style={classicOnboardingStyles.splashBrand}>
            {Config.APP_NAME.toUpperCase()}
          </Text>
        </Animated.View>
      </View>
    );
  }

  return (
    <SafeAreaView
      style={[
        classicOnboardingStyles.modernSafe,
        { backgroundColor: colors.background },
      ]}
    >
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

      <View style={classicOnboardingStyles.container}>
        <Animated.View
          style={[classicOnboardingStyles.content, { opacity: fadeAnim }]}
        >
          {currentStep <= 3 ? (
            <View style={{ width: "100%", alignItems: "center" }}>
              <ServiceGallery
                type={ONBOARDING_DATA[currentStep - 1].type}
                colors={colors}
                isDarkMode={isDarkMode}
              />

              <View style={classicOnboardingStyles.textStack}>
                <Text
                  style={[
                    classicOnboardingStyles.titleText,
                    { color: colors.textPrimary },
                  ]}
                >
                  {ONBOARDING_DATA[currentStep - 1].title}
                </Text>
                <Text
                  style={[
                    classicOnboardingStyles.bodyText,
                    { color: colors.textSecondary },
                  ]}
                >
                  {ONBOARDING_DATA[currentStep - 1].subtitle}
                </Text>
              </View>

              <View style={classicOnboardingStyles.indicatorRow}>
                {[1, 2, 3].map((s) => (
                  <View
                    key={s}
                    style={[
                      classicOnboardingStyles.indicatorBar,
                      {
                        backgroundColor:
                          currentStep === s ? primary : colors.border,
                        width: currentStep === s ? 32 : 12,
                      },
                    ]}
                  />
                ))}
              </View>
            </View>
          ) : (
            <View style={classicOnboardingStyles.finalStage}>
              <View
                style={[
                  classicOnboardingStyles.finalIconBg,
                  { backgroundColor: primary + "10" },
                ]}
              >
                <Ionicons name="sparkles" size={64} color={primary} />
              </View>
              <Text
                style={[
                  classicOnboardingStyles.finalTitle,
                  { color: colors.textPrimary },
                ]}
              >
                All Set!
              </Text>
              <Text
                style={[
                  classicOnboardingStyles.finalSub,
                  { color: colors.textSecondary },
                ]}
              >
                Experience the most reliable utility payment system in Nigeria.
              </Text>
            </View>
          )}
        </Animated.View>

        <View style={classicOnboardingStyles.footer}>
          {currentStep < 4 ? (
            <View style={classicOnboardingStyles.btnRow}>
              <TouchableOpacity
                style={classicOnboardingStyles.skipBtn}
                onPress={handleSkip}
              >
                <Text
                  style={[
                    classicOnboardingStyles.skipBtnText,
                    { color: colors.textSecondary },
                  ]}
                >
                  Skip
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  classicOnboardingStyles.nextBtn,
                  { backgroundColor: primary },
                ]}
                onPress={handleNext}
              >
                <Text style={classicOnboardingStyles.nextBtnText}>
                  Continue
                </Text>
                <Ionicons name="arrow-forward" size={18} color="#FFF" />
              </TouchableOpacity>
            </View>
          ) : (
            <View style={classicOnboardingStyles.finalStack}>
              <TouchableOpacity
                style={[
                  classicOnboardingStyles.mainBtn,
                  { backgroundColor: primary },
                ]}
                onPress={() => router.push("/(auth)/login")}
              >
                <Text style={classicOnboardingStyles.mainBtnText}>Sign In</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  classicOnboardingStyles.subBtn,
                  { borderColor: primary },
                ]}
                onPress={() => router.push("/(auth)/register")}
              >
                <Text
                  style={[
                    classicOnboardingStyles.subBtnText,
                    { color: isDarkMode ? "#FFFFFF" : primary },
                  ]}
                >
                  Create Account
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
  // Legacy cleanup
});
