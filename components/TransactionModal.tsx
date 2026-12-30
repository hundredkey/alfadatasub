import { Ionicons } from '@expo/vector-icons';
import { runWithoutAppLock } from '../utils/appLockGuard';
import * as LocalAuthentication from 'expo-local-authentication';
import { useRouter } from 'expo-router';
import * as SecureStore from 'expo-secure-store';
import React, { useEffect, useMemo, useState } from 'react';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  ActivityIndicator,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View
} from 'react-native';
import { useAlertStore } from '../store/useAlertStore';
import { useAuthStore } from '../store/useAuthStore';
import { useThemeStore } from '../store/useThemeStore';
import { getStoredBiometricPin, sanitizeBiometricEmailKey } from '../utils/offlineAuth';

interface TransactionModalProps {
  visible: boolean;
  onClose: () => void;
  onConfirm: (pin: string, onResult?: (success: boolean, message?: string) => void) => void;
  isLoading: boolean;
  amount: string | number;
  title?: string;
  subtitle?: string;
  note?: string;
  hideBiometricBtn?: boolean;
  details?: { label: string; value?: string | number | null }[];
}

let cachedBiometricSupported: boolean | null = null;

export default function TransactionModal({
  visible,
  onClose,
  onConfirm,
  isLoading,
  amount,
  title = "Confirm Transaction",
  subtitle,
  note,
  hideBiometricBtn = false,
  details
}: TransactionModalProps) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { isDarkMode, getColors, primary, fonts: storeFonts } = useThemeStore();
  const fonts = storeFonts || {
    light: 'Outfit_300Light',
    regular: 'Outfit_400Regular',
    medium: 'Outfit_500Medium',
    semiBold: 'Outfit_600SemiBold',
    bold: 'Outfit_700Bold',
    extraBold: 'Outfit_800ExtraBold',
  };
  const { user, isBiometricActive, setBiometricActive } = useAuthStore();
  const { showAlert } = useAlertStore();
  const colors = getColors();
  const [step, setStep] = useState<'confirm' | 'pin'>('confirm');
  const [pin, setPin] = useState('');
  const [enableBiometricToggle, setEnableBiometricToggle] = useState(false);
  const [isBiometricSupported, setIsBiometricSupported] = useState(cachedBiometricSupported ?? false);
  const [isBiometricLoading, setIsBiometricLoading] = useState(false);
  const biometricMode = isBiometricActive && isBiometricSupported && !hideBiometricBtn;
  const canOfferBiometricEnable = !isBiometricActive && isBiometricSupported && !hideBiometricBtn;

  useEffect(() => {
    if (!visible) return;
    if (cachedBiometricSupported !== null) {
      setIsBiometricSupported(cachedBiometricSupported);
      return;
    }
    const checkHardware = async () => {
      try {
        const [compatible, enrolled] = await Promise.all([
          LocalAuthentication.hasHardwareAsync(),
          LocalAuthentication.isEnrolledAsync(),
        ]);
        cachedBiometricSupported = compatible && enrolled;
        setIsBiometricSupported(cachedBiometricSupported);
      } catch {
        cachedBiometricSupported = false;
        setIsBiometricSupported(false);
      }
    };
    checkHardware();
  }, [visible]);

  useEffect(() => {
    if (!visible) {
      setStep('confirm');
      setPin('');
      setEnableBiometricToggle(false);
    }
  }, [visible]);

  const previousIsLoading = React.useRef(isLoading);

  useEffect(() => {
    if (previousIsLoading.current && !isLoading && visible) {
      setPin('');
    }
    previousIsLoading.current = isLoading;
  }, [isLoading, visible]);

  const handleBiometricAuth = async () => {
    const enrolled = await LocalAuthentication.isEnrolledAsync();
    if (!enrolled) return;

    setIsBiometricLoading(true);
    try {
      const result = await runWithoutAppLock(() => LocalAuthentication.authenticateAsync({
        promptMessage: 'Authenticate to complete transaction',
        fallbackLabel: 'Use PIN',
      }));

      if (result.success) {
        if (user?.email) {
          const savedPin = await getStoredBiometricPin(user.email);
          if (savedPin) {
            onConfirm(savedPin);
            return;
          }
        }
        showAlert({
          title: "PIN Required",
          message: "Please enter your 5-digit PIN to complete this transaction.",
          type: 'warning'
        });
      }
    } catch (e) {
      console.log('Biometric error', e);
    } finally {
      setIsBiometricLoading(false);
    }
  };

  const handleConfirm = async (pinOverride?: string) => {
    const currentPin = typeof pinOverride === 'string' ? pinOverride : pin;
    if (currentPin.length < 5) {
      showAlert({
        title: "Error",
        message: "Please enter a 5-digit PIN.",
        type: 'warning'
      });
      return;
    }

    if (enableBiometricToggle && canOfferBiometricEnable) {
      setIsBiometricLoading(true);
      try {
        const result = await runWithoutAppLock(() => LocalAuthentication.authenticateAsync({
          promptMessage: 'Authenticate to enable biometrics for future transactions',
          fallbackLabel: 'Skip',
        }));
        if (result.success && user?.email) {
          const sanitizedEmail = sanitizeBiometricEmailKey(user.email);
          await SecureStore.setItemAsync(`biometric_pin_${sanitizedEmail}`, currentPin);
          setBiometricActive(true);
        }
      } catch (e) {
        console.log('Biometric enrollment error', e);
      } finally {
        setIsBiometricLoading(false);
      }
    }

    onConfirm(currentPin);
  };

  const filteredDetails =
    details?.filter(d => d.value !== undefined && d.value !== null && d.value !== '') || [];

  const formattedAmount = `₦${Number(amount || 0).toLocaleString()}`;

  const styles = useMemo(() => StyleSheet.create({
    modalBg: { flex: 1, justifyContent: 'flex-end' },
    modalPanel: {
      borderTopLeftRadius: 36,
      borderTopRightRadius: 36,
      padding: 24,
      paddingBottom: Math.max(insets.bottom, 24) + 12,
      alignItems: 'center',
      maxHeight: '92%',
    },
    scrollContent: {
      alignItems: 'center',
      width: '100%',
    },
    modalDragBar: { width: 40, height: 5, borderRadius: 3, marginBottom: 20 },
    modalHeading: { fontSize: 22, fontWeight: '800', marginBottom: 8, fontFamily: fonts.bold, textAlign: 'center' },
    modalSub: { fontSize: 15, fontWeight: '600', textAlign: 'center', marginBottom: 18, paddingHorizontal: 10, fontFamily: fonts.medium },
    amountCard: {
      width: '100%',
      borderRadius: 20,
      paddingVertical: 18,
      paddingHorizontal: 16,
      alignItems: 'center',
      marginBottom: 16,
      borderWidth: 1,
    },
    amountLabel: { fontSize: 12, fontFamily: fonts.semiBold, textTransform: 'uppercase', letterSpacing: 1, marginBottom: 6 },
    amountValue: { fontSize: 32, fontWeight: '800', fontFamily: fonts.extraBold },
    detailsBox: { width: '100%', borderRadius: 16, paddingHorizontal: 16, paddingVertical: 6, marginBottom: 16 },
    detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', paddingVertical: 8, gap: 16 },
    detailLabel: { fontSize: 13, fontFamily: fonts.medium },
    detailValue: { flex: 1, textAlign: 'right', fontSize: 14, fontFamily: fonts.bold, fontWeight: '700' },
    pinCardHeader: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      marginBottom: 10,
    },
    backStepBtn: {
      width: 40,
      height: 40,
      borderRadius: 12,
      justifyContent: 'center',
      alignItems: 'center',
    },
    pinAmountBadge: {
      paddingHorizontal: 14,
      paddingVertical: 6,
      borderRadius: 999,
      marginBottom: 14,
    },
    pinAmountBadgeTxt: { fontSize: 14, fontWeight: '700', fontFamily: fonts.bold },
    pinDotsContainer: {
      flexDirection: 'row',
      justifyContent: 'center',
      gap: 16,
      marginBottom: 24,
      marginTop: 6,
    },
    pinDot: {
      width: 20,
      height: 20,
      borderRadius: 10,
      borderWidth: 2,
    },
    keypadContainer: {
      width: '100%',
      marginBottom: 16,
      paddingHorizontal: 20,
    },
    keypadRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      marginBottom: 14,
    },
    keypadBtn: {
      width: 68,
      height: 68,
      borderRadius: 34,
      justifyContent: 'center',
      alignItems: 'center',
    },
    keypadBtnText: {
      fontSize: 26,
      fontWeight: '600',
    },
    forgotPinBtn: { marginBottom: 18 },
    forgotPinTxt: { fontWeight: '600', fontSize: 14, fontFamily: fonts.semiBold },
    biometricBtn: {
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'center',
      marginBottom: 18,
      paddingVertical: 12,
      paddingHorizontal: 20,
      borderRadius: 14,
      borderWidth: 1,
      width: '100%',
    },
    biometricTxt: { marginLeft: 10, fontWeight: '700', fontSize: 15, fontFamily: fonts.bold },
    enableBioRow: {
      width: '100%',
      flexDirection: 'row',
      alignItems: 'center',
      justifyContent: 'space-between',
      paddingHorizontal: 14,
      paddingVertical: 12,
      borderRadius: 14,
      borderWidth: 1,
      marginBottom: 18,
      gap: 12,
    },
    enableBioLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, gap: 10 },
    enableBioTxt: { fontSize: 13, fontWeight: '600', fontFamily: fonts.semiBold, flex: 1 },
    modalBtns: { flexDirection: 'row', gap: 16, width: '100%' },
    cancelBtn: { flex: 1, height: 58, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    cancelBtnTxt: { fontWeight: '700', fontSize: 16, fontFamily: fonts.bold },
    authBtn: { flex: 1, height: 58, borderRadius: 16, justifyContent: 'center', alignItems: 'center' },
    authBtnTxt: { color: '#FFFFFF', fontWeight: '700', fontSize: 16, fontFamily: fonts.bold }
  }), [insets.bottom, fonts]);

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={[styles.modalBg, { backgroundColor: isDarkMode ? 'rgba(0,0,0,0.85)' : 'rgba(17,24,39,0.7)' }]}>
        <View style={[styles.modalPanel, { backgroundColor: colors.surface }]}>
          <View style={[styles.modalDragBar, { backgroundColor: colors.border }]} />

          <ScrollView
            style={{ width: '100%' }}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            bounces={false}
          >
            {step === 'confirm' ? (
              <>
                <Text style={[styles.modalHeading, { color: colors.textPrimary }]}>
                  {title}
                </Text>

                <View
                  style={[
                    styles.amountCard,
                    {
                      backgroundColor: primary + '10',
                      borderColor: primary + '25',
                    },
                  ]}
                >
                  <Text style={[styles.amountLabel, { color: colors.textSecondary }]}>
                    Amount to Pay
                  </Text>
                  <Text style={[styles.amountValue, { color: isDarkMode ? '#FFFFFF' : primary }]}>
                    {formattedAmount}
                  </Text>
                </View>

                {subtitle ? (
                  <Text style={[styles.modalSub, { color: colors.textSecondary }]}>
                    {subtitle}
                  </Text>
                ) : null}

                {filteredDetails.length > 0 && (
                  <View style={[styles.detailsBox, { backgroundColor: isDarkMode ? colors.inputBg : '#F9FAFB' }]}>
                    {filteredDetails.map((d, i, arr) => (
                      <View
                        key={d.label + i}
                        style={[
                          styles.detailRow,
                          i < arr.length - 1 && { borderBottomWidth: 1, borderBottomColor: colors.border },
                        ]}
                      >
                        <Text style={[styles.detailLabel, { color: colors.textSecondary }]}>{d.label}</Text>
                        <Text style={[styles.detailValue, { color: colors.textPrimary }]}>{String(d.value)}</Text>
                      </View>
                    ))}
                  </View>
                )}

                {note ? (
                  <View style={{ backgroundColor: primary + '15', padding: 12, borderRadius: 12, marginBottom: 20, width: '100%', flexDirection: 'row', alignItems: 'flex-start' }}>
                    <Ionicons name="information-circle" size={18} color={isDarkMode ? '#FFFFFF' : primary} style={{ marginRight: 6, marginTop: 2 }} />
                    <Text style={{ color: isDarkMode ? '#FFFFFF' : primary, fontSize: 14, fontWeight: '500', flex: 1, lineHeight: 20 }}>{note}</Text>
                  </View>
                ) : null}

                <View style={styles.modalBtns}>
                  <TouchableOpacity
                    style={[styles.cancelBtn, { backgroundColor: isDarkMode ? colors.inputBg : '#F3F4F6' }]}
                    onPress={onClose}
                    disabled={isLoading}
                  >
                    <Text style={[styles.cancelBtnTxt, { color: colors.textSecondary }]}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.authBtn, { backgroundColor: primary }]}
                    onPress={() => {
                      setPin('');
                      setStep('pin');
                      if (biometricMode) {
                        handleBiometricAuth();
                      }
                    }}
                    disabled={isLoading}
                  >
                    <Text style={styles.authBtnTxt}>Pay</Text>
                  </TouchableOpacity>
                </View>
              </>
            ) : (
              <>
                <View style={styles.pinCardHeader}>
                  <TouchableOpacity
                    style={[styles.backStepBtn, { backgroundColor: isDarkMode ? colors.inputBg : '#F3F4F6' }]}
                    onPress={() => {
                      setStep('confirm');
                      setPin('');
                    }}
                    disabled={isLoading || isBiometricLoading}
                  >
                    <Ionicons name="arrow-back" size={20} color={colors.textPrimary} />
                  </TouchableOpacity>
                  <Text style={[styles.modalHeading, { color: colors.textPrimary, marginBottom: 0 }]}>
                    Enter Transaction PIN
                  </Text>
                  <View style={{ width: 40 }} />
                </View>

                <View style={[styles.pinAmountBadge, { backgroundColor: primary + '15' }]}>
                  <Text style={[styles.pinAmountBadgeTxt, { color: isDarkMode ? '#FFFFFF' : primary }]}>
                    Paying {formattedAmount}
                  </Text>
                </View>

                {/* Custom PIN Dots Display */}
                <View style={styles.pinDotsContainer}>
                  {Array(5).fill(0).map((_, i) => (
                    <View
                      key={i}
                      style={[
                        styles.pinDot,
                        {
                          backgroundColor: i < pin.length ? primary : colors.inputBg,
                          borderColor: i < pin.length ? primary : colors.border
                        }
                      ]}
                    />
                  ))}
                </View>

                {/* Secure Keypad */}
                <View style={styles.keypadContainer}>
                  {[['1', '2', '3'], ['4', '5', '6'], ['7', '8', '9'], ['', '0', 'del']].map((row, rowIdx) => (
                    <View key={rowIdx} style={styles.keypadRow}>
                      {row.map((keyItem, colIdx) => {
                        if (keyItem === '') return <View key={`empty-${colIdx}`} style={styles.keypadBtn} />;
                        if (keyItem === 'del') {
                          return (
                            <TouchableOpacity
                              key="del"
                              style={styles.keypadBtn}
                              onPress={() => setPin(prev => prev.slice(0, -1))}
                              disabled={isLoading || isBiometricLoading}
                            >
                              <Ionicons name="backspace-outline" size={28} color={colors.textPrimary} />
                            </TouchableOpacity>
                          );
                        }
                        return (
                          <TouchableOpacity
                            key={keyItem}
                            style={[styles.keypadBtn, { backgroundColor: isDarkMode ? colors.inputBg : '#F9FAFB' }]}
                            onPress={() => {
                              if (pin.length >= 5) return;
                              const nextPin = pin + keyItem;
                              setPin(nextPin);
                              if (nextPin.length === 5) {
                                handleConfirm(nextPin);
                              }
                            }}
                            disabled={isLoading || isBiometricLoading}
                          >
                            <Text style={[styles.keypadBtnText, { color: colors.textPrimary }]}>{keyItem}</Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  ))}
                </View>

                <TouchableOpacity
                  onPress={() => {
                    onClose();
                    router.push('/(auth)/change-pin');
                  }}
                  style={styles.forgotPinBtn}
                  disabled={isLoading || isBiometricLoading}
                >
                  <Text style={[styles.forgotPinTxt, { color: isDarkMode ? '#FFFFFF' : primary }]}>
                    Forgot or want to change PIN?
                  </Text>
                </TouchableOpacity>

                {biometricMode && (
                  <TouchableOpacity
                    style={[
                      styles.biometricBtn,
                      {
                        backgroundColor: primary + '10',
                        borderColor: primary + '30',
                      },
                    ]}
                    onPress={handleBiometricAuth}
                    disabled={isLoading || isBiometricLoading}
                  >
                    {isBiometricLoading ? (
                      <ActivityIndicator color={primary} size="small" />
                    ) : (
                      <>
                        <Ionicons name="finger-print" size={28} color={primary} />
                        <Text style={[styles.biometricTxt, { color: isDarkMode ? '#FFFFFF' : primary }]}>
                          Confirm with Biometrics
                        </Text>
                      </>
                    )}
                  </TouchableOpacity>
                )}

                {canOfferBiometricEnable && (
                  <View
                    style={[
                      styles.enableBioRow,
                      {
                        backgroundColor: isDarkMode ? colors.inputBg : '#F9FAFB',
                        borderColor: colors.border,
                      },
                    ]}
                  >
                    <View style={styles.enableBioLeft}>
                      <Ionicons name="finger-print-outline" size={22} color={primary} />
                      <Text style={[styles.enableBioTxt, { color: colors.textPrimary }]}>
                        Enable Biometrics for future transactions
                      </Text>
                    </View>
                    <Switch
                      value={enableBiometricToggle}
                      onValueChange={setEnableBiometricToggle}
                      disabled={isLoading || isBiometricLoading}
                      thumbColor={enableBiometricToggle ? primary : '#f4f3f4'}
                      trackColor={{ false: '#767577', true: `${primary}80` }}
                    />
                  </View>
                )}

                <View style={styles.modalBtns}>
                  <TouchableOpacity
                    style={[styles.cancelBtn, { backgroundColor: isDarkMode ? colors.inputBg : '#F3F4F6' }]}
                    onPress={() => {
                      setStep('confirm');
                      setPin('');
                    }}
                    disabled={isLoading || isBiometricLoading}
                  >
                    <Text style={[styles.cancelBtnTxt, { color: colors.textSecondary }]}>Cancel</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.authBtn,
                      { backgroundColor: primary },
                      pin.length < 5 && { backgroundColor: isDarkMode ? colors.border : '#C7D2FE' }
                    ]}
                    onPress={() => handleConfirm()}
                    disabled={isLoading || isBiometricLoading || pin.length < 5}
                  >
                    {isLoading || isBiometricLoading ? (
                      <ActivityIndicator color="#FFF" />
                    ) : (
                      <Text style={styles.authBtnTxt}>Confirm</Text>
                    )}
                  </TouchableOpacity>
                </View>
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}
