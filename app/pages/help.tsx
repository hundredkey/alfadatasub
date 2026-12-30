import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import apiClient from '../../api/client';
import { useThemeStore } from '../../store/useThemeStore';
import { runWithoutAppLock } from '../../utils/appLockGuard';

type ChannelKind =
  | 'phone'
  | 'whatsapp'
  | 'telegram'
  | 'facebook'
  | 'instagram'
  | 'twitter'
  | 'tiktok'
  | 'youtube'
  | 'email'
  | 'web';

interface SupportChannel {
  name: string;
  url: string;
  kind: ChannelKind;
  subtitle?: string;
}

const extractExplicitPhone = (value?: string | null): string | null => {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;

  if (/^tel:/i.test(trimmed)) {
    const num = trimmed.replace(/^tel:/i, '').trim();
    const hasPlus = num.startsWith('+');
    const digits = num.replace(/\D/g, '');
    if (digits.length < 3 || digits.length > 20) return null;
    return hasPlus ? `+${digits}` : digits;
  }

  // Plain phone number only (no URL / letters)
  if (/^\+?[\d\s\-().]{7,20}$/.test(trimmed)) {
    const hasPlus = trimmed.startsWith('+');
    const digits = trimmed.replace(/\D/g, '');
    if (digits.length >= 7 && digits.length <= 15) {
      return hasPlus ? `+${digits}` : digits;
    }
  }

  return null;
};

const normalizeUrl = (value?: string | null): string | null => {
  if (!value || typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed || trimmed.toLowerCase() === 'null' || trimmed.toLowerCase() === 'n/a') {
    return null;
  }

  const phone = extractExplicitPhone(trimmed);
  if (phone) return `tel:${phone}`;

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
};

const detectKind = (url: string, name?: string): ChannelKind => {
  const l = (url || '').trim().toLowerCase();
  if (l.startsWith('tel:')) return 'phone';
  if (l.startsWith('mailto:')) return 'email';
  if (
    l.startsWith('whatsapp:') ||
    /(?:^|\/\/|www\.)(?:wa\.me|api\.whatsapp\.com|chat\.whatsapp\.com|whatsapp\.com)(?:\/|\?|$)/i.test(l)
  ) {
    return 'whatsapp';
  }
  if (
    l.startsWith('tg:') ||
    /(?:^|\/\/|www\.)(?:t\.me|telegram\.me|telegram\.org)(?:\/|\?|$)/i.test(l)
  ) {
    return 'telegram';
  }
  if (/(?:^|\/\/|www\.|m\.)(?:facebook\.com|fb\.com|fb\.me|m\.me)(?:\/|\?|$)/i.test(l)) {
    return 'facebook';
  }
  if (/(?:^|\/\/|www\.)(?:instagram\.com|instagr\.am)(?:\/|\?|$)/i.test(l)) {
    return 'instagram';
  }
  if (/(?:^|\/\/|www\.)(?:twitter\.com|x\.com)(?:\/|\?|$)/i.test(l)) {
    return 'twitter';
  }
  if (/(?:^|\/\/|www\.|vm\.)tiktok\.com(?:\/|\?|$)/i.test(l)) {
    return 'tiktok';
  }
  if (/(?:^|\/\/|www\.|m\.)(?:youtube\.com|youtu\.be)(?:\/|\?|$)/i.test(l)) {
    return 'youtube';
  }

  // Gentle fallback for generic http links (never guesses phone)
  const n = (name || '').toLowerCase();
  if (n.includes('whatsapp')) return 'whatsapp';
  if (n.includes('telegram')) return 'telegram';
  if (n.includes('facebook')) return 'facebook';
  if (n.includes('instagram')) return 'instagram';
  if (n.includes('twitter') || n === 'x') return 'twitter';
  if (n.includes('tiktok')) return 'tiktok';
  if (n.includes('youtube')) return 'youtube';
  return 'web';
};

