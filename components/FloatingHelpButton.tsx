import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { usePathname, useRouter } from "expo-router";
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  AppState,
  DeviceEventEmitter,
  GestureResponderEvent,
  Linking,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
  useWindowDimensions,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import apiClient from "../api/client";
import { useAuthStore } from "../store/useAuthStore";
import { useThemeStore } from "../store/useThemeStore";
import { runWithoutAppLock } from "../utils/appLockGuard";

const HIDDEN_UNTIL_KEY = "support_widget_hidden_until";
const HIDE_DURATION_MS = 30 * 60 * 1000;
const WIDGET_SIZE = 56;
const DRAG_THRESHOLD_PX = 5;

const GUEST_AUTH_ROUTES = [
  "/login",
  "/register",
  "/forgot-password",
  "/pin-login",
  "/pin-entry",
  "/verify-email",
  "/onboarding",
  "/welcome",
  "/setup-flow",
];

export interface SocialMediaItem {
  name?: string;
  link?: string;
}

export type SupportChannelKind =
  | "phone"
  | "whatsapp"
  | "telegram"
  | "facebook"
  | "instagram"
  | "twitter"
  | "tiktok"
  | "youtube"
  | "email"
  | "web";

export interface WaSupportContact {
  title: string;
  phone: string | null;
  url: string;
  kind: SupportChannelKind;
}

interface SupportApiPayload {
  unread_count?: number | string | null;
  unreadCount?: number | string | null;
  count?: number | string | null;
  unread?: number | string | null;
  wa_phone?: string | null;
  phone?: string | null;
  support_phone?: string | null;
  wa_support?: unknown;
  waSupports?: unknown;
  wa_supports?: unknown;
  socialMedia?: SocialMediaItem[] | null;
  social_media?: SocialMediaItem[] | null;
  data?: SupportApiPayload | null;
}

const clamp = (value: number, min: number, max: number): number => {
  if (max < min) return min;
  return Math.min(Math.max(value, min), max);
};

/**
 * Extracts a callable phone number if the backend sends either a `tel:` link
 * or a plain phone number (digits only, optional leading + / spaces / dashes).
 * Never guesses a phone call number from WhatsApp or other social URLs.
 */
export function extractExplicitTelPhone(value?: string | null): string | null {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^tel:/i.test(trimmed)) {
    const numberPart = trimmed.replace(/^tel:/i, "").trim();
    const hasPlus = numberPart.startsWith("+");
    const digits = numberPart.replace(/\D/g, "");
    if (digits.length < 3 || digits.length > 20) return null;
    return hasPlus ? `+${digits}` : digits;
  }

  // Plain phone number only (no URL / letters)
  if (/^\+?[\d\s\-().]{7,20}$/.test(trimmed)) {
    const hasPlus = trimmed.startsWith("+");
    const digits = trimmed.replace(/\D/g, "");
    if (digits.length >= 7 && digits.length <= 15) {
      return hasPlus ? `+${digits}` : digits;
    }
  }

  return null;
}

/**
 * Kept for backwards compatibility; only returns a phone if explicitly prefixed with `tel:`.
 */
export function extractCallablePhone(value?: string | null): string | null {
  return extractExplicitTelPhone(value);
}

/**
 * Extracts a display phone number from a WhatsApp URL (for subtitle display only, never for tel: calling).
 */
function extractWhatsAppDisplayPhone(value?: string | null): string | null {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (/chat\.whatsapp\.com/i.test(trimmed)) return null;
  const waMatch =
    trimmed.match(/wa\.me\/(\+?\d{7,15})/i) ||
    trimmed.match(/[?&]phone=(\+?\d{7,15})/i);
  if (waMatch?.[1]) return waMatch[1];
  return null;
}

/**
 * Detects the support channel type strictly from the URL/scheme (with gentle social-name fallback for generic http links).
 * Never guesses `phone` unless the URL explicitly starts with `tel:`.
 */
