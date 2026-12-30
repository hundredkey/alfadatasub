import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import AsyncStorage from '@react-native-async-storage/async-storage';
import apiClient from '../api/client';

export interface Notification {
  subject: string;
  message: string;
  image?: string;
  updated_at: string;
  msgfor?: string;
  status?: string | number | boolean;
  is_active?: boolean | number;
  active?: boolean | number;
  button_url?: string;
  button_text?: string;
}

interface NotificationState {
  notifications: Notification[];
  lastSeenTimestamp: string | null;
  isLoading: boolean;
  hasFetched: boolean;
  fetchNotifications: () => Promise<void>;
  setLastSeen: (timestamp: string) => void;
}

const isNotificationEnabled = (n: any): boolean => {
  if (!n || typeof n !== 'object') return false;
  const statusVal = n.status;
  if (statusVal === 0 || statusVal === '0' || statusVal === false) return false;
  if (typeof statusVal === 'string') {
    const s = statusVal.toLowerCase().trim();
    if (s === 'disabled' || s === 'inactive' || s === 'off' || s === 'false') return false;
  }
  if (n.is_active === false || n.is_active === 0 || n.is_active === '0') return false;
  if (n.active === false || n.active === 0 || n.active === '0') return false;
  return true;
};

export const useNotificationStore = create<NotificationState>()(
  persist(
    (set) => ({
      notifications: [],
      lastSeenTimestamp: null,
      isLoading: false,
      hasFetched: false,
      fetchNotifications: async () => {
        set({ isLoading: true });
        try {
          const response = await apiClient.get('/get-notification', {
            params: { _t: Date.now() },
            headers: {
              'Cache-Control': 'no-cache',
              Pragma: 'no-cache',
            },
          });
          const raw = response.data;
          if (
            raw?.status === 'disabled' ||
            raw?.status === false ||
            raw?.enabled === false
          ) {
            set({ notifications: [], hasFetched: true });
            return;
          }
          const list = Array.isArray(raw) ? raw : Array.isArray(raw?.data) ? raw.data : [];
          const activeList = list.filter(isNotificationEnabled);
          set({ notifications: activeList, hasFetched: true });
        } catch (error: any) {
          console.error('Failed to fetch notifications:', error);
          if (error?.response) {
            set({ notifications: [], hasFetched: true });
          }
        } finally {
          set({ isLoading: false });
        }
      },
      setLastSeen: (timestamp: string) => set({ lastSeenTimestamp: timestamp }),
    }),
    {
      name: 'vtu-notification-storage',
      storage: createJSONStorage(() => AsyncStorage),
      partialize: (state) => ({
        lastSeenTimestamp: state.lastSeenTimestamp,
      }),
    }
  )
);