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
  require("../../../assets/images/cable/netflix.png"),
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
    title: "Fast Airtime & Data",
    subtitle:
      "Stay connected with instant top-ups for MTN, Airtel, Glo, and 9mobile. Lightning fast and reliable.",
  },
  {
    type: "cable",
    title: "Unlimited Entertainment",
    subtitle:
      "Renew your DStv, GOtv, and StarTimes subscriptions or pay for Showmax and Netflix in seconds.",
  },
  {
    type: "electricity",
    title: "Reliable Utility Payments",
    subtitle:
      "Pay your electricity bills for Ikeja, Eko, Abuja, Ibadan, and other Discos from the comfort of your home.",
  },
];

const ServiceCollage = ({
  type,
  colors,
  isDarkMode,
  primary,
  fonts,
}: {
  type: string;
  colors: any;
  isDarkMode: boolean;
  primary: string;
  fonts: any;
}) => {
  const collageStyles = StyleSheet.create({
    collageContainer: {
      width: width * 0.8,
      height: width * 0.8,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 40,
    },
    grid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 16,
      justifyContent: "center",
      width: "100%",
    },
    logoBox: {
      width: width * 0.35,
      height: width * 0.35,
      borderRadius: 24,
      padding: 16,
      justifyContent: "center",
      alignItems: "center",
      shadowColor: "#000",
      shadowRadius: 10,
      elevation: 2,
    },
    logoImg: { width: "85%", height: "85%" },
    absoluteLogo: {
      position: "absolute",
      top: "50%",
      left: "50%",
      transform: [
        { translateX: -(width * 0.175) },
        { translateY: -(width * 0.175) },
      ],
      zIndex: 10,
      shadowOpacity: 0.1,
      elevation: 5,
    },
  });

  const renderContent = () => {
    switch (type) {
      case "networks":
        return (
          <View style={collageStyles.grid}>
            {NETWORKS.map((img, i) => (
              <View
                key={i}
                style={[
                  collageStyles.logoBox,
                  {
                    backgroundColor: isDarkMode
                      ? colors.inputBg
                      : `${primary}10`,
                    shadowOpacity: isDarkMode ? 0 : 0.05,
                  },
                ]}
              >
                <Image
                  source={img}
                  style={collageStyles.logoImg}
                  resizeMode="contain"
                />
              </View>
            ))}
          </View>
        );
      case "cable":
        return (
          <View style={collageStyles.grid}>
            {CABLES.slice(0, 4).map((img, i) => (
              <View
                key={i}
                style={[
                  collageStyles.logoBox,
                  {
                    backgroundColor: isDarkMode
                      ? colors.inputBg
                      : `${primary}10`,
                    shadowOpacity: isDarkMode ? 0 : 0.05,
                  },
                ]}
              >
                <Image
                  source={img}
                  style={collageStyles.logoImg}
                  resizeMode="contain"
                />
              </View>
            ))}
            <View
              style={[
                collageStyles.logoBox,
                collageStyles.absoluteLogo,
                {
                  backgroundColor: isDarkMode ? colors.border : "#F8FAFC",
                  shadowOpacity: isDarkMode ? 0 : 0.1,
                },
              ]}
            >
              <Image
                source={CABLES[4]}
                style={collageStyles.logoImg}
                resizeMode="contain"
              />
            </View>
          </View>
        );
      case "electricity":
        return (
          <View style={collageStyles.grid}>
            {DISCOS.map((img, i) => (
              <View
                key={i}
                style={[
                  collageStyles.logoBox,
                  {
                    backgroundColor: isDarkMode
                      ? colors.inputBg
                      : `${primary}10`,
                    shadowOpacity: isDarkMode ? 0 : 0.05,
                  },
                ]}
              >
                <Image
                  source={img}
                  style={collageStyles.logoImg}
                  resizeMode="contain"
                />
              </View>
            ))}
          </View>
        );
      default:
        return null;
    }
  };

  return <View style={collageStyles.collageContainer}>{renderContent()}</View>;
};

