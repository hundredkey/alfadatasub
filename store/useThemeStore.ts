import AsyncStorage from "@react-native-async-storage/async-storage";
import { Appearance } from "react-native";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import apiClient from "../api/client";
import { Config } from "../constants/Config";

export type DashboardStyle =
  | "default"
  | "modern"
  | "classic"
  | "compact"
  | "minimal";

interface ThemeState {
  primary: string;
  secondary: string;
  accent: string;
  success: string;
  danger: string;
  isDarkMode: boolean;
  themeMode: "light" | "dark" | "system";
  isLoaded: boolean;
  dashboardStyle: DashboardStyle;
  latestVersion: string | null;
  minAppVersion: string | null;
  forceUpdate: boolean;
  updateAvailable: boolean;
  mustUpdate: boolean;
  androidStoreUrl: string | null;
  iosStoreUrl: string | null;
  updateUrl: string | null;
  apkUrl: string | null;
  updateMessage: string | null;

  setTheme: (theme: Partial<ThemeState>) => void;
  setThemeMode: (mode: "light" | "dark" | "system") => void;
  toggleDarkMode: () => void;
  fetchTheme: () => Promise<void>;
  checkAppVersion: () => Promise<void>;
  getColors: () => {
    background: string;
    surface: string;
    textPrimary: string;
    textSecondary: string;
    border: string;
    cardPrimary: string;
    inputBg: string;
    tabBarBg: string;
    headerBg: string;
    statusBar: "light" | "dark";
  };
  fonts: {
    light: string;
    regular: string;
    medium: string;
    semiBold: string;
    bold: string;
    extraBold: string;
  };
}

const DEFAULT_UPDATE_URL =
  "https://play.google.com/store/apps/details?id=com.alfadatasub.vicomapp";

