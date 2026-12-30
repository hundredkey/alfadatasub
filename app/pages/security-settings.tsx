import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import { useRouter } from 'expo-router';
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import apiClient from '../../api/client';
import { useAlertStore } from '../../store/useAlertStore';
import { useThemeStore } from '../../store/useThemeStore';
import { getDeviceFriendlyName, getDeviceSignature } from '../../utils/deviceSecurity';

interface ConnectedDevice {
  id: string;
  name: string;
  ip?: string;
  last_used?: string;
}

export default function SecuritySettingsScreen() {
  const router = useRouter();
  const { showAlert } = useAlertStore();
  const { primary, getColors, fonts: storeFonts } = useThemeStore();
  const colors = getColors();

  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [twoFactorEnabled, setTwoFactorEnabled] = useState(false);
  const [deviceCheckEnabled, setDeviceCheckEnabled] = useState(false);
  const [hasRegisteredDevice, setHasRegisteredDevice] = useState(false);
  const [primaryDeviceSignature, setPrimaryDeviceSignature] = useState('');
  const [devices, setDevices] = useState<ConnectedDevice[]>([]);

  const [localSignature, setLocalSignature] = useState('');
  const [localDeviceName, setLocalDeviceName] = useState('');

  const [updating2FA, setUpdating2FA] = useState(false);
  const [updatingDeviceCheck, setUpdatingDeviceCheck] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const sig = await getDeviceSignature();
        setLocalSignature(sig);
        setLocalDeviceName(getDeviceFriendlyName());
      } catch {
        // ignore
      }
    })();
    loadSecuritySettings();
  }, []);

  const loadSecuritySettings = async () => {
    try {
      const response = await apiClient.get('/security-settings');
      const data = response.data?.data || response.data || {};

      setTwoFactorEnabled(Boolean(data.two_factor_enabled));
      setDeviceCheckEnabled(Boolean(data.device_check_enabled));
      setHasRegisteredDevice(Boolean(data.has_registered_device));
      setPrimaryDeviceSignature(data.user_device || '');

      if (Array.isArray(data.devices)) {
        setDevices(data.devices);
      }
    } catch (err: any) {
      const errorMsg =
        err.response?.data?.message || 'Unable to load security settings. Please try again.';
      showAlert({
        title: 'Security Settings',
        message: errorMsg,
        type: 'error',
      });
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const onRefresh = () => {
    setRefreshing(true);
    loadSecuritySettings();
  };

  const handleToggle2FA = async (newValue: boolean) => {
    setUpdating2FA(true);
    const previous = twoFactorEnabled;
    setTwoFactorEnabled(newValue);

    try {
      const response = await apiClient.post('/toggle-2fa', {
        two_factor_enabled: newValue,
      });

      const message =
        response.data?.message ||
        `Two-Factor Authentication ${newValue ? 'enabled' : 'disabled'} successfully.`;
      showAlert({
        title: 'Success',
        message,
        type: 'success',
      });

      if (typeof response.data?.two_factor_enabled === 'boolean') {
        setTwoFactorEnabled(response.data.two_factor_enabled);
      }
    } catch (err: any) {
      setTwoFactorEnabled(previous);
      const errorMsg =
        err.response?.data?.message || 'Failed to update Two-Factor Authentication.';
      showAlert({
        title: 'Update Failed',
        message: errorMsg,
        type: 'error',
      });
    } finally {
      setUpdating2FA(false);
    }
  };

  const handleToggleDeviceCheck = async (newValue: boolean) => {
    setUpdatingDeviceCheck(true);
    const previous = deviceCheckEnabled;
    setDeviceCheckEnabled(newValue);

    try {
      const response = await apiClient.post('/toggle-2fa', {
        device_check_enabled: newValue,
      });

      const message =
        response.data?.message ||
        `Device Verification ${newValue ? 'enabled' : 'disabled'} successfully.`;
      showAlert({
        title: 'Success',
        message,
        type: 'success',
      });

      if (typeof response.data?.device_check_enabled === 'boolean') {
        setDeviceCheckEnabled(response.data.device_check_enabled);
      }
    } catch (err: any) {
      setDeviceCheckEnabled(previous);
      const errorMsg =
        err.response?.data?.message || 'Failed to update Device Verification.';
      showAlert({
        title: 'Update Failed',
        message: errorMsg,
        type: 'error',
      });
    } finally {
      setUpdatingDeviceCheck(false);
    }
  };

  const handleCopySignature = async (sig: string) => {
    if (!sig) return;
    try {
      await Clipboard.setStringAsync(sig);
      showAlert({
        title: 'Copied',
        message: 'Device signature copied to clipboard.',
        type: 'success',
      });
    } catch {
      showAlert({
        title: 'Device Signature',
        message: sig,
        type: 'info',
      });
    }
  };

  const isFullProtection = twoFactorEnabled && deviceCheckEnabled;
  const isModerateProtection = twoFactorEnabled || deviceCheckEnabled;

  const styles = StyleSheet.create({
    safeArea: {
      flex: 1,
      backgroundColor: colors.background,
    },
    header: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 20,
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    headerBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
      backgroundColor: colors.surface,
    },
    headerTitle: {
      fontSize: 18,
      fontWeight: '800',
      fontFamily: fonts.bold,
      color: colors.textPrimary,
    },
    container: {
      padding: 20,
      paddingBottom: 40,
    },
    statusBanner: {
      flexDirection: 'row',
      alignItems: 'center',
      padding: 16,
      borderRadius: 18,
      marginBottom: 20,
      gap: 12,
      borderWidth: 1,
    },
    statusBannerTextWrap: {
      flex: 1,
    },
    statusBannerTitle: {
      fontSize: 15,
      fontWeight: '800',
      fontFamily: fonts.bold,
      marginBottom: 2,
    },
    statusBannerDesc: {
      fontSize: 12,
      lineHeight: 17,
      fontFamily: fonts.regular,
    },
    sectionTitle: {
      fontSize: 15,
      fontWeight: '800',
      fontFamily: fonts.extraBold,
      color: colors.textSecondary,
      textTransform: 'uppercase',
      letterSpacing: 0.5,
      marginBottom: 12,
      marginTop: 8,
      marginLeft: 4,
    },
    cardGroup: {
      borderRadius: 20,
      backgroundColor: colors.surface,
      paddingHorizontal: 16,
      marginBottom: 24,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOpacity: 0.03,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 10,
      elevation: 2,
    },
    settingRow: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingVertical: 18,
    },
    settingRowBorder: {
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    iconWrap: {
      width: 44,
      height: 44,
      borderRadius: 14,
      justifyContent: 'center',
      alignItems: 'center',
      marginRight: 14,
    },
    settingTextWrap: {
      flex: 1,
      marginRight: 12,
    },
    settingTitle: {
      fontSize: 15,
      fontWeight: '700',
      fontFamily: fonts.bold,
      color: colors.textPrimary,
      marginBottom: 4,
    },
    settingDesc: {
      fontSize: 12,
      lineHeight: 18,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
    },
    deviceCard: {
      borderRadius: 20,
      backgroundColor: colors.surface,
      padding: 18,
      marginBottom: 24,
      borderWidth: 1,
      borderColor: colors.border,
      shadowColor: '#000',
      shadowOpacity: 0.03,
      shadowOffset: { width: 0, height: 4 },
      shadowRadius: 10,
      elevation: 2,
    },
    deviceCardHeader: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    deviceCardTitleRow: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 10,
    },
    deviceName: {
      fontSize: 16,
      fontWeight: '800',
      fontFamily: fonts.bold,
      color: colors.textPrimary,
    },
    badge: {
      paddingHorizontal: 10,
      paddingVertical: 4,
      borderRadius: 10,
    },
    badgeText: {
      fontSize: 11,
      fontWeight: '800',
      fontFamily: fonts.bold,
    },
    signatureBox: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.background,
      borderWidth: 1,
      borderColor: colors.border,
      marginTop: 8,
    },
    signatureLabel: {
      fontSize: 11,
      fontFamily: fonts.medium,
      color: colors.textSecondary,
      marginBottom: 2,
    },
    signatureValue: {
      fontSize: 12,
      fontWeight: '600',
      fontFamily: fonts.semiBold,
      color: colors.textPrimary,
    },
    copyBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 4,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: 8,
      backgroundColor: `${primary}15`,
    },
    copyBtnText: {
      fontSize: 11,
      fontWeight: '700',
      fontFamily: fonts.bold,
      color: primary,
    },
    deviceListItem: {
      flexDirection: 'row',
      alignItems: 'center',
      paddingVertical: 14,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    deviceListTextWrap: {
      flex: 1,
    },
    deviceListName: {
      fontSize: 14,
      fontWeight: '700',
      fontFamily: fonts.bold,
      color: colors.textPrimary,
      marginBottom: 2,
    },
    deviceListMeta: {
      fontSize: 12,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
    },
    emptyState: {
      paddingVertical: 24,
      alignItems: 'center',
      justifyContent: 'center',
    },
    emptyStateText: {
      fontSize: 13,
      fontFamily: fonts.medium,
      color: colors.textSecondary,
      marginTop: 6,
    },
    infoNote: {
      flexDirection: 'row',
      alignItems: 'flex-start',
      gap: 8,
      marginTop: 4,
      paddingHorizontal: 6,
    },
    infoNoteText: {
      fontSize: 12,
      lineHeight: 18,
      fontFamily: fonts.regular,
      color: colors.textSecondary,
      flex: 1,
    },
  });

  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.header}>
        <TouchableOpacity style={styles.headerBtn} onPress={() => router.back()}>
          <Ionicons name="arrow-back" size={22} color={colors.textPrimary} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Security & Devices</Text>
        <TouchableOpacity style={styles.headerBtn} onPress={onRefresh} disabled={refreshing}>
          <Ionicons
            name="refresh"
            size={20}
            color={refreshing ? colors.textSecondary : primary}
          />
        </TouchableOpacity>
      </View>

      {loading ? (
        <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
          <ActivityIndicator size="large" color={primary} />
        </View>
      ) : (
        <ScrollView
          contentContainerStyle={styles.container}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              colors={[primary]}
              tintColor={primary}
            />
          }
        >
          {/* Security Status Banner */}
          <View
            style={[
              styles.statusBanner,
              {
                backgroundColor: isFullProtection
                  ? '#ECFDF5'
                  : isModerateProtection
                  ? '#FEF3C7'
                  : '#FEF2F2',
                borderColor: isFullProtection
                  ? '#A7F3D0'
                  : isModerateProtection
                  ? '#FDE68A'
                  : '#FECACA',
              },
            ]}
          >
            <Ionicons
              name={
                isFullProtection
                  ? 'shield-checkmark'
                  : isModerateProtection
                  ? 'shield-half'
                  : 'alert-circle'
              }
              size={28}
              color={
                isFullProtection
                  ? '#10B981'
                  : isModerateProtection
                  ? '#F59E0B'
                  : '#EF4444'
              }
            />
            <View style={styles.statusBannerTextWrap}>
              <Text
                style={[
                  styles.statusBannerTitle,
                  {
                    color: isFullProtection
                      ? '#065F46'
                      : isModerateProtection
                      ? '#92400E'
                      : '#991B1B',
                  },
                ]}
              >
                {isFullProtection
                  ? 'Maximum Protection Active'
                  : isModerateProtection
                  ? 'Standard Protection'
                  : 'Action Recommended'}
              </Text>
              <Text
                style={[
                  styles.statusBannerDesc,
                  {
                    color: isFullProtection
                      ? '#047857'
                      : isModerateProtection
                      ? '#B45309'
                      : '#B91C1C',
                  },
                ]}
              >
                {isFullProtection
                  ? 'Your account is protected by 2FA and strict device verification.'
                  : isModerateProtection
                  ? 'Enable both 2FA and Device Verification for total account safety.'
                  : 'Enable Two-Factor Authentication & Device Verification to protect your funds.'}
              </Text>
            </View>
          </View>

          {/* Account Security Controls */}
          <Text style={styles.sectionTitle}>Authentication Controls</Text>
          <View style={styles.cardGroup}>
            {/* 2FA Toggle */}
            <View style={[styles.settingRow, styles.settingRowBorder]}>
              <View style={[styles.iconWrap, { backgroundColor: '#3B82F615' }]}>
                <Ionicons name="key-outline" size={22} color="#3B82F6" />
              </View>
              <View style={styles.settingTextWrap}>
                <Text style={styles.settingTitle}>Two-Factor Authentication</Text>
                <Text style={styles.settingDesc}>
                  Require an email OTP code whenever signing into your account.
                </Text>
              </View>
              {updating2FA ? (
                <ActivityIndicator size="small" color={primary} />
              ) : (
                <Switch
                  value={twoFactorEnabled}
                  onValueChange={handleToggle2FA}
                  thumbColor={twoFactorEnabled ? primary : '#f4f3f4'}
                  trackColor={{ false: '#767577', true: `${primary}80` }}
                />
              )}
            </View>

            {/* Device Verification Toggle */}
            <View style={styles.settingRow}>
              <View style={[styles.iconWrap, { backgroundColor: '#10B98115' }]}>
                <Ionicons name="hardware-chip-outline" size={22} color="#10B981" />
              </View>
              <View style={styles.settingTextWrap}>
                <Text style={styles.settingTitle}>Device Verification</Text>
                <Text style={styles.settingDesc}>
                  Strictly block unrecognized hardware signatures from logging into your account.
                </Text>
              </View>
              {updatingDeviceCheck ? (
                <ActivityIndicator size="small" color={primary} />
              ) : (
                <Switch
                  value={deviceCheckEnabled}
                  onValueChange={handleToggleDeviceCheck}
                  thumbColor={deviceCheckEnabled ? primary : '#f4f3f4'}
                  trackColor={{ false: '#767577', true: `${primary}80` }}
                />
              )}
            </View>
          </View>

          {/* Current Device Card */}
          <Text style={styles.sectionTitle}>Current Device</Text>
          <View style={styles.deviceCard}>
            <View style={styles.deviceCardHeader}>
              <View style={styles.deviceCardTitleRow}>
                <Ionicons
                  name={Platform.OS === 'ios' ? 'logo-apple' : 'phone-portrait-outline'}
                  size={24}
                  color={primary}
                />
                <Text style={styles.deviceName}>{localDeviceName || 'This Mobile Device'}</Text>
              </View>
              <View style={[styles.badge, { backgroundColor: '#ECFDF5' }]}>
                <Text style={[styles.badgeText, { color: '#059669' }]}>Active Now</Text>
              </View>
            </View>

            <View style={styles.signatureBox}>
              <View style={{ flex: 1, marginRight: 10 }}>
                <Text style={styles.signatureLabel}>Hardware Device Signature</Text>
                <Text style={styles.signatureValue} numberOfLines={1} ellipsizeMode="middle">
                  {localSignature || 'Generating...'}
                </Text>
              </View>
              <TouchableOpacity
                style={styles.copyBtn}
                onPress={() => handleCopySignature(localSignature)}
              >
                <Ionicons name="copy-outline" size={14} color={primary} />
                <Text style={styles.copyBtnText}>Copy</Text>
              </TouchableOpacity>
            </View>
          </View>

          {/* Connected Devices List */}
          <Text style={styles.sectionTitle}>
            Connected Devices {devices.length > 0 ? `(${devices.length})` : ''}
          </Text>
          <View style={styles.cardGroup}>
            {devices.length === 0 ? (
              <View style={styles.emptyState}>
                <Ionicons name="hardware-chip-outline" size={32} color={colors.textSecondary} />
                <Text style={styles.emptyStateText}>
                  {hasRegisteredDevice
                    ? 'No secondary devices recorded.'
                    : 'Current device will register upon next login/action.'}
                </Text>
              </View>
            ) : (
              devices.map((device, index) => {
                const isCurrent =
                  device.id === localSignature ||
                  (primaryDeviceSignature && device.id === primaryDeviceSignature);
                const hasBorder = index < devices.length - 1;

                return (
                  <View
                    key={device.id || index}
                    style={[styles.deviceListItem, !hasBorder && { borderBottomWidth: 0 }]}
                  >
                    <View style={[styles.iconWrap, { backgroundColor: `${primary}12` }]}>
                      <Ionicons
                        name={
                          device.name?.toLowerCase().includes('iphone') ||
                          device.name?.toLowerCase().includes('android')
                            ? 'phone-portrait-outline'
                            : 'laptop-outline'
                        }
                        size={20}
                        color={primary}
                      />
                    </View>
                    <View style={styles.deviceListTextWrap}>
                      <Text style={styles.deviceListName}>{device.name || 'Recognized Device'}</Text>
                      <Text style={styles.deviceListMeta}>
                        {device.ip ? `IP: ${device.ip}` : ''}
                        {device.ip && device.last_used ? ' • ' : ''}
                        {device.last_used ? `Used: ${device.last_used}` : ''}
                      </Text>
                    </View>
                    {isCurrent && (
                      <View style={[styles.badge, { backgroundColor: '#ECFDF5' }]}>
                        <Text style={[styles.badgeText, { color: '#059669' }]}>Primary</Text>
                      </View>
                    )}
                  </View>
                );
              })
            )}
          </View>

          {/* Security Note */}
          <View style={styles.infoNote}>
            <Ionicons name="shield-outline" size={16} color={colors.textSecondary} />
            <Text style={styles.infoNoteText}>
              Device signatures are encrypted cryptographic hardware hashes prefixed with{' '}
              <Text style={{ fontWeight: '700', color: colors.textPrimary }}>vicom_</Text>.
              They safeguard your funds by ensuring only verified devices can access your account.
            </Text>
          </View>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
