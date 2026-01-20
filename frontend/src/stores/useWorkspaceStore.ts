import { create } from "zustand";
import { persist } from "zustand/middleware";
import axiosInstance from '../lib/axiosInstance';
import { useAuthStore } from "./useAuthStore";

export interface QuotaSummary {
  plan_name: string;
  plan_type: string;
  monthly: {
    used: number;
    limit: number;
    remaining: number;
    percentage: number;
  };
  daily: {
    used: number;
    limit: number;
    remaining: number;
    percentage: number;
  };
}

export interface Workspace {
  id: number;
  name: string;
  role: 'owner' | 'admin' | 'member';
  ai_calls_today: number;
  daily_limit?: number;
  daily_remaining?: number;
  quota_summary?: QuotaSummary;
  plan_type?: string;
  settings?: Record<string, any>;
}

interface WorkspaceState {
  // Current workspace
  currentWorkspace: Workspace | null;

  // All user's workspaces
  workspaces: Workspace[];

  // Actions
  setCurrentWorkspace: (workspace: Workspace | null) => void;
  setWorkspaces: (workspaces: Workspace[]) => void;
  addWorkspace: (workspace: Workspace) => void;
  updateWorkspace: (id: number, updates: Partial<Workspace>) => void;
  removeWorkspace: (id: number) => void;

  // API actions
  fetchWorkspaces: () => Promise<void>;
  switchWorkspace: (workspaceId: number) => Promise<boolean>;
  createWorkspace: (name: string) => Promise<Workspace | null>;

  // Helper getters
  isWorkspaceOwner: () => boolean;
  canManageWorkspace: () => boolean;
  canUploadCSV: () => boolean;
}

export const useWorkspaceStore = create<WorkspaceState>()(
  persist(
    (set, get) => ({
      // Initial state
      currentWorkspace: null,
      workspaces: [],

      // Basic state setters
      setCurrentWorkspace: (workspace) => set({ currentWorkspace: workspace }),
      setWorkspaces: (workspaces) => set({ workspaces }),

      addWorkspace: (workspace) => set((state) => ({
        workspaces: [...state.workspaces, workspace],
      })),

      updateWorkspace: (id, updates) => set((state) => ({
        workspaces: state.workspaces.map((ws) => ws.id === id ? { ...ws, ...updates } : ws),
        currentWorkspace: state.currentWorkspace?.id === id ? { ...state.currentWorkspace, ...updates } : state.currentWorkspace,
      })),

      removeWorkspace: (id) => set((state) => ({
        workspaces: state.workspaces.filter((ws) => ws.id !== id),
        currentWorkspace: state.currentWorkspace?.id === id ? null : state.currentWorkspace,
      })),

      // API: Fetch all user's workspaces
      fetchWorkspaces: async () => {
        try {
          const response = await axiosInstance.get('/workspaces');
          const workspaces = response.data as Workspace[];
          set((state) => {
            const currentId = state.currentWorkspace?.id;
            const refreshedCurrent =
              currentId ? workspaces.find((ws) => ws.id === currentId) ?? null : state.currentWorkspace;

            return {
              workspaces,
              currentWorkspace: refreshedCurrent,
            };
          });
        } catch (error) {
          console.error('Failed to fetch workspaces:', error);
          throw error;
        }
      },

      // API: Switch current workspace
      switchWorkspace: async (workspaceId) => {
        try {
          await axiosInstance.post(`/workspaces/${workspaceId}/switch`);

          // Update current workspace
          const workspace = get().workspaces.find((ws) => ws.id === workspaceId);
          if (workspace) {
            set({ currentWorkspace: workspace });
          }

          return true;
        } catch (error) {
          console.error('Failed to switch workspace:', error);
          return false;
        }
      },

      // API: Create new workspace
      createWorkspace: async (name) => {
        try {
          const response = await axiosInstance.post('/workspaces/create', { name });
          const newWorkspace = response.data;

          // Add to store
          get().addWorkspace(newWorkspace);
          const authStore = useAuthStore.getState();
          authStore.workspaces = [...authStore.workspaces, newWorkspace];
          return newWorkspace;
        } catch (error) {
          console.error('Failed to create workspace:', error);
          return null;
        }
      },

      // Helper: Check if current user is workspace owner
      isWorkspaceOwner: () => {
        const { currentWorkspace } = get();
        return currentWorkspace?.role === 'owner';
      },

      // Helper: Check if user can manage workspace (owner or admin)
      canManageWorkspace: () => {
        const { currentWorkspace } = get();
        return currentWorkspace?.role === 'owner' || currentWorkspace?.role === 'admin';
      },

      // Helper: Check if user can upload CSV (any role except maybe restricted member)
      canUploadCSV: () => {
        const { currentWorkspace } = get();
        // All roles can upload in MVP, but some are restricted
        return !!currentWorkspace;
      }

    }),
    {
      name: 'workspace-storage',
      // Only persist these fields
      partialize: (state) => ({
        currentWorkspace: state.currentWorkspace,
        workspaces: state.workspaces,
      }),
    }
  )
);