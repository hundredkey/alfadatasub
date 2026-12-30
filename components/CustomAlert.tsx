import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect } from "react";
import {
  Animated,
  Clipboard,
  Dimensions,
  Modal,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { AlertButton, useAlertStore } from "../store/useAlertStore";
import { useThemeStore } from "../store/useThemeStore";

const { width } = Dimensions.get("window");

export const CustomAlert = () => {
  const { visible, title, message, type, buttons, hideAlert, copyableValue } =
    useAlertStore();
  const { getColors, isDarkMode, primary } = useThemeStore();
  const colors = getColors();

  const [copied, setCopied] = React.useState(false);
  const copyFeedbackAnim = React.useRef(new Animated.Value(0)).current;

  const scaleValue = React.useRef(new Animated.Value(0)).current;
  const opacityValue = React.useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (visible) {
      if (type === "error")
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      else if (type === "success")
        Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      else Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);

      Animated.parallel([
        Animated.spring(scaleValue, {
          toValue: 1,
          useNativeDriver: true,
          tension: 60,
          friction: 8,
        }),
        Animated.timing(opacityValue, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      Animated.parallel([
        Animated.timing(scaleValue, {
          toValue: 0.9,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(opacityValue, {
          toValue: 0,
          duration: 200,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [visible, type]);

  if (!visible) return null;

  const getIcon = () => {
    switch (type) {
      case "success":
        return {
          name: "checkmark-circle" as const,
          color: "#10B981",
          bg: ["#10B981", "#059669"] as const,
        };
      case "error":
        return {
          name: "close-circle" as const,
          color: "#EF4444",
          bg: ["#EF4444", "#DC2626"] as const,
        };
      case "warning":
        return {
          name: "warning" as const,
          color: "#F59E0B",
          bg: ["#F59E0B", "#D97706"] as const,
        };
      default:
        return {
          name: "information-circle" as const,
          color: primary,
          bg: [primary, primary] as const,
        };
    }
  };

  const iconInfo = getIcon();

  const handleButtonPress = (button: AlertButton) => {
    if (button.onPress) {
      button.onPress();
    }
    setCopied(false);
    hideAlert();
  };

  const handleCopy = () => {
    if (!copyableValue) return;
    Clipboard.setString(copyableValue);
    setCopied(true);
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy);

    Animated.sequence([
      Animated.timing(copyFeedbackAnim, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.delay(1500),
      Animated.timing(copyFeedbackAnim, {
        toValue: 0,
        duration: 300,
        useNativeDriver: true,
      }),
    ]).start(() => setCopied(false));
  };

  return (
    <Modal
      transparent
      visible={visible}
      animationType="none"
      onRequestClose={hideAlert}
    >
      <View style={styles.overlay}>
        <Animated.View
          style={[
            styles.backdrop,
            {
              opacity: opacityValue,
              backgroundColor: isDarkMode
                ? "rgba(0,0,0,0.85)"
                : "rgba(0,0,0,0.45)",
            },
          ]}
        />

        <Animated.View
          style={[
            styles.alertContainer,
            {
              backgroundColor: colors.surface,
              opacity: opacityValue,
              transform: [{ scale: scaleValue }],
            },
          ]}
        >
          {/* Main Content Area */}
          <View style={styles.content}>
            {/* Themed Icon Container */}
            <View style={styles.iconWrapper}>
              <LinearGradient
                colors={[iconInfo.color + "20", iconInfo.color + "10"]}
                style={styles.iconBackground}
              >
                <Ionicons
                  name={iconInfo.name}
                  size={60}
                  color={iconInfo.color}
                />
              </LinearGradient>
            </View>

            <Text style={[styles.title, { color: colors.textPrimary }]}>
              {title}
            </Text>
            <Text style={[styles.message, { color: colors.textSecondary }]}>
              {message}
            </Text>

            {copyableValue && (
              <TouchableOpacity
                style={[
                  styles.copyPill,
                  {
                    backgroundColor: colors.background,
                    borderColor: primary + "40",
                  },
                ]}
                activeOpacity={0.7}
                onPress={handleCopy}
              >
                <View
                  style={[styles.copyIconBox, { backgroundColor: primary }]}
                >
                  <Ionicons name="copy-outline" size={16} color="#FFF" />
                </View>
                <Text
                  style={[styles.copyValueText, { color: colors.textPrimary }]}
                >
                  {copyableValue}
                </Text>
                <Animated.View
                  style={[
                    styles.copiedOverlay,
                    { opacity: copyFeedbackAnim, backgroundColor: primary },
                  ]}
                >
                  <Text style={styles.copiedText}>Copied!</Text>
                </Animated.View>
              </TouchableOpacity>
            )}
          </View>

          {/* Buttons Area */}
          <View
            style={[styles.footer, { borderTopColor: colors.border + "30" }]}
          >
            {buttons.map((btn, index) => {
              const isDestructive = btn.style === "destructive";
              const isCancel = btn.style === "cancel";
              const isPrimary = btn.style === "default" || buttons.length === 1;

              let bgColor: string | undefined;
              if (isPrimary) bgColor = primary;
              else if (isDestructive) bgColor = "#EF4444";
              else if (isCancel) bgColor = colors.border + "60";

              let textColor: string;
              if (isPrimary || isDestructive) textColor = "#FFFFFF";
              else textColor = colors.textSecondary;

              return (
                <TouchableOpacity
                  key={index}
                  activeOpacity={0.7}
                  style={[
                    styles.button,
                    { backgroundColor: bgColor },
                    index > 0 && { marginTop: 8 },
                  ]}
                  onPress={() => handleButtonPress(btn)}
                >
                  <Text style={[styles.buttonText, { color: textColor }]}>
                    {btn.text}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
  },
  alertContainer: {
    width: width * 0.82,
    borderRadius: 32,
    paddingTop: 36,
    paddingBottom: 24,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.15,
    shadowRadius: 30,
    elevation: 20,
  },
  content: {
    paddingHorizontal: 28,
    alignItems: "center",
  },
  iconWrapper: {
    marginBottom: 20,
    justifyContent: "center",
    alignItems: "center",
  },
  iconBackground: {
    width: 100,
    height: 100,
    borderRadius: 50,
    justifyContent: "center",
    alignItems: "center",
  },
  title: {
    fontSize: 22,
    fontWeight: "900",
    textAlign: "center",
    marginBottom: 10,
    letterSpacing: 0.3,
  },
  message: {
    fontSize: 15,
    textAlign: "center",
    lineHeight: 22,
    fontWeight: "500",
    marginBottom: 12,
  },
  footer: {
    paddingHorizontal: 24,
    marginTop: 16,
  },
  button: {
    width: "100%",
    paddingVertical: 16,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
  },
  primaryButton: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  buttonText: {
    fontSize: 16,
    fontWeight: "800",
  },
  copyPill: {
    flexDirection: "row",
    alignItems: "center",
    padding: 6,
    paddingRight: 16,
    borderRadius: 16,
    borderWidth: 1.5,
    borderStyle: "dashed",
    marginTop: 12,
    position: "relative",
    overflow: "hidden",
    minWidth: 180,
  },
  copyIconBox: {
    width: 32,
    height: 32,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  copyValueText: {
    fontSize: 18,
    fontWeight: "900",
    letterSpacing: 2,
  },
  copiedOverlay: {
    ...StyleSheet.absoluteFill,
    alignItems: "center",
    justifyContent: "center",
  },
  copiedText: {
    color: "#FFF",
    fontWeight: "800",
    fontSize: 14,
  },
});
