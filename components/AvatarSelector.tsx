import React from 'react';
import { runWithoutAppLock } from '../utils/appLockGuard';
import { View, TouchableOpacity, Image, StyleSheet, Alert } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';

interface AvatarSelectorProps {
  size?: number;
  showEditButton?: boolean;
}

export default function AvatarSelector({ size = 64, showEditButton = true }: AvatarSelectorProps) {
  const { localAvatarUri, setLocalAvatarUri } = useAuthStore();
  const { primary, getColors } = useThemeStore();
  const colors = getColors();

  const pickImage = async () => {
    // Request permission
    const { status } = await runWithoutAppLock(() => ImagePicker.requestMediaLibraryPermissionsAsync());
    
    if (status !== 'granted') {
      Alert.alert('Permission Denied', 'Sorry, we need camera roll permissions to make this work!');
      return;
    }

    const result = await runWithoutAppLock(() => ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    }));

    if (!result.canceled) {
      setLocalAvatarUri(result.assets[0].uri);
    }
  };

  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <View style={[styles.avatarWrapper, { borderRadius: size / 2, backgroundColor: colors.inputBg }]}>
        {localAvatarUri ? (
          <Image source={{ uri: localAvatarUri }} style={{ width: size, height: size, borderRadius: size / 2 }} />
        ) : (
          <View style={[styles.placeholder, { width: size, height: size, borderRadius: size / 2 }]}>
            <Ionicons name="person" size={size * 0.6} color={colors.textSecondary} />
          </View>
        )}
      </View>
      
      {showEditButton && (
        <TouchableOpacity 
          style={[styles.editBadge, { backgroundColor: primary, bottom: -2, right: -2 }]} 
          onPress={pickImage}
          activeOpacity={0.8}
        >
          <Ionicons name="pencil" size={size * 0.22} color="#FFF" />
        </TouchableOpacity>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'relative',
  },
  avatarWrapper: {
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  placeholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  editBadge: {
    position: 'absolute',
    width: '35%',
    height: '35%',
    borderRadius: 100,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#FFF',
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3.84,
  }
});
