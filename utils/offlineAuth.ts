import * as SecureStore from 'expo-secure-store';
import { useAuthStore } from '../store/useAuthStore';

export function sanitizeEmailKey(email: string): string {
  return email.trim().toLowerCase().replace(/[^a-zA-Z0-9.\-_]/g, '_');
}

export function sanitizeBiometricEmailKey(email: string): string {
  return email.trim().replace(/[^a-zA-Z0-9.\-_]/g, '_');
}

export async function getStoredBiometricPin(email: string): Promise<string | null> {
  try {
    const primaryKey = sanitizeBiometricEmailKey(email);
    const value = await SecureStore.getItemAsync(`biometric_pin_${primaryKey}`);
    if (value) return value;

    const lowerKey = sanitizeEmailKey(email);
    if (lowerKey !== primaryKey) {
      return await SecureStore.getItemAsync(`biometric_pin_${lowerKey}`);
    }
    return null;
  } catch {
    return null;
  }
}

export async function syncAndResolvePostAuthRoute(
  email?: string | null
): Promise<'/(auth)/setup-flow' | '/(tabs)'> {
  if (!email) return '/(tabs)';
  try {
    const primaryKey = sanitizeBiometricEmailKey(email);
    const lowerKey = sanitizeEmailKey(email);

    const existingPin = await getStoredBiometricPin(email);
    const pinSetupDone =
      (await SecureStore.getItemAsync(`pin_setup_${primaryKey}`)) ||
      (lowerKey !== primaryKey
        ? await SecureStore.getItemAsync(`pin_setup_${lowerKey}`)
        : null);

    useAuthStore.getState().setBiometricActive(!!existingPin);

    if (!existingPin && !pinSetupDone) {
      return '/(auth)/setup-flow';
    }
  } catch {
    // Ignore SecureStore failures gracefully
  }
  return '/(tabs)';
}

export async function saveSecurePassword(email: string, password: string): Promise<void> {
  try {
    const sanitizedEmail = sanitizeEmailKey(email);
    await SecureStore.setItemAsync(`password_${sanitizedEmail}`, password);
  } catch {
    // Ignore SecureStore failures gracefully
  }
}

export async function getSecurePassword(email: string): Promise<string | null> {
  try {
    const sanitizedEmail = sanitizeEmailKey(email);
    const value = await SecureStore.getItemAsync(`password_${sanitizedEmail}`);
    if (value) return value;

    const legacyKey = email.trim().replace(/[^a-zA-Z0-9.\-_]/g, '_');
    if (legacyKey && legacyKey !== sanitizedEmail) {
      return await SecureStore.getItemAsync(`password_${legacyKey}`);
    }
    return null;
  } catch {
    return null;
  }
}

export function isNetworkError(err: any): boolean {
  if (!err) return false;
  if (!err.response) return true;
  if (err.code === 'ERR_NETWORK' || err.code === 'ECONNABORTED') return true;
  const msg = String(err.message || '').toLowerCase();
  return msg.includes('network error') || msg.includes('timeout');
}

export async function attemptOfflineLogin(email: string, password: string): Promise<boolean> {
  const normalizedInput = email.trim().toLowerCase();
  const state = useAuthStore.getState();

  const storedEmail = (state.lastEmail || state.user?.email || '').trim().toLowerCase();
  if (!storedEmail || storedEmail !== normalizedInput || !state.user) {
    return false;
  }

  let storedPassword = state.userPassword;
  if (!storedPassword) {
    storedPassword = await getSecurePassword(email);
  }

  if (!storedPassword || storedPassword !== password) {
    return false;
  }

  state.setToken(state.token || 'offline-cached-session');
  state.setLastEmail(email.trim());
  state.setUserPassword(password);
  return true;
}