export default function MinimalOnboarding({
  colors,
  primary,
  isDarkMode,
}: any) {
  const router = useRouter();
  const { fonts } = useThemeStore();
  const [currentStep, setCurrentStep] = useState(0);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const slideAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (currentStep === 0) {
      const timer = setTimeout(() => {
        handleNext();
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [currentStep]);

  const handleNext = () => {
    if (currentStep < 3) {
      Animated.parallel([
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 300,
          useNativeDriver: true,
        }),
        Animated.timing(slideAnim, {
          toValue: -width,
          duration: 300,
          useNativeDriver: true,
        }),
      ]).start(() => {
        setCurrentStep((prev) => prev + 1);
        slideAnim.setValue(width);
        Animated.parallel([
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }),
          Animated.timing(slideAnim, {
            toValue: 0,
            duration: 300,
            useNativeDriver: true,
          }),
        ]).start();
      });
    }
  };

  const handleSkip = () => setCurrentStep(3);

  const minimalOnboardingStyles = StyleSheet.create({
    safeArea: { flex: 1 },
    splashContainer: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
    },
    splashLogo: { width: 160, height: 160, marginBottom: 20 },
    splashBrand: {
      color: "#FFF",
      fontSize: 28,
      fontWeight: "900",
      letterSpacing: 4,
      fontFamily: fonts.extraBold,
    },
    container: { flex: 1, paddingHorizontal: 24, paddingVertical: 20 },
    header: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 40,
    },
    tinyLogo: { width: 24, height: 24, marginRight: 8 },
    tinyBrand: { fontSize: 18, fontWeight: "800", fontFamily: fonts.extraBold },
    content: { flex: 1, alignItems: "center", justifyContent: "center" },
    textStack: { width: "100%", alignItems: "center" },
    dotContainer: { flexDirection: "row", marginBottom: 24, gap: 8 },
    dot: { height: 8, width: 8, borderRadius: 4 },
    title: {
      fontSize: 26,
      fontWeight: "900",
      textAlign: "center",
      marginBottom: 16,
      fontFamily: fonts.extraBold,
    },
    subtitle: {
      fontSize: 15,
      textAlign: "center",
      lineHeight: 22,
      paddingHorizontal: 10,
      fontFamily: fonts.medium,
    },
    footer: { marginTop: 40, gap: 12, paddingBottom: 20 },
    primaryBtn: {
      height: 58,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
    },
    primaryText: {
      color: "#FFF",
      fontSize: 18,
      fontWeight: "700",
      fontFamily: fonts.bold,
    },
    skipBtn: { alignItems: "center", paddingVertical: 12 },
    skipText: { fontSize: 16, fontWeight: "600", fontFamily: fonts.bold },
    secondaryBtn: {
      height: 58,
      borderRadius: 16,
      justifyContent: "center",
      alignItems: "center",
      borderWidth: 1,
    },
    secondaryText: { fontSize: 16, fontWeight: "700", fontFamily: fonts.bold },
  });

  if (currentStep === 0) {
    return (
      <View
        style={[
          minimalOnboardingStyles.splashContainer,
          { backgroundColor: colors.background },
        ]}
      >
        <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
        <Animated.View style={{ opacity: fadeAnim, alignItems: "center" }}>
          <Image
            source={require("../../../assets/images/alfadatasub.png")}
            style={minimalOnboardingStyles.splashLogo}
            resizeMode="contain"
          />
          <Text
            style={[
              minimalOnboardingStyles.splashBrand,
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

  return (
    <SafeAreaView
      style={[
        minimalOnboardingStyles.safeArea,
        { backgroundColor: colors.background },
      ]}
    >
      <StatusBar barStyle={isDarkMode ? "light-content" : "dark-content"} />
      <View style={minimalOnboardingStyles.container}>
        <View style={minimalOnboardingStyles.header}>
          <Image
            source={require("../../../assets/images/alfadatasub.png")}
            style={minimalOnboardingStyles.tinyLogo}
            resizeMode="contain"
          />
          <Text
            style={[
              minimalOnboardingStyles.tinyBrand,
              { color: colors.textPrimary },
            ]}
          >
            {Config.APP_NAME}
          </Text>
        </View>

        <Animated.View
          style={[
            minimalOnboardingStyles.content,
            { opacity: fadeAnim, transform: [{ translateX: slideAnim }] },
          ]}
        >
          <ServiceCollage
            type={data.type}
            colors={colors}
            isDarkMode={isDarkMode}
            primary={primary}
            fonts={fonts}
          />

          <View style={minimalOnboardingStyles.textStack}>
            <View style={minimalOnboardingStyles.dotContainer}>
              {[1, 2, 3].map((s) => (
                <View
                  key={s}
                  style={[
                    minimalOnboardingStyles.dot,
                    {
                      backgroundColor:
                        currentStep === s ? primary : colors.border,
                    },
                    currentStep === s && { width: 24 },
                  ]}
                />
              ))}
            </View>
            <Text
              style={[
                minimalOnboardingStyles.title,
                { color: colors.textPrimary },
              ]}
            >
              {data.title}
            </Text>
            <Text
              style={[
                minimalOnboardingStyles.subtitle,
                { color: colors.textSecondary },
              ]}
            >
              {data.subtitle}
            </Text>
          </View>
        </Animated.View>

        <View style={minimalOnboardingStyles.footer}>
          {currentStep < 3 ? (
            <>
              <TouchableOpacity
                style={[
                  minimalOnboardingStyles.primaryBtn,
                  { backgroundColor: primary },
                ]}
                onPress={handleNext}
              >
                <Text style={minimalOnboardingStyles.primaryText}>Next</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={minimalOnboardingStyles.skipBtn}
                onPress={handleSkip}
              >
                <Text
                  style={[
                    minimalOnboardingStyles.skipText,
                    { color: colors.textSecondary },
                  ]}
                >
                  Skip
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <>
              <TouchableOpacity
                style={[
                  minimalOnboardingStyles.primaryBtn,
                  { backgroundColor: primary },
                ]}
                onPress={() => router.push("/(auth)/login")}
              >
                <Text style={minimalOnboardingStyles.primaryText}>Sign in</Text>
              </TouchableOpacity>
              <TouchableOpacity
                style={[
                  minimalOnboardingStyles.secondaryBtn,
                  { borderColor: colors.border },
                ]}
                onPress={() => router.push("/(auth)/register")}
              >
                <Text
                  style={[
                    minimalOnboardingStyles.secondaryText,
                    { color: colors.textPrimary },
                  ]}
                >
                  Sign up
                </Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  // Legacy cleanup
});
