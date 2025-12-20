import { create } from 'zustand';
import { subscribeWithSelector } from 'zustand/middleware';
import axiosInstance from '../lib/axiosInstance';
import { Workspace, useWorkspaceStore } from './useWorkspaceStore';
import { persist } from 'zustand/middleware';

interface User {
  id: number;
  name: string;
  email: string;
}

interface AuthState {
  // State
  token: string | null;
  user: User | null;
  workspaces: Workspace[];
  currentWorkspace: Workspace | null;

  // Actions
  login: (token: string, user: User, workspaces: Workspace[]) => void;
  logout: () => void;
  setToken: (token: string) => void;

  // API actions
  checkAuth: () => Promise<boolean>;
}

// Create the auth store
export const useAuthStore = create(subscribeWithSelector(persist<AuthState, [], [], Pick<AuthState, 'token' | 'user'>>(
  (set, get) => ({
    // Initial state
    token: null,
    user: null,
    workspaces: [],
    currentWorkspace: null,

    // Login action
    login: (token, user, workspaces) => {
      set({
        token,
        user,
        workspaces,
        currentWorkspace: workspaces[0] || null, // Default to first workspace
      });

      // Initialize workspace store
      const workspaceStore = useWorkspaceStore.getState();
      workspaceStore.setWorkspaces(workspaces);

      if (workspaces.length > 0) {
        workspaceStore.setCurrentWorkspace(workspaces[0]);
      }
    },

    // Logout action
    logout: () => {
      set({
        token: null,
        user: null,
        currentWorkspace: null,
      });

      // Clear workspace store
      const workspaceStore = useWorkspaceStore.getState();
      workspaceStore.setWorkspaces([]);
      workspaceStore.setCurrentWorkspace(null);

      // Clear any pending API calls
      axiosInstance.defaults.headers.common['Authorization'] = '';
    },

    // Update token for refresh
    setToken: (token) => {
      set({ token });
      axiosInstance.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    },

    // Check authentication status
    checkAuth: async () => {
      const { token } = get();

      if (!token) {
        return false;
      }

      try {
        const response = await axiosInstance.get('/user');

        // Update user info if needed
        set({ user: response.data.user });
        
        // Update workspaces if provided
        if (response.data.workspaces) {
          const workspaceStore = useWorkspaceStore.getState();
          workspaceStore.setWorkspaces(response.data.workspaces);

          // Ensure we a current workspace
          if (!workspaceStore.currentWorkspace && response.data.workspaces.length > 0) {
            workspaceStore.setCurrentWorkspace(response.data.workspaces[0]);
          }
        }

        return true;
      } catch (error) {
        // Token invalid or expired
        get().logout();
        return false;
      }
    },
  }),
  {
    name: 'auth-storage',
    partialize: (state) => ({
      token: state.token,
      user: state.user
    }),
  }
)));

// Initialize axios headers when token changes
useAuthStore.subscribe(
  (state) => state.token,
  (token) => {
    if (token) {
      axiosInstance.defaults.headers.common['Authorization'] = `Bearer ${token}`;
    } else {
      delete axiosInstance.defaults.headers.common['Authorization'];
    }
  }
);
