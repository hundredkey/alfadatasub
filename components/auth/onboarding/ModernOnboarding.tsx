import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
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
import { Config } from "../../../constants/Config";

import { useThemeStore } from "../../../store/useThemeStore";

const { width, height } = Dimensions.get("window");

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
    title: "Instant Top-ups",
    subtitle:
      "Recharge airtime and data across all major networks in a blink. Stay connected, always.",
    icon: "flash-outline",
  },
  {
    type: "cable",
    title: "Pure Entertainment",
    subtitle:
      "Pay for your favorite TV shows and streaming services with zero stress. DStv, Netflix & more.",
    icon: "tv-outline",
  },
  {
    type: "electricity",
    title: "Unlimited Power",
    subtitle:
      "Manage electricity bills for all major Discos from your phone. Simple and reliable.",
    icon: "bulb-outline",
  },
];

const ModernCollage = ({ type, colors, primary, secondary, fonts }: any) => {
  const floatAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(floatAnim, {
          toValue: 1,
          duration: 2000,
          useNativeDriver: true,
        isInteraction: false,
        }),
        Animated.timing(floatAnim, {
          toValue: 0,
          duration: 2000,
          useNativeDriver: true,
        isInteraction: false,
        }),
      ]),
    ).start();
  }, []);

  const translateY = floatAnim.interpolate({
    inputRange: [0, 1],
    outputRange: [0, -10],
  });

  const getLogos = () => {
    if (type === "networks") return NETWORKS;
    if (type === "cable") return CABLES;
    if (type === "electricity") return DISCOS;
    return [];
  };

  const collageStyles = StyleSheet.create({
    collageContainer: {
      width: width * 0.85,
      height: width * 0.85,
      justifyContent: "center",
      alignItems: "center",
    },
    modernGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 24,
      justifyContent: "center",
      alignItems: "center",
      width: "100%",
    },
    modernLogoBox: {
      width: width * 0.35,
      height: width * 0.35,
      borderRadius: 40,
      padding: 25,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
      shadowColor: "#000",
      shadowOpacity: 0.1,
      shadowRadius: 20,
    },
    modernLogoImg: { width: "80%", height: "80%" },
    centerIconPill: {
      position: "absolute",
      width: 72,
      height: 72,
      borderRadius: 36,
      justifyContent: "center",
      alignItems: "center",
      elevation: 12,
      shadowColor: "#000",
      shadowOpacity: 0.3,
      shadowOffset: { width: 0, height: 8 },
      shadowRadius: 15,
    },
  });

  return (
    <View style={collageStyles.collageContainer}>
      <Animated.View
        style={[collageStyles.modernGrid, { transform: [{ translateY }] }]}
      >
        {getLogos().map((img, i) => (
          <View
            key={i}
            style={[
              collageStyles.modernLogoBox,
              {
                backgroundColor: "rgba(255,255,255,0.1)",
                borderColor: "rgba(255,255,255,0.2)",
              },
            ]}
          >
            <Image
              source={img}
              style={collageStyles.modernLogoImg}
              resizeMode="contain"
            />
          </View>
        ))}
        <LinearGradient
          colors={[secondary, primary]}
          style={collageStyles.centerIconPill}
        >
          <Ionicons
            name={ONBOARDING_DATA.find((d) => d.type === type)?.icon as any}
            size={30}
            color="#FFF"
          />
        </LinearGradient>
      </Animated.View>
    </View>
  );
};