const getDefaultApkUrl = () => {
  const host = Config.WEBSITE_URL.replace(/^https?:\/\//, "").split("/")[0];
  return `https://${host}/alfadatasub.apk`;
};

const compareVersions = (v1?: string | null, v2?: string | null): number => {
  if (!v1 || !v2) return 0;
  const clean1 = String(v1).trim().replace(/^v/i, "").split("-")[0];
  const clean2 = String(v2).trim().replace(/^v/i, "").split("-")[0];
  const parts1 = clean1.split(".").map((n) => parseInt(n, 10) || 0);
  const parts2 = clean2.split(".").map((n) => parseInt(n, 10) || 0);
  const len = Math.max(parts1.length, parts2.length);
  for (let i = 0; i < len; i++) {
    const a = parts1[i] ?? 0;
    const b = parts2[i] ?? 0;
    if (a > b) return 1;
    if (a < b) return -1;
  }
  return 0;
};

interface VersionPayload {
  app_version?: string | null;
  latest_version?: string | null;
  min_app_version?: string | null;
  force_update?: boolean | null;
  android_store_url?: string | null;
  ios_store_url?: string | null;
  update_url?: string | null;
  apk_url?: string | null;
  update_message?: string | null;
  update_available?: boolean | null;
  must_update?: boolean | null;
}

const buildVersionPatch = (
  data: VersionPayload,
  current: ThemeState,
): Partial<ThemeState> => {
  const hasLatest = Boolean(data.app_version || data.latest_version);
  const hasMin = data.min_app_version !== undefined;
  const hasForce = data.force_update !== undefined && data.force_update !== null;
  const hasVersionInfo =
    hasLatest ||
    hasMin ||
    hasForce ||
    typeof data.update_available === "boolean" ||
    typeof data.must_update === "boolean";

  const latestVersion = hasLatest
    ? data.app_version || data.latest_version || Config.APP_VERSION
    : current.latestVersion ?? Config.APP_VERSION;

  const minAppVersion = hasMin
    ? data.min_app_version ?? null
    : current.minAppVersion;

  const forceUpdate = hasForce
    ? Boolean(data.force_update)
    : current.forceUpdate;

  const androidStoreUrl =
    data.android_store_url !== undefined
      ? data.android_store_url || null
      : current.androidStoreUrl;

  const iosStoreUrl =
    data.ios_store_url !== undefined
      ? data.ios_store_url || null
      : current.iosStoreUrl;

  const updateUrl =
    data.update_url || current.updateUrl || DEFAULT_UPDATE_URL;

  const apkUrl = data.apk_url || current.apkUrl || getDefaultApkUrl();

  const updateMessage =
    data.update_message !== undefined
      ? data.update_message || ""
      : current.updateMessage ?? "";

  if (!hasVersionInfo) {
    return {
      androidStoreUrl,
      iosStoreUrl,
      updateUrl,
      apkUrl,
      updateMessage,
    };
  }

  const updateAvailable =
    typeof data.update_available === "boolean"
      ? data.update_available
      : compareVersions(latestVersion, Config.APP_VERSION) > 0;

  const mustUpdate =
    typeof data.must_update === "boolean"
      ? data.must_update
      : compareVersions(minAppVersion, Config.APP_VERSION) > 0 ||
        (forceUpdate && updateAvailable);

  return {
    latestVersion,
    minAppVersion,
    forceUpdate,
    updateAvailable,
    mustUpdate,
    androidStoreUrl,
    iosStoreUrl,
    updateUrl,
    apkUrl,
    updateMessage,
  };
};

export const useThemeStore = create<ThemeState>()(
  persist(
    (set, get) => ({
      primary: "#1D4ED8",
      secondary: "#60A5FA",
      accent: "#F59E0B",
      success: "#10B981",
      danger: "#EF4444",
      themeMode: "system",
      isDarkMode: Appearance.getColorScheme() === "dark",
      isLoaded: true,
      dashboardStyle: "default",
      latestVersion: null,
      minAppVersion: null,
      forceUpdate: false,
      updateAvailable: false,
      mustUpdate: false,
      androidStoreUrl: null,
      iosStoreUrl: null,
      updateUrl: null,
      apkUrl: null,
      updateMessage: null,
      fonts: {
        light: "Outfit_300Light",
        regular: "Outfit_400Regular",
        medium: "Outfit_500Medium",
        semiBold: "Outfit_600SemiBold",
        bold: "Outfit_700Bold",
        extraBold: "Outfit_800ExtraBold",
      },

      setTheme: (theme) => set((state) => ({ ...state, ...theme })),

      setThemeMode: (mode) => {
        const isDark =
          mode === "system"
            ? Appearance.getColorScheme() === "dark"
            : mode === "dark";
        set({ themeMode: mode, isDarkMode: isDark });
      },

      toggleDarkMode: () => {
        const { isDarkMode } = get();
        const nextIsDark = !isDarkMode;
        set({
          isDarkMode: nextIsDark,
          themeMode: nextIsDark ? "dark" : "light",
        });
      },

      getColors: () => {
        const { isDarkMode } = get();
        return isDarkMode
          ? {
            background: "#020617",
            surface: "#0F172A",
            textPrimary: "#F8FAFC",
            textSecondary: "#94A3B8",
            border: "#1E293B",
            cardPrimary: "#1E293B",
            inputBg: "#1E293B",
            tabBarBg: "#0F172A",
            headerBg: "#0F172A",
            statusBar: "light",
          }
          : {
            background: "#F8FAFC",
            surface: "#FFFFFF",
            textPrimary: "#111827",
            textSecondary: "#6B7280",
            border: "#E2E8F0",
            cardPrimary: "#FFFFFF",
            inputBg: "#F9FAFB",
            tabBarBg: "#FFFFFF",
            headerBg: "#FFFFFF",
            statusBar: "dark",
          };
      },

      fetchTheme: async () => {
        try {
          const response = await apiClient.get("/theme");
          const data = response.data;

          if (data) {
            const validStyles: DashboardStyle[] = [
              "default",
              "modern",
              "classic",
              "compact",
              "minimal",
            ];
            const style = validStyles.includes(data.style)
              ? data.style
              : "default";

            set({
              primary: data.bg_color || "#1D4ED8",
              secondary: data.button_color || "#60A5FA",
              isLoaded: true,
              dashboardStyle: style,
              ...buildVersionPatch(data, get()),
            });
          }
        } catch (error) {
          console.error("Failed to fetch theme", error);
          set({ isLoaded: true });
        }
      },

      checkAppVersion: async () => {
        try {
          const response = await apiClient.get("/app-version", {
            params: { current_version: Config.APP_VERSION },
          });
          const raw = response.data;
          const data: VersionPayload | null =
            raw?.data &&
            typeof raw.data === "object" &&
            !raw.app_version &&
            !raw.latest_version
              ? raw.data
              : raw;

          if (data) {
            set(buildVersionPatch(data, get()));
          }
        } catch (error) {
          console.error("Failed to check app version", error);
        }
      },
    }),
    {
      name: "vtu-theme-storage",
      storage: createJSONStorage(() => AsyncStorage),
      version: 3,
      partialize: (state) => ({
        primary: state.primary,
        secondary: state.secondary,
        accent: state.accent,
        success: state.success,
        danger: state.danger,
        isDarkMode: state.isDarkMode,
        themeMode: state.themeMode,
        isLoaded: state.isLoaded,
        dashboardStyle: state.dashboardStyle,
        fonts: state.fonts,
      }),
      migrate: (persistedState: any, version: number) => {
        const defaultFonts = {
          light: "Outfit_300Light",
          regular: "Outfit_400Regular",
          medium: "Outfit_500Medium",
          semiBold: "Outfit_600SemiBold",
          bold: "Outfit_700Bold",
          extraBold: "Outfit_800ExtraBold",
        };

        const state =
          version < 3
            ? {
              ...persistedState,
              themeMode: persistedState.themeMode || "system",
              isDarkMode:
                persistedState.isDarkMode ??
                Appearance.getColorScheme() === "dark",
              dashboardStyle: persistedState.dashboardStyle || "default",
              fonts: defaultFonts,
            }
            : persistedState;

        // Extra safety check for fonts
        if (!state.fonts) {
          state.fonts = defaultFonts;
        }

        return state;
      },
    },
  ),
);
