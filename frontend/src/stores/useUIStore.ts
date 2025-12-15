import { create } from "zustand";
import { persist } from "zustand/middleware";

type ToastStatus = "entering" | "visible" | "leaving";

export interface Toast {
  id: string;
  type: 'success' | 'error' | 'warning' | 'info';
  title: string;
  message?: string;
  status: ToastStatus;
  duration?: number; // Auto-dismiss after ms
};

interface UIState {
  // Theme
  darkMode: boolean;
  toggleDarkMode: () => void;
  setDarkMode: (enabled: boolean) => void;

  // Sidebar
  sidebarOpen: boolean;
  toggleSidebar: () => void;
  setSidebarOpen: (open: boolean) => void;

  // Toasts
  toasts: Toast[];
  addToast: (toast: Omit<Toast, 'id' | "status">) => string;
  removeToast: (id: string) => void;
  clearToasts: () => void;

  // Modal
  activeModal: string | null;
  openModal: (modalId: string) => void;
  closeModal: () => void;

  // Loading states
  loadingStates: Record<string, boolean>;
  setLoading: (key: string, loading: boolean) => void;
  isLoading: (key: string) => boolean;
}

// Generate unique ID for toasts
const generateId = () => Math.random().toString(36).substring(2) + Date.now().toString(36);

export const useUIStore = create<UIState>()(
  persist(
    (set, get) => ({
      // Theme state (default to system preference)
      darkMode: window.matchMedia('(prefers-color-scheme: dark)').matches,
      toggleDarkMode: () => set((state) => ({ darkMode: !state.darkMode })),
      setDarkMode: (enabled) => set({ darkMode: enabled }),
      
      // Sidebar state (default closed on mobile, open on desktop)
      sidebarOpen: window.innerWidth >= 768, // md breakpoint
      toggleSidebar: () => set((state) => ({ sidebarOpen: !state.sidebarOpen })),
      setSidebarOpen: (open) => set({ sidebarOpen: open }),

      // Toasts queue
      toasts: [],

      addToast: (toast) => {
        const id = generateId();
        const newToast = { 
          ...toast, 
          id, 
          status: "entering" as ToastStatus,
        };

        set((state) => ({
          toasts: [...state.toasts, newToast],
        }));

        // Mark as visible
        setTimeout(() => {
          set((state) => ({
            toasts: state.toasts.map((t): Toast => t.id === id ? ({ ...t, status: "visible" as ToastStatus } as Toast): t),
          }))
        }, 0);

        // Auto-dismiss if duration is set
        if (toast.duration && toast.duration > 0) {
          setTimeout(() => {
            // Start leaving animation
            set((state) => ({
              toasts: state.toasts.map((t): Toast => t.id === id ? ({ ...t, status: "leaving" as ToastStatus }) as Toast : t),
            }));

            // Remove after animation duration
            const animationMs = 300;
            setTimeout(() => {
              get().removeToast(id);
            }, animationMs);
          }, toast.duration);
        }

        return id;
      },

      removeToast: (id) => {
        set((state) => ({
          toasts: state.toasts.filter((toast) => toast.id !== id),
        }));
      },

      clearToasts: () => set({ toasts: [] }),

      // Modal management
      activeModal: null,

      openModal: (modalId) => set({ activeModal: modalId }),
      closeModal: () => set({ activeModal: null }),

      // Loading states (for API calls, etc.)
      loadingStates: {},

      setLoading: (key, loading) =>
        set((state) => ({
          loadingStates: {
            ...state.loadingStates,
            [key]: loading,
          },
        })),
      
      isLoading: (key) => get().loadingStates[key] || false,  
    }),
    {
      name: 'ui-storage',
      partialize: (state) => ({
        // Only persist theme preference
        darkMode: state.darkMode,
      }),
    }
  ),  
);