export default function HelpScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { getColors, primary, secondary, isDarkMode, fonts: storeFonts } =
    useThemeStore() as any;
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const colors = getColors();

  const [channels, setChannels] = useState<SupportChannel[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    fetchSupportData();
  }, []);

  const fetchSupportData = async () => {
    try {
      const response = await apiClient.get('/support');
      const raw = response.data?.data && typeof response.data.data === 'object'
        ? response.data.data
        : response.data || {};

      const list: SupportChannel[] = [];
      const seen = new Set<string>();

      const addChannel = (name: string, target?: string | null) => {
        const url = normalizeUrl(target);
        if (!url) return;
        const urlKey = url.toLowerCase().replace(/\/+$/, '');

        const kind = detectKind(url, name);
        const defaultName =
          kind === 'phone'
            ? 'Call Support'
            : kind === 'whatsapp'
              ? 'WhatsApp'
              : kind === 'telegram'
                ? 'Telegram'
                : kind === 'facebook'
                  ? 'Facebook'
                  : kind === 'instagram'
                    ? 'Instagram'
                    : kind === 'twitter'
                      ? 'X (Twitter)'
                      : kind === 'tiktok'
                        ? 'TikTok'
                        : kind === 'youtube'
                          ? 'YouTube'
                          : kind === 'email'
                            ? 'Email'
                            : 'Website';

        const subtitle =
          kind === 'phone'
            ? url.replace(/^tel:/i, '')
            : kind === 'email'
              ? url.replace(/^mailto:/i, '')
              : undefined;

        // Only hide entries where BOTH the label and the link are identical
        const finalName = (name || '').trim() || defaultName;
        const key = `${urlKey}|${finalName.toLowerCase()}`;
        if (seen.has(key)) return;
        seen.add(key);

        list.push({
          name: finalName,
          url,
          kind,
          subtitle,
        });
      };

      // 1. Explicit phone fields (tel: or plain phone number only — never guessed from wa.me)
      const phoneField = raw.phone ?? raw.support_phone ?? raw.wa_phone ?? null;
      if (phoneField && extractExplicitPhone(String(phoneField))) {
        addChannel('Call Support', String(phoneField));
      }

      // 2. wa_support (array, object, or string)
      const waSupport = raw.wa_support ?? raw.waSupports ?? raw.wa_supports;
      if (Array.isArray(waSupport)) {
        for (const item of waSupport) {
          if (typeof item === 'string') {
            addChannel('', item);
          } else if (item && typeof item === 'object') {
            const r = item as Record<string, any>;
            addChannel(
              String(r.title ?? r.name ?? r.label ?? ''),
              r.url ?? r.link ?? r.wa_url ?? r.whatsapp ?? r.phone ?? r.number,
            );
          }
        }
      } else if (typeof waSupport === 'string' && waSupport.trim()) {
        const trimmed = waSupport.trim();
        try {
          const parsed = JSON.parse(trimmed);
          const arr = Array.isArray(parsed) ? parsed : [parsed];
          for (const item of arr) {
            if (typeof item === 'string') {
              addChannel('', item);
            } else if (item && typeof item === 'object') {
              const r = item as Record<string, any>;
              addChannel(
                String(r.title ?? r.name ?? r.label ?? ''),
                r.url ?? r.link ?? r.wa_url ?? r.whatsapp ?? r.phone ?? r.number,
              );
            }
          }
        } catch {
          trimmed
            .split(/[,;\n]/)
            .map((s) => s.trim())
            .filter(Boolean)
            .forEach((seg) => addChannel('', seg));
        }
      }

      // 3. socialMedia list
      const socialList = raw.socialMedia ?? raw.social_media ?? [];
      if (Array.isArray(socialList)) {
        for (const item of socialList) {
          if (item?.link) {
            addChannel(String(item.name || ''), String(item.link));
          }
        }
      }

      setChannels(list);
    } catch (err) {
      console.error('Support fetch error:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const openLink = (url: string) => {
    runWithoutAppLock(() => Linking.openURL(url)).catch((err) =>
      console.error("Couldn't load page", err),
    );
  };

  const getVisuals = (kind: ChannelKind) => {
    switch (kind) {
      case 'phone':
        return { icon: 'call' as const, color: '#2563EB', action: 'Call Now' };
      case 'whatsapp':
        return { icon: 'logo-whatsapp' as const, color: '#25D366', action: 'Chat Now' };
      case 'telegram':
        return { icon: 'paper-plane' as const, color: '#0088CC', action: 'Open Telegram' };
      case 'facebook':
        return { icon: 'logo-facebook' as const, color: '#1877F2', action: 'Open Facebook' };
      case 'instagram':
        return { icon: 'logo-instagram' as const, color: '#E4405F', action: 'Open Instagram' };
      case 'twitter':
        return {
          icon: 'logo-twitter' as const,
          color: isDarkMode ? '#E2E8F0' : '#0F172A',
          action: 'Open X',
        };
      case 'tiktok':
        return {
          icon: 'logo-tiktok' as const,
          color: isDarkMode ? '#FFFFFF' : '#0F172A',
          action: 'Open TikTok',
        };
      case 'youtube':
        return { icon: 'logo-youtube' as const, color: '#FF0000', action: 'Watch Now' };
      case 'email':
        return { icon: 'mail' as const, color: '#7C3AED', action: 'Send Email' };
      default:
        return { icon: 'globe-outline' as const, color: primary, action: 'Open Link' };
    }
  };

  const styles = StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: Platform.OS === 'ios' ? Math.max(insets.top, 44) : StatusBar.currentHeight || 24,
    },
    header: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      paddingHorizontal: 20,
      paddingVertical: 12,
    },
    backBtn: {
      width: 42,
      height: 42,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.surface,
    },
    headerTitle: { fontSize: 17, fontWeight: '700', fontFamily: fonts.bold, color: colors.textPrimary },
    container: { padding: 24, paddingBottom: Math.max(insets.bottom, 24) + 24 },
    heroSection: { marginBottom: 28 },
    title: { fontSize: 26, fontWeight: '800', marginBottom: 8, fontFamily: fonts.extraBold },
    subtitle: { fontSize: 15, lineHeight: 22, fontWeight: '500', fontFamily: fonts.semiBold },
    chatButton: {
      width: '100%',
      height: 96,
      borderRadius: 24,
      overflow: 'hidden',
      marginBottom: 32,
      elevation: 6,
      shadowColor: '#000',
      shadowOpacity: 0.1,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 12,
    },
    chatGradient: { flex: 1, flexDirection: 'row', alignItems: 'center', padding: 20 },
    chatIconBox: {
      width: 50,
      height: 50,
      borderRadius: 16,
      backgroundColor: 'rgba(255,255,255,0.2)',
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 16,
    },
    chatTextContent: { flex: 1 },
    chatButtonTitle: { color: '#FFF', fontSize: 18, fontWeight: '800', marginBottom: 4, fontFamily: fonts.extraBold },
    chatButtonSubtitle: { color: 'rgba(255,255,255,0.85)', fontSize: 13, fontWeight: '600', fontFamily: fonts.semiBold },
    sectionTitle: { fontSize: 20, fontWeight: '800', marginBottom: 18, fontFamily: fonts.extraBold },
    socialGrid: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', gap: 14 },
    socialCard: {
      width: '47%',
      padding: 18,
      borderRadius: 22,
      alignItems: 'center',
      elevation: 2,
      shadowColor: '#000',
      shadowOpacity: 0.05,
      shadowOffset: { width: 0, height: 2 },
      shadowRadius: 8,
      marginBottom: 4,
    },
    socialIconBox: {
      width: 58,
      height: 58,
      borderRadius: 18,
      justifyContent: 'center',
      alignItems: 'center',
      marginBottom: 12,
    },
    socialName: { fontSize: 15, fontWeight: '800', marginBottom: 4, textAlign: 'center', fontFamily: fonts.bold },
    socialSub: { fontSize: 11, marginBottom: 4, textAlign: 'center', fontFamily: fonts.regular },
    socialAction: { fontSize: 12, fontWeight: '700', fontFamily: fonts.extraBold },
    infoCard: { flexDirection: 'row', alignItems: 'center', padding: 18, borderRadius: 20, marginTop: 28 },
    infoText: { fontSize: 14, fontWeight: '500', flex: 1, fontFamily: fonts.semiBold },
  });

  return (
    <View style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Help & Support</Text>
        <View style={{ width: 42 }} />
      </View>

      <ScrollView contentContainerStyle={styles.container} showsVerticalScrollIndicator={false}>
        <View style={styles.heroSection}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>How can we help you?</Text>
          <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
            Our support team is available 24/7 to assist you with any issues.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.chatButton}
          onPress={() => router.push('/pages/support-chat')}
        >
          <LinearGradient
            colors={[primary, secondary || primary]}
            style={styles.chatGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
          >
            <View style={styles.chatIconBox}>
              <Ionicons name="chatbubbles" size={24} color="#FFF" />
            </View>
            <View style={styles.chatTextContent}>
              <Text style={styles.chatButtonTitle}>Live Support Ticket</Text>
              <Text style={styles.chatButtonSubtitle}>Message us directly for technical help</Text>
            </View>
            <Ionicons name="chevron-forward" size={20} color="#FFF" />
          </LinearGradient>
        </TouchableOpacity>

        <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Connect with us</Text>

        {isLoading ? (
          <ActivityIndicator color={primary} size="large" style={{ marginTop: 20 }} />
        ) : (
          <View style={styles.socialGrid}>
            {channels.map((ch, index) => {
              const visuals = getVisuals(ch.kind);
              return (
                <TouchableOpacity
                  key={`${ch.url}-${index}`}
                  style={[styles.socialCard, { backgroundColor: colors.surface }]}
                  onPress={() => openLink(ch.url)}
                >
                  <View style={[styles.socialIconBox, { backgroundColor: `${visuals.color}15` }]}>
                    <Ionicons name={visuals.icon} size={28} color={visuals.color} />
                  </View>
                  <Text style={[styles.socialName, { color: colors.textPrimary }]} numberOfLines={1}>
                    {ch.name}
                  </Text>
                  {!!ch.subtitle && (
                    <Text style={[styles.socialSub, { color: colors.textSecondary }]} numberOfLines={1}>
                      {ch.subtitle}
                    </Text>
                  )}
                  <Text style={[styles.socialAction, { color: visuals.color }]}>
                    {visuals.action}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </View>
        )}

        <View style={[styles.infoCard, { backgroundColor: colors.surface }]}>
          <Ionicons name="time-outline" size={20} color={primary} style={{ marginRight: 12 }} />
          <Text style={[styles.infoText, { color: colors.textSecondary }]}>
            Average response time:{' '}
            <Text style={{ color: colors.textPrimary, fontWeight: '700' }}>5 - 15 minutes</Text>
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
