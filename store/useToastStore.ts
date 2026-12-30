import { create } from 'zustand';

export type ToastType = 'info' | 'warning' | 'error' | 'success';

interface ToastState {
  visible: boolean;
  message: string;
  type: ToastType;
  showToast: (message: string, type?: ToastType, durationMs?: number) => void;
  hideToast: () => void;
}

let toastTimer: ReturnType<typeof setTimeout> | null = null;

export const useToastStore = create<ToastState>((set) => ({
  visible: false,
  message: '',
  type: 'info',
  showToast: (message, type = 'info', durationMs = 3500) => {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    set({ visible: true, message, type });
    if (durationMs > 0) {
      toastTimer = setTimeout(() => {
        set({ visible: false });
        toastTimer = null;
      }, durationMs);
    }
  },
  hideToast: () => {
    if (toastTimer) {
      clearTimeout(toastTimer);
      toastTimer = null;
    }
    set({ visible: false });
  },
}));
