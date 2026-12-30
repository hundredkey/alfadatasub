import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import {
  Dimensions,
  Image,
  Linking,
  Modal,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import Animated, { FadeIn, ZoomIn } from "react-native-reanimated";
import { Config } from "../constants/Config";
import { useThemeStore } from "../store/useThemeStore";

interface UpdateModalProps {
  visible: boolean;
  latestVersion: string;
  updateUrl?: string | null;
  androidStoreUrl?: string | null;
  iosStoreUrl?: string | null;
  apkUrl?: string | null;
  message?: string | null;
  forceUpdate?: boolean;
  onClose?: () => void;
}

const { width } = Dimensions.get("window");

export default function UpdateModal({
  visible,
  latestVersion,
  updateUrl,
  androidStoreUrl,
  iosStoreUrl,
  apkUrl,
  message,
  forceUpdate = false,
  onClose,
}: UpdateModalProps) {
  const { getColors, primary, secondary, isDarkMode } = useThemeStore();
  const colors = getColors();

  if (!visible) return null;

  const storeUrl =
    Platform.OS === "ios"
      ? iosStoreUrl || updateUrl
      : androidStoreUrl || updateUrl || apkUrl;

  const handleUpgrade = () => {
    if (storeUrl) {
      Linking.openURL(storeUrl).catch((err) =>
        console.error("Couldn't load page", err),
      );
    }
  };

  const handleAltDownload = () => {
    if (apkUrl) {
      Linking.openURL(apkUrl).catch((err) =>
        console.error("Couldn't load page", err),
      );
    } else {
      handleUpgrade();
    }
  };

  const handleRequestClose = () => {
    if (forceUpdate) {
      return;
    }
    onClose?.();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="none"
      onRequestClose={handleRequestClose}
    >
      <View style={styles.overlay}>
        <Animated.View
          entering={FadeIn.duration(300)}
          style={[
            StyleSheet.absoluteFill,
            { backgroundColor: "rgba(0,0,0,0.6)" },
          ]}
        />

        <Animated.View
          entering={ZoomIn.duration(400).springify()}
          style={[styles.modalContainer, { backgroundColor: colors.surface }]}
        >
          {/* Header Illustration Container */}
          <View style={styles.illustrationContainer}>
            <LinearGradient
              colors={[primary, secondary]}
              style={styles.illustrationBg}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
            >
              <View style={styles.logoFrame}>
                <Image
                  source={require("../assets/images/alfadatasub.png")}
                  style={styles.brandLogo}
                  resizeMode="contain"
                />
              </View>

              {/* Decorative Circles */}
              <View
                style={[
                  styles.decorCircle,
                  { top: -20, left: -20, width: 80, height: 80 },
                ]}
              />
              <View
                style={[
                  styles.decorCircle,
                  {
                    bottom: -30,
                    right: -30,
                    width: 120,
                    height: 120,
                    opacity: 0.1,
                  },
                ]}
              />

              {!forceUpdate && onClose && (
                <TouchableOpacity style={styles.closeBtn} onPress={onClose}>
                  <Ionicons name="close" size={24} color="#FFF" />
                </TouchableOpacity>
              )}
            </LinearGradient>
          </View>

          {/* Content */}
          <View style={styles.content}>
            <Text style={[styles.title, { color: colors.textPrimary }]}>
              Discover a {"\n"}New Version
            </Text>
            <View
              style={[styles.versionBadge, { backgroundColor: primary + "15" }]}
            >
              <Text
                style={[
                  styles.versionLabel,
                  { color: isDarkMode ? "#FFFFFF" : primary },
                ]}
              >
                {Config.APP_NAME} {latestVersion || "v1.0.0"}
              </Text>
            </View>

            <Text style={[styles.description, { color: colors.textSecondary }]}>
              {message ||
                "Upgrade your app to the latest version to enhance account security and enjoy better services!"}
            </Text>

            <TouchableOpacity
              style={styles.upgradeBtn}
              onPress={handleUpgrade}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={[primary, secondary]}
                style={styles.gradient}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
              >
                <Text style={styles.upgradeBtnText}>Upgrade Now</Text>
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.altLink}
              onPress={handleAltDownload}
            >
              <Text
                style={[styles.altLinkText, { color: colors.textSecondary }]}
              >
                Can't install from Google Play? {"\n"}
                <Text
                  style={{
                    color: isDarkMode ? "#FFFFFF" : primary,
                    fontWeight: "800",
                  }}
                >
                  Click Here
                </Text>
              </Text>
            </TouchableOpacity>
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 24,
  },
  modalContainer: {
    width: "100%",
    maxWidth: 340,
    borderRadius: 32,
    overflow: "hidden",
  },
  illustrationContainer: {
    height: 180,
    width: "100%",
    overflow: "hidden",
  },
  illustrationBg: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  logoFrame: {
    width: 140,
    height: 140,
    justifyContent: "center",
    alignItems: "center",
  },
  brandLogo: {
    width: 120,
    height: 120,
  },
  rocketIcon: {
    position: "absolute",
    top: -10,
    right: -20,
    width: 50,
    height: 50,
    borderRadius: 25,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#FFF",
    transform: [{ rotate: "45deg" }],
  },
  plusIcon: {
    position: "absolute",
    bottom: 10,
    left: -15,
    backgroundColor: "#FFF",
    width: 28,
    height: 28,
    borderRadius: 14,
    justifyContent: "center",
    alignItems: "center",
  },
  decorCircle: {
    position: "absolute",
    borderRadius: 100,
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  closeBtn: {
    position: "absolute",
    top: 15,
    right: 15,
    padding: 5,
    zIndex: 10,
  },
  content: {
    padding: 30,
    alignItems: "center",
  },
  title: {
    fontSize: 26,
    fontWeight: "900",
    textAlign: "center",
    lineHeight: 32,
    marginBottom: 12,
  },
  versionBadge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 10,
    marginBottom: 20,
  },
  versionLabel: {
    fontSize: 12,
    fontWeight: "800",
  },
  description: {
    fontSize: 14,
    lineHeight: 22,
    textAlign: "center",
    fontWeight: "500",
    marginBottom: 30,
    paddingHorizontal: 10,
  },
  upgradeBtn: {
    width: "100%",
    height: 56,
    borderRadius: 28,
    overflow: "hidden",
    marginBottom: 20,
    elevation: 4,
    shadowColor: "#000",
    shadowOpacity: 0.3,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  gradient: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  upgradeBtnText: {
    color: "#FFF",
    fontSize: 17,
    fontWeight: "800",
  },
  altLink: {
    padding: 10,
  },
  altLinkText: {
    fontSize: 12,
    textAlign: "center",
    fontWeight: "600",
    lineHeight: 18,
  },
});
