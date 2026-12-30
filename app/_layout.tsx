import { Stack, useRootNavigationState, useRouter, useSegments } from "expo-router";
import { StatusBar } from "expo-status-bar";
import "react-native-reanimated";

import { CustomAlert } from "@/components/CustomAlert";
import FloatingHelpButton from "@/components/FloatingHelpButton";
import { NetworkToast } from "@/components/NetworkToast";
import UpdateModal from "@/components/UpdateModal";
import { useColorScheme } from "@/hooks/use-color-scheme";
import {
  Outfit_300Light,
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_800ExtraBold,
  useFonts,
} from "@expo-google-fonts/outfit";
import * as SplashScreen from "expo-splash-screen";
import React, { useEffect, useRef } from "react";
import { AppState, View } from "react-native";
import apiClient from "../api/client";
import { useAuthStore } from "../store/useAuthStore";
import { isAppLockBypassed } from "../utils/appLockGuard";
import { useThemeStore } from "../store/useThemeStore";
import ErrorBoundary from "../components/ErrorBoundary";
import { registerForPushNotificationsAsync } from "../utils/notifications";

// Keep the splash screen visible while we fetch resources
SplashScreen.preventAutoHideAsync().catch(() => {});

export const unstable_settings = {
  initialRouteName: "index",
};

