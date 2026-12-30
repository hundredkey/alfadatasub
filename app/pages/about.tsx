import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import {
  Image,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View
} from "react-native";
import { Config } from "../../constants/Config";
import { useThemeStore } from "../../store/useThemeStore";

export default function AboutScreen() {
  const router = useRouter();
  const { getColors, primary, secondary, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: "Outfit_300Light",
    regular: "Outfit_400Regular",
    medium: "Outfit_500Medium",
    semiBold: "Outfit_600SemiBold",
    bold: "Outfit_700Bold",
    extraBold: "Outfit_800ExtraBold",
  };
  const colors = getColors();

  const styles = StyleSheet.create({
    safeArea: {
      flex: 1,
      paddingTop: Platform.OS === "android" ? StatusBar.currentHeight : 0,
    },
    header: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingHorizontal: 20,
      paddingVertical: 16,
    },
    backBtn: {
      width: 44,
      height: 44,
      borderRadius: 12,
      justifyContent: "center",
      alignItems: "center",
      elevation: 2,
      shadowColor: "#000",
      shadowOpacity: 0.05,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 8,
    },
    headerTitle: { fontSize: 16, fontWeight: "700", fontFamily: fonts.bold },
    container: { padding: 24 },
    logoSection: { alignItems: "center", marginBottom: 40 },
    logoIcon: {
      width: 100,
      height: 100,
      borderRadius: 30,
      justifyContent: "center",
      alignItems: "center",
      marginBottom: 16,
      elevation: 8,
      shadowColor: "#000",
      shadowOpacity: 0.15,
      shadowOffset: { width: 0, height: 6 },
      shadowRadius: 12,
      backgroundColor: "#FFF",
      overflow: "hidden",
    },
    brandImage: { width: 70, height: 70 },
    appName: {
      fontSize: 28,
      fontWeight: "900",
      letterSpacing: -0.5,
      fontFamily: fonts.extraBold,
    },
    version: {
      fontSize: 14,
      marginTop: 4,
      fontWeight: "600",
      fontFamily: fonts.semiBold,
    },
    card: {
      padding: 24,
      borderRadius: 24,
      marginBottom: 20,
      elevation: 1,
      shadowColor: "#000",
      shadowOpacity: 0.02,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 8,
    },
    cardTitle: {
      fontSize: 18,
      fontWeight: "800",
      marginBottom: 12,
      fontFamily: fonts.extraBold,
    },
    description: {
      fontSize: 15,
      lineHeight: 24,
      fontWeight: "500",
      fontFamily: fonts.semiBold,
    },
    featureRow: {
      flexDirection: "row",
      flexWrap: "wrap",
      marginTop: 24,
      gap: 16,
    },
    featureItem: {
      width: "45%",
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 8,
    },
    featureIcon: {
      width: 36,
      height: 36,
      borderRadius: 10,
      justifyContent: "center",
      alignItems: "center",
      marginRight: 10,
    },
    featureText: { fontSize: 13, fontWeight: "600", fontFamily: fonts.bold },
    copyright: {
      textAlign: "center",
      marginTop: 20,
      fontSize: 12,
      color: "#9CA3AF",
      fontWeight: "600",
      fontFamily: fonts.semiBold,
    },
  });

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.logoSection}>
        <View style={styles.logoIcon}>
          <Image
            source={require("../../assets/images/alfadatasub.png")}
            style={styles.brandImage}
            resizeMode="contain"
          />
        </View>
        <Text style={[styles.appName, { color: colors.textPrimary }]}>
          {Config.APP_NAME}
        </Text>
        <Text style={[styles.version, { color: colors.textSecondary }]}>
          Version {Config.APP_VERSION} (Build {Config.BUILD_NUMBER})
        </Text>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <Text style={[styles.cardTitle, { color: primary }]}>
          What is {Config.APP_NAME}?
        </Text>
        <Text style={[styles.description, { color: colors.textPrimary }]}>
          {Config.APP_NAME} is your ultimate companion for seamless utility
          payments and mobile top-ups in Nigeria. Built for speed and
          reliability, our platform ensures you stay connected at the best
          market rates.
        </Text>

        <View style={styles.featureRow}>
          <FeatureItem icon="wifi" text="Cheap Data Bundles" color="#3B82F6" />
          <FeatureItem icon="call" text="Instant Airtime" color="#10B981" />
          <FeatureItem icon="flash" text="Electricity Bills" color="#F59E0B" />
          <FeatureItem icon="tv" text="Cable TV Sub" color="#8B5CF6" />
        </View>
      </View>

      <View style={[styles.card, { backgroundColor: colors.surface }]}>
        <Text style={[styles.cardTitle, { color: primary }]}>Our Mission</Text>
        <Text style={[styles.description, { color: colors.textPrimary }]}>
          To empower individuals and small businesses with easy access to
          essential digital services, providing a 24/7 automated platform that
          works even when others fail.
        </Text>
      </View>

      <Text style={styles.copyright}>{Config.COPYRIGHT}</Text>
    </ScrollView>
  );
}

const FeatureItem = ({
  icon,
  text,
  color,
}: {
  icon: any;
  text: string;
  color: string;
}) => {
  const { getColors, fonts } = useThemeStore();
  const colors = getColors();
  return (
    <View
      style={{
        width: "45%",
        flexDirection: "row",
        alignItems: "center",
        marginBottom: 8,
      }}
    >
      <View
        style={{
          width: 36,
          height: 36,
          borderRadius: 10,
          justifyContent: "center",
          alignItems: "center",
          marginRight: 10,
          backgroundColor: color + "15",
        }}
      >
        <Ionicons name={icon} size={20} color={color} />
      </View>
      <Text
        style={{
          fontSize: 13,
          fontWeight: "600",
          color: colors.textSecondary,
          fontFamily: fonts.bold,
        }}
      >
        {text}
      </Text>
    </View>
  );
};