export function detectChannelKind(
  url: string,
  title?: string,
): SupportChannelKind {
  const lowerUrl = (url || "").trim().toLowerCase();

  if (lowerUrl.startsWith("tel:")) return "phone";
  if (lowerUrl.startsWith("mailto:")) return "email";
  if (
    lowerUrl.startsWith("whatsapp:") ||
    /(?:^|\/\/|www\.)(?:wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com)(?:\/|\?|$)/i.test(
      lowerUrl,
    )
  ) {
    return "whatsapp";
  }
  if (
    lowerUrl.startsWith("tg:") ||
    /(?:^|\/\/|www\.)(?:t\.me|telegram\.me|telegram\.org)(?:\/|\?|$)/i.test(
      lowerUrl,
    )
  ) {
    return "telegram";
  }
  if (
    /(?:^|\/\/|www\.|m\.)(?:facebook\.com|fb\.com|fb\.me|m\.me)(?:\/|\?|$)/i.test(
      lowerUrl,
    )
  ) {
    return "facebook";
  }
  if (/(?:^|\/\/|www\.)(?:instagram\.com|instagr\.am)(?:\/|\?|$)/i.test(lowerUrl)) {
    return "instagram";
  }
  if (/(?:^|\/\/|www\.)(?:twitter\.com|x\.com)(?:\/|\?|$)/i.test(lowerUrl)) {
    return "twitter";
  }
  if (/(?:^|\/\/|www\.|vm\.)tiktok\.com(?:\/|\?|$)/i.test(lowerUrl)) {
    return "tiktok";
  }
  if (/(?:^|\/\/|www\.|m\.)(?:youtube\.com|youtu\.be)(?:\/|\?|$)/i.test(lowerUrl)) {
    return "youtube";
  }

  // Fallback for generic URLs based on title (never guesses phone!)
  const lowerTitle = (title || "").toLowerCase();
  if (lowerTitle.includes("whatsapp")) return "whatsapp";
  if (lowerTitle.includes("telegram")) return "telegram";
  if (lowerTitle.includes("facebook")) return "facebook";
  if (lowerTitle.includes("instagram")) return "instagram";
  if (lowerTitle.includes("twitter") || lowerTitle === "x") return "twitter";
  if (lowerTitle.includes("tiktok")) return "tiktok";
  if (lowerTitle.includes("youtube")) return "youtube";

  return "web";
}

/**
 * Normalizes a backend support link:
 * - `tel:...` or plain phone number -> `tel:<number>` (phone call)
 * - `wa.me/...`, `whatsapp...` -> WhatsApp URL
 * - `t.me/...`, `facebook.com/...`, etc. -> `https://...`
 */
export function normalizeSupportUrl(value?: string | null): string | null {
  if (!value || typeof value !== "string") return null;
  const trimmed = value.trim();
  if (
    !trimmed ||
    trimmed.toLowerCase() === "null" ||
    trimmed.toLowerCase() === "n/a"
  ) {
    return null;
  }

  const telPhone = extractExplicitTelPhone(trimmed);
  if (telPhone) {
    return `tel:${telPhone}`;
  }

  if (/^(mailto:|whatsapp:|tg:|https?:\/\/)/i.test(trimmed)) {
    return trimmed;
  }

  if (
    /^(?:www\.|m\.|vm\.)?(?:wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com|t\.me|telegram\.me|telegram\.org|facebook\.com|fb\.com|fb\.me|m\.me|instagram\.com|instagr\.am|twitter\.com|x\.com|tiktok\.com|youtube\.com|youtu\.be)\//i.test(
      trimmed,
    )
  ) {
    return `https://${trimmed}`;
  }

  return null;
}

export function toWhatsAppUrl(value?: string | null): string | null {
  return normalizeSupportUrl(value);
}

/**
 * Parses `wa_support`, `socialMedia`, and optional explicit `tel:` phone into unified support contacts
 * with accurate channel detection and no guessing.
 */