export default function RootLayout() {
  const { user, token: authToken } = useAuthStore();
  const {
    fetchTheme,
    checkAppVersion,
    isDarkMode,
    getColors,
    themeMode,
    setThemeMode,
    isLoaded: isThemeLoaded,
    latestVersion,
    updateAvailable,
    mustUpdate,
    androidStoreUrl,
    iosStoreUrl,
    updateUrl,
    apkUrl,
    updateMessage,
  } = useThemeStore();
  const [updateDismissed, setUpdateDismissed] = React.useState(false);
  const colors = getColors();
  const systemColorScheme = useColorScheme();

  const [fontsLoaded, fontError] = useFonts({
    Outfit_300Light,
    Outfit_400Regular,
    Outfit_500Medium,
    Outfit_600SemiBold,
    Outfit_700Bold,
    Outfit_800ExtraBold,
  useFonts,
  });

  const [fontTimeoutReady, setFontTimeoutReady] = React.useState(false);
  const isAppReady = fontsLoaded || Boolean(fontError) || fontTimeoutReady;

  useEffect(() => {
    const timer = setTimeout(() => setFontTimeoutReady(true), 2000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    fetchTheme();
    const timer = setTimeout(() => {
      checkAppVersion();
    }, 1500);
    return () => clearTimeout(timer);
  }, [fetchTheme, checkAppVersion]);

  useEffect(() => {
    if (isAppReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [isAppReady]);

  useEffect(() => {
    if (themeMode === "system") {
      setThemeMode("system");
    }
  }, [systemColorScheme, themeMode, setThemeMode]);

  // Handle Push Notifications Registration
  useEffect(() => {
    if (user && authToken) {
      const setupNotifications = async () => {
        try {
          const pushToken = await registerForPushNotificationsAsync();
          if (pushToken) {
            console.log("Push Token Generated:", pushToken);
            // Sync with backend as requested
            await apiClient.post("/save-push-token", {
              user_id: user.id,
              push_token: pushToken,
            });
          }
        } catch (error) {
          console.error("Push Notification Setup error:", error);
        }
      };

      const timer = setTimeout(() => {
        setupNotifications();
      }, 1500);
      return () => clearTimeout(timer);
    }
  }, [user?.id, authToken]);

  const appState = useRef(AppState.currentState);
  const wentToBackgroundRef = useRef(false);
  const lastTouchUpdateRef = useRef(0);
  const { lastActive, updateLastActive, lock, appLockMode } = useAuthStore();
  const effectiveLockMode = appLockMode || "30m";

  const handleUserActivity = () => {
    if (!authToken) return;
    const now = Date.now();
    if (now - lastTouchUpdateRef.current > 15000) {
      lastTouchUpdateRef.current = now;
      updateLastActive();
    }
  };
  const segments = useSegments();
  const router = useRouter();
  const rootNavigationState = useRootNavigationState();

  useEffect(() => {
    const inAuthGroup = segments[0] === "(auth)";
    const isRootIndex = !segments[0];

    if (!rootNavigationState?.key || !isAppReady) return; if (!authToken && !inAuthGroup && !isRootIndex) {
      const { lastEmail } = useAuthStore.getState();
      router.replace(lastEmail ? "/(auth)/pin-entry" : "/(auth)/login");
    }
  }, [authToken, segments, isAppReady, rootNavigationState?.key]);

  useEffect(() => {
    if (authToken) {
      updateLastActive();
    }
  }, [segments, authToken, updateLastActive]);

  useEffect(() => {
    const subscription = AppState.addEventListener("change", (nextAppState) => {
      if (nextAppState === "background") {
        wentToBackgroundRef.current = true;
        if (useAuthStore.getState().token && !isAppLockBypassed()) {
          updateLastActive();
        }
      }

      if (
        appState.current.match(/inactive|background/) &&
        nextAppState === "active"
      ) {
        const cameFromBackground =
          wentToBackgroundRef.current || appState.current === "background";
        wentToBackgroundRef.current = false;

        const state = useAuthStore.getState();
        const mode = state.appLockMode || "30m";

        if (state.token && cameFromBackground) {
          if (isAppLockBypassed() || mode === "never") {
            updateLastActive();
          } else if (mode === "immediate") {
            lock();
          } else if (mode === "30m") {
            const thirtyMinutesInMs = 30 * 60 * 1000;
            if (state.lastActive && Date.now() - state.lastActive > thirtyMinutesInMs) {
              lock();
            } else {
              updateLastActive();
            }
          }
        } else if (state.token) {
          updateLastActive();
        }
      }

      appState.current = nextAppState;
    });

    return () => {
      subscription.remove();
    };
  }, [lock, updateLastActive]);

  useEffect(() => {
    if (!authToken || effectiveLockMode !== "30m") return;
    const interval = setInterval(() => {
      const state = useAuthStore.getState();
      if (
        AppState.currentState === "active" &&
        state.token &&
        state.lastActive &&
        !isAppLockBypassed() &&
        Date.now() - state.lastActive > 30 * 60 * 1000
      ) {
        lock();
      }
    }, 60000);
    return () => clearInterval(interval);
  }, [authToken, effectiveLockMode, lock]);

  useEffect(() => {
    if (!authToken) return;
    const mode = useAuthStore.getState().appLockMode || "30m";
    if (mode === "never") {
      if (!lastActive) updateLastActive();
      return;
    }
    if (mode === "immediate") {
      if (!lastActive && !isAppLockBypassed()) {
        lock();
      }
      return;
    }
    const thirtyMinutesInMs = 30 * 60 * 1000;
    if (lastActive && Date.now() - lastActive > thirtyMinutesInMs) {
      lock();
    } else if (!lastActive) {
      updateLastActive();
    }
  }, [authToken, lastActive, lock, updateLastActive]);

  if (!isAppReady) {
    return null;
  }

  return (
    <ErrorBoundary>
    <View style={{ flex: 1 }} onTouchStart={handleUserActivity}>
      <Stack
        screenOptions={{
          headerStyle: { backgroundColor: colors.headerBg },
          headerTintColor: colors.textPrimary,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="pages/notifications" options={{ title: 'Notifications' }} />
        <Stack.Screen name="services" options={{ headerShown: false }} />
        <Stack.Screen
          name="modal"
          options={{ presentation: "modal", title: "Modal" }}
        />
        <Stack.Screen
          name="pages/transaction-status"
          options={{ headerShown: false, presentation: "fullScreenModal" }}
        />
        <Stack.Screen
          name="pages/transaction-details"
          options={{ headerShown: false, presentation: "modal" }}
        />
        <Stack.Screen
          name="pages/upgrade-account"
          options={{ headerShown: false }}
        />
        <Stack.Screen name="pages/kyc" options={{ headerShown: false }} />
        <Stack.Screen
          name="pages/sales-analysis"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="pages/withdraw-cashback"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="pages/deactivate-account"
          options={{ headerShown: false }}
        />
        <Stack.Screen name="pages/payment" options={{ headerShown: false }} />

        <Stack.Screen name="pages/help" options={{ headerShown: false }} />
        <Stack.Screen
          name="pages/support-chat"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="pages/admin-webview"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="pages/security-settings"
          options={{ headerShown: false }}
        />
        <Stack.Screen
          name="pages/profile-details"
          options={{ headerShown: true, title: "Profile Details" }}
        />
      </Stack>
      <StatusBar style={isDarkMode ? "light" : "dark"} />
      <CustomAlert />
      <NetworkToast />
      <FloatingHelpButton />
      <UpdateModal
        visible={mustUpdate || (updateAvailable && !updateDismissed)}
        latestVersion={latestVersion || ""}
        updateUrl={updateUrl || ""}
        androidStoreUrl={androidStoreUrl}
        iosStoreUrl={iosStoreUrl}
        apkUrl={apkUrl}
        message={updateMessage}
        forceUpdate={mustUpdate}
        onClose={() => {
          if (!mustUpdate) {
            setUpdateDismissed(true);
          }
        }}
      />
    </View>
    </ErrorBoundary>
  );
}
