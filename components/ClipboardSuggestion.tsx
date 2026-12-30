import React, { useState, useEffect } from 'react';
import { View, Text, TouchableOpacity, StyleSheet, Animated } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { useThemeStore } from '../store/useThemeStore';

interface ClipboardSuggestionProps {
  onSelect: (value: string) => void;
  type?: 'phone' | 'smartcard' | 'meter';
}

const handledValues = new Set<string>();

export default function ClipboardSuggestion({ onSelect, type = 'phone' }: ClipboardSuggestionProps) {
  const { primary, getColors, isDarkMode } = useThemeStore();
  const colors = getColors();
  const [copiedValue, setCopiedValue] = useState<string | null>(null);
  const [visible, setVisible] = useState(false);
  const fadeAnim = useState(new Animated.Value(0))[0];

  const checkClipboard = async () => {
    try {
      const content = await Clipboard.getStringAsync();
      if (!content) {
        setVisible(false);
        return;
      }

      const cleanContent = content.trim().replace(/\s+/g, '');
      
      if (handledValues.has(cleanContent)) {
        setVisible(false);
        return;
      }
      
      // Basic validation: must be digits (possibly with + for phone)
      const isDigits = /^\+?\d+$/.test(cleanContent);
      if (!isDigits) {
        setVisible(false);
        return;
      }

      // Type-specific length validation
      let isValid = false;
      if (type === 'phone') {
        isValid = /^\d{11}$/.test(cleanContent);
      } else if (type === 'smartcard') {
        isValid = cleanContent.length >= 9 && cleanContent.length <= 12;
      } else if (type === 'meter') {
        isValid = cleanContent.length >= 10 && cleanContent.length <= 13;
      }

      if (isValid) {
        setCopiedValue(cleanContent);
        if (!visible) {
          setVisible(true);
          Animated.timing(fadeAnim, {
            toValue: 1,
            duration: 300,
            useNativeDriver: true,
          }).start();
        }
      } else {
        setVisible(false);
      }
    } catch (err) {
      console.log('Clipboard check error:', err);
    }
  };

  useEffect(() => {
    checkClipboard();
    // Re-check periodically or on refocus could be added, 
    // but for now, we'll check on mount.
  }, []);

  if (!visible || !copiedValue) return null;

  return (
    <Animated.View style={[styles.container, { opacity: fadeAnim, backgroundColor: colors.surface, borderColor: primary }]}>
      <TouchableOpacity 
        style={styles.content} 
        onPress={() => {
          handledValues.add(copiedValue);
          onSelect(copiedValue);
          setVisible(false);
        }}
      >
        <Ionicons name="clipboard-outline" size={16} color={primary} style={styles.icon} />
        <Text style={[styles.text, { color: colors.textSecondary }]}>
          Use copied {type}: <Text style={[styles.value, { color: isDarkMode ? '#FFFFFF' : primary }]}>{copiedValue}</Text>
        </Text>
      </TouchableOpacity>
      <TouchableOpacity 
        onPress={() => {
          handledValues.add(copiedValue);
          setVisible(false);
        }} 
        style={styles.closeBtn}
      >
        <Ionicons name="close-circle" size={18} color={colors.textSecondary} />
      </TouchableOpacity>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    marginBottom: 16,
    justifyContent: 'space-between',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
  },
  icon: {
    marginRight: 8,
  },
  text: {
    fontSize: 13,
    fontWeight: '500',
  },
  value: {
    fontWeight: '800',
  },
  closeBtn: {
    marginLeft: 8,
  },
});
