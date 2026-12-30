import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useToastStore, ToastType } from '../store/useToastStore';

const TOAST_COLORS: Record<ToastType, { bg: string; border: string; icon: keyof typeof Ionicons.glyphMap }> = {
  warning: { bg: '#92400E', border: '#F59E0B', icon: 'wifi-outline' },
  error: { bg: '#991B1B', border: '#EF4444', icon: 'alert-circle-outline' },
  success: { bg: '#065F46', border: '#10B981', icon: 'checkmark-circle-outline' },
  info: { bg: '#1E3A8A', border: '#3B82F6', icon: 'information-circle-outline' },
};

export const NetworkToast: React.FC = () => {
  const { visible, message, type, hideToast } = useToastStore();
  const insets = useSafeAreaInsets();

  if (!visible || !message) {
    return null;
  }

  const palette = TOAST_COLORS[type] || TOAST_COLORS.info;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.container, { top: Math.max(insets.top, 12) + 6 }]}
    >
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={hideToast}
        style={[
          styles.toast,
          { backgroundColor: palette.bg, borderColor: palette.border },
        ]}
      >
        <Ionicons name={palette.icon} size={18} color="#FFFFFF" style={styles.icon} />
        <Text style={styles.text} numberOfLines={2}>
          {message}
        </Text>
        <Ionicons name="close" size={16} color="#E5E7EB" />
      </TouchableOpacity>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 9999,
    elevation: 20,
  },
  toast: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.25,
    shadowRadius: 8,
  },
  icon: {
    marginRight: 10,
  },
  text: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
    marginRight: 8,
  },
});