export function parseWaSupport(
  rawWaSupport?: unknown,
  socialMedia?: SocialMediaItem[] | null,
  rawWaPhone?: string | null,
): WaSupportContact[] {
  const contacts: WaSupportContact[] = [];
  const seenUrls = new Set<string>();

  const addContact = (title: string, target?: string | null) => {
    const url = normalizeSupportUrl(target);
    if (!url) return;
    const urlKey = url.toLowerCase().replace(/\/+$/, "");

    const kind = detectChannelKind(url, title);
    const defaultTitle =
      kind === "phone"
        ? "Call Support"
        : kind === "whatsapp"
          ? "WhatsApp Support"
          : kind === "telegram"
            ? "Telegram Support"
            : kind === "facebook"
              ? "Facebook"
              : kind === "instagram"
                ? "Instagram"
                : kind === "twitter"
                  ? "X (Twitter)"
                  : kind === "tiktok"
                    ? "TikTok"
                    : kind === "youtube"
                      ? "YouTube"
                      : kind === "email"
                        ? "Email Support"
                        : "Support Link";

    const phone =
      kind === "phone"
        ? extractExplicitTelPhone(url)
        : kind === "whatsapp"
          ? extractWhatsAppDisplayPhone(url)
          : null;

    // Only hide entries where BOTH the label and the link are identical
    const finalTitle = title.trim() || defaultTitle;
    const dedupeKey = `${urlKey}|${finalTitle.toLowerCase()}`;
    if (seenUrls.has(dedupeKey)) return;
    seenUrls.add(dedupeKey);

    contacts.push({
      title: finalTitle,
      phone,
      url,
      kind,
    });
  };

  const parseSegment = (segment: string) => {
    const trimmed = segment.trim();
    if (!trimmed) return;

    const urlMatch = trimmed.match(
      /(tel:\+?\d[\d\s\-()]{2,20}|mailto:[^\s,;]+|whatsapp:[^\s,;]+|tg:[^\s,;]+|https?:\/\/[^\s,;]+|(?:www\.|m\.|vm\.)?(?:wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com|t\.me|telegram\.me|telegram\.org|facebook\.com|fb\.com|fb\.me|m\.me|instagram\.com|instagr\.am|twitter\.com|x\.com|tiktok\.com|youtube\.com|youtu\.be)\/[^\s,;]+)/i,
    );
    if (urlMatch?.[0]) {
      const rawUrl = urlMatch[0];
      const title = trimmed
        .replace(rawUrl, "")
        .replace(/[:\-–—|]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      addContact(title, rawUrl);
      return;
    }

    // Plain phone number (without wa.me/whatsapp URL) is treated as a phone call
    const phoneMatch = trimmed.match(/(\+?\d[\d\s\-().]{5,18}\d)/);
    if (phoneMatch?.[0]) {
      const rawPhone = phoneMatch[0];
      const title = trimmed
        .replace(rawPhone, "")
        .replace(/[:\-–—|]/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      addContact(title || "Call Support", rawPhone);
    }
  };

  const processArray = (items: unknown[]) => {
    for (const item of items) {
      if (typeof item === "string") {
        parseSegment(item);
      } else if (item && typeof item === "object") {
        const record = item as Record<string, unknown>;
        const title = String(
          record.title ?? record.name ?? record.label ?? record.department ?? "",
        );
        const target =
          record.url ??
          record.link ??
          record.wa_url ??
          record.whatsapp ??
          record.phone ??
          record.number ??
          record.contact;
        if (typeof target === "string" && target.trim()) {
          addContact(title, target);
        }
      }
    }
  };

  if (typeof rawWaSupport === "string" && rawWaSupport.trim()) {
    const trimmed = rawWaSupport.trim();
    if (trimmed.startsWith("[") || trimmed.startsWith("{")) {
      try {
        const parsed = JSON.parse(trimmed);
        if (Array.isArray(parsed)) {
          processArray(parsed);
        } else if (parsed && typeof parsed === "object") {
          processArray([parsed]);
        }
      } catch {
        const parts = trimmed
          .split(/[,;\n]/)
          .map((s) => s.trim())
          .filter(Boolean);
        parts.forEach(parseSegment);
      }
    } else {
      const parts = trimmed
        .split(/[,;\n]/)
        .map((s) => s.trim())
        .filter(Boolean);
      parts.forEach(parseSegment);
    }
  } else if (Array.isArray(rawWaSupport)) {
    processArray(rawWaSupport);
  } else if (rawWaSupport && typeof rawWaSupport === "object") {
    const record = rawWaSupport as Record<string, unknown>;
    if (
      "url" in record ||
      "link" in record ||
      "phone" in record ||
      "number" in record
    ) {
      processArray([record]);
    } else {
      for (const [key, val] of Object.entries(record)) {
        if (typeof val === "string") {
          addContact(key, val);
        }
      }
    }
  }

  // Include ALL backend socialMedia links (tel:, plain phone, wa.me, telegram, facebook, instagram, etc.)
  if (Array.isArray(socialMedia)) {
    for (const item of socialMedia) {
      if (!item?.link || typeof item.link !== "string") continue;
      const name = String(item.name || "").trim();
      addContact(name, item.link);
    }
  }

  // Include rawWaPhone if backend sent a `tel:` link OR a plain phone number (never guess from wa.me)
  if (rawWaPhone && extractExplicitTelPhone(rawWaPhone)) {
    addContact("Call Support", rawWaPhone.trim());
  }

  return contacts;
}

function getChannelVisuals(
  kind: SupportChannelKind,
  isDarkMode: boolean,
  primary: string,
): {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  bg: string;
  actionLabel: string;
  defaultSubtitle: string;
} {
  switch (kind) {
    case "phone":
      return {
        icon: "call",
        color: "#2563EB",
        bg: isDarkMode ? "rgba(37, 99, 235, 0.2)" : "#DBEAFE",
        actionLabel: "Call",
        defaultSubtitle: "Tap to call support",
      };
    case "whatsapp":
      return {
        icon: "logo-whatsapp",
        color: "#16A34A",
        bg: isDarkMode ? "rgba(37, 211, 102, 0.2)" : "#DCFCE7",
        actionLabel: "Chat",
        defaultSubtitle: "Tap to chat on WhatsApp",
      };
    case "telegram":
      return {
        icon: "paper-plane",
        color: "#0088CC",
        bg: isDarkMode ? "rgba(0, 136, 204, 0.2)" : "#E0F2FE",
        actionLabel: "Open",
        defaultSubtitle: "Tap to open on Telegram",
      };
    case "facebook":
      return {
        icon: "logo-facebook",
        color: "#1877F2",
        bg: isDarkMode ? "rgba(24, 119, 242, 0.2)" : "#DBEAFE",
        actionLabel: "Open",
        defaultSubtitle: "Tap to open on Facebook",
      };
    case "instagram":
      return {
        icon: "logo-instagram",
        color: "#E4405F",
        bg: isDarkMode ? "rgba(228, 64, 95, 0.2)" : "#FCE7F3",
        actionLabel: "Open",
        defaultSubtitle: "Tap to open on Instagram",
      };
    case "twitter":
      return {
        icon: "logo-twitter",
        color: isDarkMode ? "#E2E8F0" : "#0F172A",
        bg: isDarkMode ? "rgba(148, 163, 184, 0.2)" : "#F1F5F9",
        actionLabel: "Open",
        defaultSubtitle: "Tap to open on X (Twitter)",
      };
    case "tiktok":
      return {
        icon: "logo-tiktok",
        color: isDarkMode ? "#FFFFFF" : "#0F172A",
        bg: isDarkMode ? "rgba(148, 163, 184, 0.2)" : "#F1F5F9",
        actionLabel: "Open",
        defaultSubtitle: "Tap to open on TikTok",
      };
    case "youtube":
      return {
        icon: "logo-youtube",
        color: "#FF0000",
        bg: isDarkMode ? "rgba(255, 0, 0, 0.2)" : "#FEE2E2",
        actionLabel: "Open",
        defaultSubtitle: "Tap to open on YouTube",
      };
    case "email":
      return {
        icon: "mail",
        color: "#7C3AED",
        bg: isDarkMode ? "rgba(124, 58, 237, 0.2)" : "#EDE9FE",
        actionLabel: "Email",
        defaultSubtitle: "Tap to send an email",
      };
    default:
      return {
        icon: "globe-outline",
        color: primary,
        bg: `${primary}1A`,
        actionLabel: "Open",
        defaultSubtitle: "Tap to open link",
      };
  }
}

const unwrapPayload = (raw: unknown): SupportApiPayload => {
  if (!raw || typeof raw !== "object") return {};
  const obj = raw as SupportApiPayload;
  if (
    obj.data &&
    typeof obj.data === "object" &&
    obj.unread_count === undefined &&
    obj.unreadCount === undefined &&
    obj.count === undefined &&
    obj.wa_support === undefined &&
    obj.wa_phone === undefined &&
    obj.socialMedia === undefined
  ) {
    return obj.data;
  }
  return obj;
};

const extractUnreadCount = (raw: unknown): number => {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return Math.max(0, Math.floor(raw));
  }
  if (typeof raw === "string") {
    const n = Number(raw);
    return Number.isFinite(n) ? Math.max(0, Math.floor(n)) : 0;
  }
  const payload = unwrapPayload(raw);
  const candidate =
    payload.unread_count ??
    payload.unreadCount ??
    payload.count ??
    payload.unread ??
    0;
  const parsed = Number(candidate);
  return Number.isFinite(parsed) ? Math.max(0, Math.floor(parsed)) : 0;
};

export default function FloatingHelpButton() {
  const router = useRouter();
  const pathname = usePathname();
  const insets = useSafeAreaInsets();
  const { width: screenWidth, height: screenHeight } = useWindowDimensions();

  const { token } = useAuthStore();
  const { primary, getColors, isDarkMode, fonts: storeFonts } =
    useThemeStore() as any;
  const fonts = storeFonts || {
    light: "Outfit_300Light",
    regular: "Outfit_400Regular",
    medium: "Outfit_500Medium",
    semiBold: "Outfit_600SemiBold",
    bold: "Outfit_700Bold",
    extraBold: "Outfit_800ExtraBold",
  };
  const colors = getColors();

  const normalizedPath = (pathname || "").toLowerCase();
  const isGuestRoute = GUEST_AUTH_ROUTES.some(
    (route) => normalizedPath === route || normalizedPath.startsWith(`${route}/`),
  );
  const canUseLiveChat = Boolean(
    token && token !== "offline-cached-session" && !isGuestRoute,
  );

  // Start hidden until AsyncStorage check completes to avoid flashing on mount
  const [isHidden, setIsHidden] = useState(true);
  const [expanded, setExpanded] = useState(false);
  const [contactSheetVisible, setContactSheetVisible] = useState(false);

  useEffect(() => {
    const sub = DeviceEventEmitter.addListener(
      "OPEN_SUPPORT_CONTACT_SHEET",
      () => {
        setContactSheetVisible(true);
      },
    );
    return () => sub.remove();
  }, []);

  const [unreadCount, setUnreadCount] = useState(0);
  const [waPhoneRaw, setWaPhoneRaw] = useState<string | null>(null);
  const [waSupportRaw, setWaSupportRaw] = useState<unknown>(null);
  const [socialMedia, setSocialMedia] = useState<SocialMediaItem[]>([]);

  const reopenTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const prevPathRef = useRef<string | null>(null);

  const bounds = useMemo(() => {
    const minX = 16;
    const maxX = Math.max(minX, screenWidth - 72);
    const minY = insets.top + 16;
    const maxY = Math.max(minY, screenHeight - insets.bottom - 90);
    return { minX, maxX, minY, maxY };
  }, [screenWidth, screenHeight, insets.top, insets.bottom]);

  const initialPos = useMemo(
    () => ({
      x: clamp(screenWidth - 76, bounds.minX, bounds.maxX),
      y: clamp(screenHeight - 170, bounds.minY, bounds.maxY),
    }),
    // Only used for initial value; clamping effect handles later updates
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const pan = useRef(new Animated.ValueXY(initialPos)).current;
  const posRef = useRef(initialPos);
  const startPosRef = useRef(initialPos);
  const boundsRef = useRef(bounds);
  const didDragRef = useRef(false);
  const [anchorPos, setAnchorPos] = useState(initialPos);

  useEffect(() => {
    boundsRef.current = bounds;
    const clampedX = clamp(posRef.current.x, bounds.minX, bounds.maxX);
    const clampedY = clamp(posRef.current.y, bounds.minY, bounds.maxY);
    if (clampedX !== posRef.current.x || clampedY !== posRef.current.y) {
      posRef.current = { x: clampedX, y: clampedY };
      pan.setValue(posRef.current);
      setAnchorPos(posRef.current);
    }
  }, [bounds, pan]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gestureState) =>
          Math.hypot(gestureState.dx, gestureState.dy) > DRAG_THRESHOLD_PX,
        onPanResponderGrant: () => {
          didDragRef.current = false;
          startPosRef.current = { ...posRef.current };
        },
        onPanResponderMove: (_, gestureState) => {
          didDragRef.current = true;
          const b = boundsRef.current;
          const nextX = clamp(
            startPosRef.current.x + gestureState.dx,
            b.minX,
            b.maxX,
          );
          const nextY = clamp(
            startPosRef.current.y + gestureState.dy,
            b.minY,
            b.maxY,
          );
          posRef.current = { x: nextX, y: nextY };
          pan.setValue({ x: nextX, y: nextY });
        },
        onPanResponderRelease: () => {
          setAnchorPos({ ...posRef.current });
          setTimeout(() => {
            didDragRef.current = false;
          }, 50);
        },
        onPanResponderTerminate: () => {
          setAnchorPos({ ...posRef.current });
          setTimeout(() => {
            didDragRef.current = false;
          }, 50);
        },
      }),
    [pan],
  );

  const clearReopenTimer = useCallback(() => {
    if (reopenTimerRef.current) {
      clearTimeout(reopenTimerRef.current);
      reopenTimerRef.current = null;
    }
  }, []);

  const scheduleReopen = useCallback(
    (remainingMs: number) => {
      clearReopenTimer();
      reopenTimerRef.current = setTimeout(() => {
        setIsHidden(false);
        AsyncStorage.removeItem(HIDDEN_UNTIL_KEY).catch(() => {});
      }, Math.max(0, remainingMs));
    },
    [clearReopenTimer],
  );

  const checkHiddenState = useCallback(async () => {
    try {
      const stored = await AsyncStorage.getItem(HIDDEN_UNTIL_KEY);
      if (stored) {
        const hiddenUntil = Number(stored);
        if (Number.isFinite(hiddenUntil) && hiddenUntil > Date.now()) {
          const remaining = hiddenUntil - Date.now();
          setIsHidden(true);
          scheduleReopen(remaining);
          return;
        }
        await AsyncStorage.removeItem(HIDDEN_UNTIL_KEY).catch(() => {});
      }
      clearReopenTimer();
      setIsHidden(false);
    } catch {
      setIsHidden(false);
    }
  }, [clearReopenTimer, scheduleReopen]);

  useEffect(() => {
    checkHiddenState();
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") {
        checkHiddenState();
      }
    });
    return () => {
      sub.remove();
      clearReopenTimer();
    };
  }, [checkHiddenState, clearReopenTimer]);

  const applySupportPayload = useCallback((raw: unknown) => {
    const payload = unwrapPayload(raw);
    const waSupportCandidate =
      payload.wa_support ?? payload.waSupports ?? payload.wa_supports ?? undefined;

    if (waSupportCandidate !== undefined) {
      setWaSupportRaw(waSupportCandidate);
    }
    setWaPhoneRaw(null);
    setSocialMedia([]);

    return {
      hasWaSupport:
        waSupportCandidate !== undefined &&
        waSupportCandidate !== null &&
        String(waSupportCandidate).trim() !== "",
    };
  }, []);

  const fetchSupportData = useCallback(async () => {
    if (canUseLiveChat) {
      try {
        const res = await apiClient.get("/unread-messages-count");
        setUnreadCount(extractUnreadCount(res.data));
        const { hasWaSupport } = applySupportPayload(res.data);
        if (!hasWaSupport) {
          try {
            const supportRes = await apiClient.get("/support");
            applySupportPayload(supportRes.data);
          } catch {
            // Secondary /support fetch failed silently
          }
        }
      } catch {
        setUnreadCount(0);
        try {
          const supportRes = await apiClient.get("/support");
          applySupportPayload(supportRes.data);
        } catch {
          // Ignore support fetch failure gracefully
        }
      }
    } else {
      setUnreadCount(0);
      try {
        const supportRes = await apiClient.get("/support");
        applySupportPayload(supportRes.data);
      } catch {
        // Ignore support fetch failure gracefully
      }
    }
  }, [applySupportPayload, canUseLiveChat]);

  useEffect(() => {
    fetchSupportData();
  }, [fetchSupportData]);

  // Refresh unread count when navigating back from support-chat and collapse menu on route change
  useEffect(() => {
    setExpanded(false);
    if (
      prevPathRef.current &&
      prevPathRef.current.includes("support-chat") &&
      !normalizedPath.includes("support-chat")
    ) {
      fetchSupportData();
    }
    prevPathRef.current = normalizedPath;
  }, [normalizedPath, fetchSupportData]);

  // Periodic poll while authenticated on non-guest routes
  useEffect(() => {
    if (!canUseLiveChat) return;
    const interval = setInterval(() => {
      if (AppState.currentState === "active") {
        fetchSupportData();
      }
    }, 60000);
    return () => clearInterval(interval);
  }, [canUseLiveChat, fetchSupportData]);

  const contacts = useMemo(
    () => parseWaSupport(waSupportRaw, socialMedia, waPhoneRaw),
    [waSupportRaw, socialMedia, waPhoneRaw],
  );

  // Only show Call pill button when backend explicitly sends a `tel:` link
  const explicitCallContact = useMemo(
    () => contacts.find((c) => c.kind === "phone") || null,
    [contacts],
  );

  const handleDismiss = async (e: GestureResponderEvent) => {
    e.stopPropagation();
    if (didDragRef.current) return;
    const hiddenUntil = Date.now() + HIDE_DURATION_MS;
    setExpanded(false);
    setIsHidden(true);
    scheduleReopen(HIDE_DURATION_MS);
    try {
      await AsyncStorage.setItem(HIDDEN_UNTIL_KEY, String(hiddenUntil));
    } catch {
      // Ignore storage write error
    }
  };

  const handleToggleExpand = () => {
    if (didDragRef.current) return;
    setExpanded((prev) => !prev);
  };

  const handleCallPress = () => {
    if (!explicitCallContact?.url) return;
    setExpanded(false);
    setContactSheetVisible(false);
    runWithoutAppLock(() => Linking.openURL(explicitCallContact.url)).catch(
      (err) => {
        console.error("Couldn't initiate phone call", err);
      },
    );
  };

  const handleContactsMenuPress = () => {
    setExpanded(false);
    setContactSheetVisible(true);
  };

  const handleLiveChatPress = () => {
    if (!canUseLiveChat) return;
    setExpanded(false);
    if (!normalizedPath.includes("support-chat")) {
      router.push("/pages/support-chat");
    }
  };

  const handleOpenContactUrl = (url: string) => {
    setContactSheetVisible(false);
    runWithoutAppLock(() => Linking.openURL(url)).catch((err) => {
      console.error("Couldn't open support URL", err);
    });
  };

  if (isHidden) {
    return null;
  }

  if (!canUseLiveChat && contacts.length === 0) {
    return null;
  }

  const expandUpward = anchorPos.y > screenHeight * 0.45;
  const pillPositionStyle = expandUpward
    ? {
        left: anchorPos.x,
        bottom: Math.max(
          insets.bottom + 16,
          screenHeight - (anchorPos.y + WIDGET_SIZE),
        ),
      }
    : {
        left: anchorPos.x,
        top: Math.max(insets.top + 16, anchorPos.y),
      };

  const badgeLabel = unreadCount > 99 ? "99+" : String(unreadCount);

  return (
    <>
      {/* Collapsed Draggable Widget */}
      {!expanded && (
        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.floatingWrapper,
            {
              transform: pan.getTranslateTransform(),
            },
          ]}
        >
          <TouchableOpacity
            style={[styles.mainFab, { backgroundColor: "#25D366" }]}
            onPress={handleToggleExpand}
            activeOpacity={0.85}
            accessibilityLabel="Support Widget"
            accessibilityRole="button"
          >
            <Ionicons name="logo-whatsapp" size={28} color="#FFFFFF" />
          </TouchableOpacity>

          {/* Top-left 20x20 circular dismiss button */}
          <TouchableOpacity
            style={styles.dismissBtn}
            onPress={handleDismiss}
            hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
            activeOpacity={0.8}
            accessibilityLabel="Hide support widget for 30 minutes"
            accessibilityRole="button"
          >
            <Ionicons name="close" size={12} color="#FFFFFF" />
          </TouchableOpacity>

          {/* Top-right unread badge (only when canUseLiveChat && unreadCount > 0) */}
          {canUseLiveChat && unreadCount > 0 && (
            <View style={styles.unreadBadge} pointerEvents="none">
              <Text style={styles.unreadBadgeText}>{badgeLabel}</Text>
            </View>
          )}
        </Animated.View>
      )}

      {/* Expanded Vertical Pill Menu Overlay */}
      {expanded && (
        <View style={styles.expandedOverlay} pointerEvents="box-none">
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={() => setExpanded(false)}
          />
          <View
            style={[
              styles.pillMenu,
              pillPositionStyle,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
              },
            ]}
          >
            {Boolean(explicitCallContact) && (
              <TouchableOpacity
                style={[styles.pillActionBtn, { backgroundColor: "#2563EB" }]}
                onPress={handleCallPress}
                activeOpacity={0.85}
                accessibilityLabel="Call Support"
                accessibilityRole="button"
              >
                <Ionicons name="call" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            )}

            {contacts.length > 0 && (
              <TouchableOpacity
                style={[styles.pillActionBtn, { backgroundColor: "#25D366" }]}
                onPress={handleContactsMenuPress}
                activeOpacity={0.85}
                accessibilityLabel="Contact Support"
                accessibilityRole="button"
              >
                <Ionicons name="logo-whatsapp" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            )}

            {canUseLiveChat && (
              <TouchableOpacity
                style={[styles.pillActionBtn, { backgroundColor: primary }]}
                onPress={handleLiveChatPress}
                activeOpacity={0.85}
                accessibilityLabel="Live Chat Support"
                accessibilityRole="button"
              >
                <Ionicons name="chatbubbles" size={20} color="#FFFFFF" />
                {unreadCount > 0 && (
                  <View style={styles.pillUnreadBadge}>
                    <Text style={styles.unreadBadgeText}>{badgeLabel}</Text>
                  </View>
                )}
              </TouchableOpacity>
            )}

            <TouchableOpacity
              style={[
                styles.pillActionBtn,
                {
                  backgroundColor: isDarkMode ? "#1E293B" : "#F1F5F9",
                },
              ]}
              onPress={() => setExpanded(false)}
              activeOpacity={0.85}
              accessibilityLabel="Close Support Menu"
              accessibilityRole="button"
            >
              <Ionicons name="close" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* Contact Support Modal / Bottom Sheet */}
      <Modal
        visible={contactSheetVisible}
        transparent
        animationType="slide"
        onRequestClose={() => setContactSheetVisible(false)}
      >
        <View style={styles.modalOverlay}>
          <Pressable
            style={styles.modalBackdrop}
            onPress={() => setContactSheetVisible(false)}
          />
          <View
            style={[
              styles.bottomSheet,
              {
                backgroundColor: colors.surface,
                paddingBottom: Math.max(insets.bottom, 24),
              },
            ]}
          >
            <View
              style={[
                styles.dragHandle,
                { backgroundColor: isDarkMode ? "#334155" : "#CBD5E1" },
              ]}
            />

            <View style={styles.sheetHeader}>
              <View
                style={[
                  styles.sheetHeaderIcon,
                  { backgroundColor: "#25D3661A" },
                ]}
              >
                <Ionicons name="headset-outline" size={22} color="#25D366" />
              </View>
              <View style={styles.sheetHeaderText}>
                <Text
                  style={[
                    styles.sheetTitle,
                    { color: colors.textPrimary, fontFamily: fonts.bold },
                  ]}
                >
                  Contact Support
                </Text>
                <Text
                  style={[
                    styles.sheetSubtitle,
                    { color: colors.textSecondary, fontFamily: fonts.regular },
                  ]}
                >
                  Choose a channel below to reach our team
                </Text>
              </View>
              <TouchableOpacity
                style={[
                  styles.sheetCloseBtn,
                  { backgroundColor: isDarkMode ? "#1E293B" : "#F1F5F9" },
                ]}
                onPress={() => setContactSheetVisible(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={18} color={colors.textSecondary} />
              </TouchableOpacity>
            </View>

            <View
              style={[styles.divider, { backgroundColor: colors.border }]}
            />

            <ScrollView
              style={styles.sheetList}
              contentContainerStyle={styles.sheetListContent}
              showsVerticalScrollIndicator={false}
            >
              {contacts.map((contact, idx) => {
                const visuals = getChannelVisuals(
                  contact.kind,
                  isDarkMode,
                  primary,
                );
                const subtitle =
                  contact.kind === "email"
                    ? contact.url.replace(/^mailto:/i, "")
                    : contact.phone || visuals.defaultSubtitle;

                return (
                  <TouchableOpacity
                    key={`${contact.url}-${idx}`}
                    style={[
                      styles.contactRow,
                      {
                        backgroundColor: colors.inputBg,
                        borderColor: colors.border,
                      },
                    ]}
                    activeOpacity={0.75}
                    onPress={() => handleOpenContactUrl(contact.url)}
                  >
                    <View
                      style={[
                        styles.contactIconBox,
                        { backgroundColor: visuals.bg },
                      ]}
                    >
                      <Ionicons
                        name={visuals.icon}
                        size={21}
                        color={visuals.color}
                      />
                    </View>
                    <View style={styles.contactTextWrap}>
                      <Text
                        style={[
                          styles.contactTitle,
                          {
                            color: colors.textPrimary,
                            fontFamily: fonts.semiBold,
                          },
                        ]}
                      >
                        {contact.title}
                      </Text>
                      <Text
                        style={[
                          styles.contactSub,
                          {
                            color: colors.textSecondary,
                            fontFamily: fonts.regular,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {subtitle}
                      </Text>
                    </View>
                    <View
                      style={[
                        styles.actionPill,
                        { backgroundColor: visuals.bg },
                      ]}
                    >
                      <Text
                        style={[
                          styles.actionPillText,
                          { color: visuals.color, fontFamily: fonts.semiBold },
                        ]}
                      >
                        {visuals.actionLabel}
                      </Text>
                      <Ionicons
                        name="chevron-forward"
                        size={14}
                        color={visuals.color}
                      />
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  floatingWrapper: {
    position: "absolute",
    left: 0,
    top: 0,
    width: WIDGET_SIZE,
    height: WIDGET_SIZE,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 9999,
  },
  mainFab: {
    width: 52,
    height: 52,
    borderRadius: 26,
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
    shadowColor: "#000",
    shadowOpacity: 0.28,
    shadowOffset: { width: 0, height: 4 },
    shadowRadius: 8,
  },
  dismissBtn: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#1E293B",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    elevation: 10,
    zIndex: 2,
  },
  unreadBadge: {
    position: "absolute",
    top: 0,
    right: 0,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: "#EF4444",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    paddingHorizontal: 5,
    justifyContent: "center",
    alignItems: "center",
    elevation: 10,
    zIndex: 2,
  },
  unreadBadgeText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
    lineHeight: 12,
  },
  expandedOverlay: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 9999,
    elevation: 20,
  },
  pillMenu: {
    position: "absolute",
    width: WIDGET_SIZE,
    borderRadius: 28,
    paddingVertical: 8,
    alignItems: "center",
    gap: 10,
    borderWidth: 1,
    elevation: 14,
    shadowColor: "#000",
    shadowOpacity: 0.22,
    shadowOffset: { width: 0, height: 6 },
    shadowRadius: 12,
  },
  pillActionBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    elevation: 3,
    shadowColor: "#000",
    shadowOpacity: 0.15,
    shadowOffset: { width: 0, height: 2 },
    shadowRadius: 4,
  },
  pillUnreadBadge: {
    position: "absolute",
    top: -4,
    right: -4,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#EF4444",
    borderWidth: 1.5,
    borderColor: "#FFFFFF",
    paddingHorizontal: 4,
    justifyContent: "center",
    alignItems: "center",
  },
  modalOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(0, 0, 0, 0.45)",
  },
  modalBackdrop: {
    flex: 1,
  },
  bottomSheet: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 20,
    paddingTop: 12,
    maxHeight: "75%",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.15,
    shadowRadius: 12,
    elevation: 20,
  },
  dragHandle: {
    width: 44,
    height: 5,
    borderRadius: 3,
    alignSelf: "center",
    marginBottom: 16,
  },
  sheetHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 14,
  },
  sheetHeaderIcon: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  sheetHeaderText: {
    flex: 1,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "700",
  },
  sheetSubtitle: {
    fontSize: 13,
    marginTop: 2,
  },
  sheetCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    justifyContent: "center",
    alignItems: "center",
  },
  divider: {
    height: 1,
    marginBottom: 14,
  },
  sheetList: {
    maxHeight: 340,
  },
  sheetListContent: {
    paddingBottom: 8,
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 16,
    padding: 14,
    marginBottom: 12,
    borderWidth: 1,
  },
  contactIconBox: {
    width: 42,
    height: 42,
    borderRadius: 21,
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  contactTextWrap: {
    flex: 1,
    marginRight: 8,
  },
  contactTitle: {
    fontSize: 15,
    fontWeight: "600",
  },
  contactSub: {
    fontSize: 12,
    marginTop: 2,
  },
  actionPill: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    gap: 2,
  },
  actionPillText: {
    fontSize: 12,
    fontWeight: "600",
  },
});