export default function ModernOnboarding({
  colors,
  primary,
  secondary,
  isDarkMode,
}: any) {
  const router = useRouter();
  const { fonts } = useThemeStore();
  const [currentStep, setCurrentStep] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;
  const isAnimating = useRef(false);

  useEffect(() => {
    if (currentStep === 0) {
      const timer = setTimeout(() => handleNext(), 2000);
      return () => clearTimeout(timer);
    }
  }, [currentStep]);

  const handleNext = () => {
    if (isAnimating.current || currentStep >= 3) return;

    isAnimating.current = true;
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 400,
        useNativeDriver: true,
        isInteraction: false,
      }),
      Animated.spring(slideAnim, {
        toValue: -width,
        friction: 8,
        tension: 40,
        useNativeDriver: true,
      }),
    ]).start(() => {
      setCurrentStep((prev) => Math.min(prev + 1, 3));
      slideAnim.setValue(width);
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 400,
          useNativeDriver: true,
        isInteraction: false,
        }),
        Animated.spring(slideAnim, {
          toValue: 0,
          friction: 8,
          tension: 40,
          useNativeDriver: true,
        }),
      ]).start(() => {
        isAnimating.current = false;
      });
    });
  };

  const handleSkip = () => {
    if (isAnimating.current) return;
    setCurrentStep(3);
  };

  const onboardingStyles = StyleSheet.create({
    modernSafe: { flex: 1 },
    modernSplash: { flex: 1, justifyContent: "center", alignItems: "center" },
    modernSplashIcon: { width: 150, height: 150, marginBottom: 24 },
    modernSplashBrand: {
      color: "#FFF",
      fontSize: 32,
      fontWeight: "900",
      letterSpacing: 6,
      fontFamily: fonts.extraBold,
    },
    modernSplashTagline: {
      color: "rgba(255,255,255,0.7)",
      fontSize: 14,
      fontWeight: "600",
      marginTop: 8,
      fontFamily: fonts.semiBold,
    },

    modernBlob: {
      position: "absolute",
      width: 400,
      height: 400,
      borderRadius: 200,
      opacity: 0.15,
    },
    modernContainer: { flex: 1, paddingHorizontal: 32, paddingVertical: 20 },
    modernHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 20,
    },
    modernTinyLogo: { width: 32, height: 32, marginRight: 12 },
    modernTinyBrand: {
      fontSize: 22,
      fontWeight: "900",
      letterSpacing: 2,
      fontFamily: fonts.extraBold,
    },

    modernContent: { flex: 1, alignItems: "center", justifyContent: "center" },
    modernTextStack: { width: "100%", alignItems: "center", marginTop: 50 },
    modernTitle: {
      fontSize: 36,
      fontWeight: "900",
      textAlign: "center",
      marginBottom: 15,
      letterSpacing: -1,
      fontFamily: fonts.extraBold,
    },
    modernSubtitle: {
      fontSize: 16,
      textAlign: "center",
      lineHeight: 26,
      paddingHorizontal: 15,
      opacity: 0.7,
      fontWeight: "500",
      fontFamily: fonts.medium,
    },
    modernDotContainer: { flexDirection: "row", marginTop: 40, gap: 12 },
    modernDot: { height: 6, width: 6, borderRadius: 3 },

    modernFooter: { marginTop: 40, paddingBottom: 30 },
    btnRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
    },
    modernSkipBtn: { padding: 16 },
    modernSkipText: {
      fontSize: 16,
      fontWeight: "800",
      opacity: 0.5,
      fontFamily: fonts.bold,
    },
    modernNextBtn: { width: 80, height: 80 },
    modernNextGrad: {
      flex: 1,
      borderRadius: 40,
      justifyContent: "center",
      alignItems: "center",
      elevation: 10,
      shadowColor: "#000",
      shadowOpacity: 0.3,
      shadowOffset: { width: 0, height: 5 },
      shadowRadius: 10,
    },

    modernPrimaryBtn: {
      height: 68,
      borderRadius: 28,
      justifyContent: "center",
      alignItems: "center",
      elevation: 8,
      shadowColor: "#000",
      shadowOpacity: 0.3,
      shadowOffset: { width: 0, height: 10 },
      shadowRadius: 20,
    },
    modernPrimaryText: {
      color: "#FFF",
      fontSize: 18,
      fontWeight: "900",
      letterSpacing: 0.5,
      fontFamily: fonts.extraBold,
    },
    modernSecondaryBtn: {
      height: 68,
      borderRadius: 28,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 2,
    },
    modernSecondaryText: {
      fontSize: 16,
      fontWeight: "900",
      fontFamily: fonts.bold,
    },
  });

  if (currentStep === 0) {
    return (
      <LinearGradient
        colors={[primary, secondary]}
        style={onboardingStyles.modernSplash}
      >
        <StatusBar barStyle="light-content" />
        <Animated.View style={{ opacity: fadeAnim, alignItems: "center" }}>
          <View style={onboardingStyles.modernSplashIcon}>
            <Image
              source={require("../../../assets/images/alfadatasub.png")}
              style={{ width: "100%", height: "100%" }}
              resizeMode="contain"
            />
          </View>
          <Text style={onboardingStyles.modernSplashBrand}>
            {Config.APP_NAME.toUpperCase()}
          </Text>
          <Text style={onboardingStyles.modernSplashTagline}>
            Modern Banking for Everyone
          </Text>
        </Animated.View>
      </LinearGradient>
    );
  }

  const data = ONBOARDING_DATA[currentStep - 1] || ONBOARDING_DATA[0];

  return (
    <View
      style={[
        onboardingStyles.modernSafe,
        { backgroundColor: colors.background },
      ]}
    >
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />

      {/* Premium Background Elements */}
      <View
        style={[
          onboardingStyles.modernBlob,
          { top: -100, left: -100, backgroundColor: primary + "20" },
        ]}
      />
      <View
        style={[
          onboardingStyles.modernBlob,
          { bottom: -150, right: -100, backgroundColor: secondary + "15" },
        ]}
      />

      <View style={onboardingStyles.modernContainer}>
        <View style={onboardingStyles.modernHeader}>
          <Image
            source={require("../../../assets/images/alfadatasub.png")}
            style={onboardingStyles.modernTinyLogo}
            resizeMode="contain"
          />
          <Text
            style={[
              onboardingStyles.modernTinyBrand,
              { color: colors.textPrimary },
            ]}
          >
            {Config.APP_NAME}
          </Text>
        </View>

        <Animated.View
          style={[
            onboardingStyles.modernContent,
            { opacity: fadeAnim, transform: [{ translateX: slideAnim }] },
          ]}
        >
          <ModernCollage
            type={data.type}
            colors={colors}
            primary={primary}
            secondary={secondary}
            fonts={fonts}
          />

          <View style={onboardingStyles.modernTextStack}>
            <Text
              style={[
                onboardingStyles.modernTitle,
                { color: colors.textPrimary },
              ]}
            >
              {data.title}
            </Text>
            <Text
              style={[
                onboardingStyles.modernSubtitle,
                { color: colors.textSecondary },
              ]}
            >
              {data.subtitle}
            </Text>

            <View style={onboardingStyles.modernDotContainer}>
              {[1, 2, 3].map((s) => (
                <View
                  key={s}
                  style={[
                    onboardingStyles.modernDot,
                    {
                      backgroundColor:
                        currentStep === s ? primary : colors.border,
                    },
                    currentStep === s && { width: 32 },
                  ]}
                />
              ))}
            </View>
          </View>
        </Animated.View>

        <View style={onboardingStyles.modernFooter}>
          {currentStep < 3 ? (
            <View style={onboardingStyles.btnRow}>
              <TouchableOpacity
                style={onboardingStyles.modernSkipBtn}
                onPress={handleSkip}
              >
                <Text
                  style={[
                    onboardingStyles.modernSkipText,
                    { color: colors.textSecondary },
                  ]}
                >
                  Skip
                </Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={onboardingStyles.modernNextBtn}
                onPress={handleNext}
              >
                <LinearGradient
                  colors={[primary, secondary]}
                  style={onboardingStyles.modernNextGrad}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Ionicons name="arrow-forward" size={24} color="#FFF" />
                </LinearGradient>
              </TouchableOpacity>
            </View>
          ) : (
            <View style={{ gap: 16 }}>
              <TouchableOpacity onPress={() => router.push("/(auth)/login")}>
                <LinearGradient
                  colors={[primary, secondary]}
                  style={onboardingStyles.modernPrimaryBtn}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                >
                  <Text style={onboardingStyles.modernPrimaryText}>
                    Sign in to Wallet
                  </Text>
                </LinearGradient>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  onboardingStyles.modernSecondaryBtn,
                  { borderColor: colors.border },
                ]}
                onPress={() => router.push("/(auth)/register")}
              >
                <Text
                  style={[
                    onboardingStyles.modernSecondaryText,
                    { color: colors.textPrimary },
                  ]}
                >
                  Create New Account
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
