import AsyncStorage from "@react-native-async-storage/async-storage";
import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

export type AppLockMode = "immediate" | "30m" | "never";

interface User {
  id: number;
  name: string;
  surname: string;
  phone: string;
  email: string;
  wallet: string;
  cashback: string;
  referral_code?: string;
  referral_count?: number;
  wemaBank: string | null;
  sterlingBank: string | null;
  moniepoint: string | null;
  payvessel: string | null;
  status: string;
  KycStatus: string;
  type: string;
  created_at: string;
}

interface AuthState {
  token: string | null;
  user: User | null;
  lastEmail: string | null;
  isBiometricActive: boolean;
  localAvatarUri: string | null;
  lastActive: number | null;
  appLockMode: AppLockMode;
  showLoginPopup: boolean;
  userPassword: string | null;
  cachedTransactions: any[];
  cachedHistoryTransactions: any[];
  setToken: (token: string | null) => void;
  setUser: (user: User | null) => void;
  setLastEmail: (email: string | null) => void;
  setBiometricActive: (active: boolean) => void;
  setLocalAvatarUri: (uri: string | null) => void;
  setUserPassword: (password: string | null) => void;
  setCachedTransactions: (txns: any[]) => void;
  setCachedHistoryTransactions: (txns: any[]) => void;
  logout: () => void;
  lock: () => void;
  updateLastActive: () => void;
  setAppLockMode: (mode: AppLockMode) => void;
  consumeLoginPopup: () => void;
  clearLastEmail: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      token: null,
      user: null,
      lastEmail: null,
      isBiometricActive: false,
      localAvatarUri: null,
      lastActive: null,
      appLockMode: "30m",
      showLoginPopup: false,
      userPassword: null,
      cachedTransactions: [],
      cachedHistoryTransactions: [],
      setToken: (token) => set((state) => ({ token, lastActive: token ? Date.now() : null, showLoginPopup: token ? (!state.token ? true : state.showLoginPopup) : false })),
      setUser: (user) => set({ user }),
      setLastEmail: (email) => {
        set((state) => {
          return {
            lastEmail: email,
            isBiometricActive: state.isBiometricActive ?? false,
          };
        });
      },
      setBiometricActive: (active) => set({ isBiometricActive: active }),
      setLocalAvatarUri: (uri) => set({ localAvatarUri: uri }),
      setUserPassword: (password) => set({ userPassword: password }),
      setCachedTransactions: (txns) => set({ cachedTransactions: txns }),
      setCachedHistoryTransactions: (txns) =>
        set({ cachedHistoryTransactions: txns }),
      logout: () =>
        set({
          token: null,
          user: null,
          lastActive: null,
      showLoginPopup: false,
          userPassword: null,
          cachedTransactions: [],
          cachedHistoryTransactions: [],
        }),
      lock: () => set({ token: null, lastActive: null }),
      updateLastActive: () => set({ lastActive: Date.now() }),
      setAppLockMode: (mode) => set({ appLockMode: mode }),
      consumeLoginPopup: () => set({ showLoginPopup: false }),
      clearLastEmail: () => set({ lastEmail: null }),
    }),
    {
      name: "vtu-auth-storage",
      storage: createJSONStorage(() => AsyncStorage),
    },
  ),
);
