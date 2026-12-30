import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import { Config } from '../constants/Config';
import { useAuthStore } from '../store/useAuthStore';
import { useToastStore } from '../store/useToastStore';
import { getDeviceFriendlyName, getDeviceSignature } from '../utils/deviceSecurity';
import { getSecurePassword, isNetworkError, sanitizeEmailKey } from '../utils/offlineAuth';

const apiClient = axios.create({
  baseURL: process.env.EXPO_PUBLIC_API_URL || `https://${Config.WEBSITE_URL}`,
  timeout: 25000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json'
  }
});

apiClient.interceptors.request.use(
  async (config) => {
    const token = useAuthStore.getState().token;
    const isAuthRoute = config.url?.includes('/login') || config.url?.includes('/register');

    const isTransactionRoute =
      typeof config.url === 'string' &&
      /\/(purchase|transfer|withdraw|buy|bulk|airtime-swap|upgrade)/i.test(config.url);
    if (isTransactionRoute) {
      config.timeout = 300000;
    } else if (isAuthRoute || config.url?.includes('/verify-login-otp')) {
      config.timeout = 60000;
    }

    if (token && !isAuthRoute) {
      config.headers.Authorization = `Bearer ${token}`;
    }

    try {
      const signature = await getDeviceSignature();
      if (signature) {
        config.headers['X-Device-Signature'] = signature;
      }

      if (isAuthRoute && config.data && typeof config.data === 'object') {
        if (!config.data.user_device && signature) {
          config.data.user_device = signature;
        }
        if (!config.data.device_info) {
          config.data.device_info = getDeviceFriendlyName();
        }
      }
    } catch {
      // Continue gracefully if device signature resolution fails
    }

    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

let isRefreshing = false;
let failedQueue: Array<{
  resolve: (token: string) => void;
  reject: (err: any) => void;
}> = [];

const processQueue = (error: any, token: string | null = null) => {
  failedQueue.forEach((prom) => {
    if (error) {
      prom.reject(error);
    } else if (token) {
      prom.resolve(token);
    }
  });
  failedQueue = [];
};

const PIN_ERROR_REGEX = /incorrect\s*pin|invalid\s*pin|wrong\s*pin/i;

const disableBiometricOnPinError = async (message: unknown) => {
  if (typeof message !== 'string' || !PIN_ERROR_REGEX.test(message)) {
    return;
  }

  const state = useAuthStore.getState();
  state.setBiometricActive(false);

  const email = (state.lastEmail || state.user?.email || '').trim();
  if (!email) {
    return;
  }

  try {
    const sanitizedEmail = sanitizeEmailKey(email);
    await SecureStore.deleteItemAsync(`biometric_pin_${sanitizedEmail}`);
    const legacyKey = email.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    if (legacyKey && legacyKey !== sanitizedEmail) {
      await SecureStore.deleteItemAsync(`biometric_pin_${legacyKey}`);
    }
  } catch {
    // Ignore SecureStore deletion errors gracefully
  }
};

apiClient.interceptors.response.use(
  async (response) => {
    await disableBiometricOnPinError(response.data?.message);
    return response;
  },
  async (error) => {
    await disableBiometricOnPinError(error.response?.data?.message);

    if (isNetworkError(error)) {
      useToastStore
        .getState()
        .showToast(
          'No internet or weak connection. Using cached data where available.',
          'warning'
        );
    }

    const originalRequest = error.config;
    const status = error.response ? error.response.status : null;
    const isAuthRoute =
      originalRequest?.url?.includes('/login') ||
      originalRequest?.url?.includes('/register') ||
      originalRequest?.url?.includes('/verify-login-otp');

    if (status === 401 && originalRequest && !originalRequest._retry && !isAuthRoute) {
      const state = useAuthStore.getState();
      const email = (state.lastEmail || state.user?.email || '').trim();
      let password = state.userPassword;
      if (!password && email) {
        password = await getSecurePassword(email);
      }

      if (email && password) {
        if (isRefreshing) {
          return new Promise<string>((resolve, reject) => {
            failedQueue.push({ resolve, reject });
          }).then((newToken) => {
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return apiClient(originalRequest);
          });
        }

        originalRequest._retry = true;
        isRefreshing = true;

        try {
          const loginRes = await apiClient.post('/login', { email, password });
          const newToken = loginRes.data?.token;
          if (newToken) {
            state.setToken(newToken);
            if (loginRes.data?.user) {
              state.setUser(loginRes.data.user);
            }
            processQueue(null, newToken);
            originalRequest.headers.Authorization = `Bearer ${newToken}`;
            return apiClient(originalRequest);
          }
          const noTokenError = new Error('Token refresh failed');
          processQueue(noTokenError, null);
          state.logout();
          return Promise.reject(noTokenError);
        } catch (refreshError) {
          processQueue(refreshError, null);
          state.logout();
          return Promise.reject(refreshError);
        } finally {
          isRefreshing = false;
        }
      }

      state.logout();
    }

    return Promise.reject(error);
  }
);

// Pre-warm device signature on startup so first API request does not wait on SecureStore/SHA-256
getDeviceSignature().catch(() => {});

// Fast in-memory stale-while-revalidate cache for read-only catalog/config GET endpoints
const CACHEABLE_GET_PREFIXES = [
  '/get-data-networks',
  '/get-data-types',
  '/get-data-plans',
  '/get-airtime-networks',
  '/get-airtime-type',
  '/get-cable',
  '/get-electricity',
  '/get-exam',
  '/get-banks',
  '/get-call-sub',
  '/get-recharge',
  '/get-data-card',
  '/beneficiaries',
];

const CACHE_TTL_MS = 5 * 60 * 1000;
const STALE_REVALIDATE_MS = 60 * 1000;
const getCache = new Map<string, { response: any; timestamp: number }>();
const inFlightGets = new Map<string, Promise<any>>();

const isCacheableGetUrl = (url?: string): boolean => {
  if (!url) return false;
  return CACHEABLE_GET_PREFIXES.some((prefix) => url.startsWith(prefix));
};

const rawGet = apiClient.get.bind(apiClient);
const rawPost = apiClient.post.bind(apiClient);
const rawDelete = apiClient.delete.bind(apiClient);

const invalidateBeneficiaryCache = (url?: string) => {
  if (url && url.includes('beneficiar')) {
    for (const key of getCache.keys()) {
      if (key.includes('beneficiar')) {
        getCache.delete(key);
      }
    }
  }
};

(apiClient as any).get = function cachedGet(url: string, config?: any) {
  if (!isCacheableGetUrl(url) || config?.params || config?.headers?.['Cache-Control'] === 'no-cache') {
    return rawGet(url, config);
  }

  const now = Date.now();
  const cached = getCache.get(url);
  if (cached && now - cached.timestamp < CACHE_TTL_MS) {
    if (now - cached.timestamp > STALE_REVALIDATE_MS && !inFlightGets.has(url)) {
      const bgReq = rawGet(url, config)
        .then((res) => {
          getCache.set(url, { response: res, timestamp: Date.now() });
          return res;
        })
        .catch(() => cached.response)
        .finally(() => inFlightGets.delete(url));
      inFlightGets.set(url, bgReq);
    }
    return Promise.resolve(cached.response);
  }

  const existing = inFlightGets.get(url);
  if (existing) {
    return existing;
  }

  const req = rawGet(url, config)
    .then((res) => {
      getCache.set(url, { response: res, timestamp: Date.now() });
      return res;
    })
    .finally(() => {
      inFlightGets.delete(url);
    });

  inFlightGets.set(url, req);
  return req;
};

(apiClient as any).post = function trackedPost(url: string, data?: any, config?: any) {
  invalidateBeneficiaryCache(url);
  return rawPost(url, data, config);
};

(apiClient as any).delete = function trackedDelete(url: string, config?: any) {
  invalidateBeneficiaryCache(url);
  return rawDelete(url, config);
};

export default apiClient;