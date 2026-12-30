import React, { useEffect, useState } from 'react';
import { Config } from '../constants/Config';
import { View, Text, StyleSheet, TouchableOpacity, Modal, Image, Linking } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Animated, { FadeIn, ZoomIn, FadeOut, ZoomOut } from 'react-native-reanimated';
import { LinearGradient } from 'expo-linear-gradient';
import { Notification } from '../store/useNotificationStore';
import { useThemeStore } from '../store/useThemeStore';
import { runWithoutAppLock } from '../utils/appLockGuard';

interface NotificationPopupProps {
  notification: Notification | null;
  onClose: () => void;
}

function resolveNotificationImageUrl(raw?: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (
    !trimmed ||
    trimmed.toLowerCase() === 'null' ||
    trimmed.toLowerCase() === 'n/a' ||
    trimmed.toLowerCase() === 'none'
  ) {
    return '';
  }
  if (/^(https?:\/\/|data:image\/)/i.test(trimmed)) {
    return trimmed;
  }
  // Resolve relative image paths against the root domain (e.g. https://yourdomain.com, not .../app)
  const siteBase = String(process.env.EXPO_PUBLIC_API_URL || Config.WEBSITE_URL || '').trim();
  const originMatch = siteBase.match(/^(https?:\/\/[^/]+)/i);
  const origin = originMatch
    ? originMatch[1]
    : siteBase
      ? `https://${siteBase.replace(/^https?:\/\//i, '').split('/')[0]}`
      : '';
  if (!origin) return '';
  return `${origin.replace(/\/+$/, '')}/${trimmed.replace(/^\/+/, '')}`;
}

export default function NotificationPopup({ notification, onClose }: NotificationPopupProps) {
  const { getColors, primary, secondary } = useThemeStore();
  const colors = getColors();
  const [imageFailed, setImageFailed] = useState(false);

  const rawImage =
    notification?.image ??
    (notification as any)?.image_url ??
    (notification as any)?.banner ??
    '';
  const imageUri = resolveNotificationImageUrl(rawImage);

  useEffect(() => {
    setImageFailed(false);
  }, [imageUri, notification?.updated_at]);

  if (!notification) return null;

  const hasValidImage = Boolean(imageUri) && !imageFailed;

  const rawUrl = typeof notification.button_url === 'string' ? notification.button_url.trim() : '';
  const hasValidLink = Boolean(
    rawUrl &&
    rawUrl.toLowerCase() !== 'null' &&
    rawUrl.toLowerCase() !== 'n/a' &&
    rawUrl !== '#'
  );
  const actionUrl = hasValidLink
    ? (/^(https?:\/\/|mailto:|tel:|whatsapp:|tg:)/i.test(rawUrl) ? rawUrl : `https://${rawUrl}`)
    : '';

  const handleAction = () => {
    if (actionUrl) {
      runWithoutAppLock(() => Linking.openURL(actionUrl)).catch(err =>
        console.error("Couldn't load page", err)
      );
    }
    onClose();
  };

  return (
    <Modal visible={!!notification} transparent animationType="none" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View
          entering={FadeIn.duration(300)}
          exiting={FadeOut.duration(200)}
          style={[StyleSheet.absoluteFill, { backgroundColor: 'rgba(0,0,0,0.7)' }]}
        >
          <TouchableOpacity style={{ flex: 1 }} activeOpacity={1} onPress={onClose} />
        </Animated.View>

        <Animated.View
          entering={ZoomIn.delay(200).duration(400).springify()}
          exiting={ZoomOut.duration(200)}
          style={[styles.modalContainer, { backgroundColor: colors.surface }]}
        >
          {/* Hero Image — only rendered when a valid image URL exists and loads */}
          {hasValidImage ? (
            <View style={styles.imageContainer}>
              <Image
                source={{ uri: imageUri }}
                style={styles.heroImage}
                resizeMode="contain"
                onError={() => setImageFailed(true)}
              />
              <TouchableOpacity style={styles.closeIcon} onPress={onClose}>
                <Ionicons name="close" size={22} color="#FFF" />
              </TouchableOpacity>
            </View>
          ) : (
            <TouchableOpacity
              style={[styles.closeIconNoImage, { backgroundColor: colors.inputBg }]}
              onPress={onClose}
            >
              <Ionicons name="close" size={20} color={colors.textPrimary} />
            </TouchableOpacity>
          )}

          {/* Content */}
          <View style={[styles.content, !hasValidImage && { paddingTop: 44 }]}>
            <Text style={[styles.subject, { color: colors.textPrimary }]}>{notification.subject}</Text>
            <Text style={[styles.message, { color: colors.textSecondary, marginBottom: hasValidLink ? 24 : 8 }]}>
              {notification.message}
            </Text>

            {hasValidLink && (
              <TouchableOpacity style={styles.btnWrapper} onPress={handleAction}>
                <LinearGradient
                  colors={[primary, secondary]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.actionBtn}
                >
                  <Text style={styles.actionBtnText}>{notification.button_text?.trim() || 'Learn More'}</Text>
                  <Ionicons name="arrow-forward" size={18} color="#FFF" style={{ marginLeft: 8 }} />
                </LinearGradient>
              </TouchableOpacity>
            )}

            <Text style={styles.footerBrand}>Powered by {Config.APP_NAME}</Text>
          </View>
        </Animated.View>

        {/* Absolute close button below the modal for easier reach */}
        <Animated.View entering={FadeIn.delay(600)}>
          <TouchableOpacity style={styles.bottomCloseBtn} onPress={onClose}>
            <Ionicons name="close-circle-outline" size={44} color="#FFF" />
          </TouchableOpacity>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  modalContainer: {
    width: '100%',
    maxWidth: 380,
    borderRadius: 32,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 20,
  },
  imageContainer: {
    width: '100%',
    height: 220,
    backgroundColor: '#F3F4F6',
    position: 'relative',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  closeIcon: {
    position: 'absolute',
    top: 16,
    right: 16,
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(0,0,0,0.35)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  closeIconNoImage: {
    position: 'absolute',
    top: 14,
    right: 14,
    width: 34,
    height: 34,
    borderRadius: 17,
    justifyContent: 'center',
    alignItems: 'center',
    zIndex: 10,
  },
  content: {
    padding: 24,
    alignItems: 'center',
  },
  subject: {
    fontSize: 22,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12,
    lineHeight: 28,
  },
  message: {
    fontSize: 15,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 24,
  },
  btnWrapper: {
    width: '100%',
  },
  actionBtn: {
    flexDirection: 'row',
    paddingVertical: 16,
    borderRadius: 16,
    justifyContent: 'center',
    alignItems: 'center',
  },
  actionBtnText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
  footerBrand: {
    marginTop: 20,
    fontSize: 10,
    fontWeight: '600',
    color: '#9CA3AF',
    textTransform: 'uppercase',
    letterSpacing: 1,
  },
  bottomCloseBtn: {
    marginTop: 24,
    opacity: 0.8,
  },
});
