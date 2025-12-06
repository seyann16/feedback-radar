import { create } from 'zustand';

interface User {
  id: number;
  name: string;
  email: string;
}

interface Workspace {
  id: number;
  name: string;
  role: 'owner' | 'admin' | 'member';
  ai_calls_today: number;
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
  setCurrentWorkspace: (workspace: Workspace) => void;
  addWorkspace: (workspace: Workspace) => void;
}

// Create the auth store
export const useAuthStore = create<AuthState>((set) => ({
  // Initial state
  token: null,
  user: null,
  workspaces: [],
  currentWorkspace: null,

  // Login action
  login: (token, user, workspaces) => set({
    token,
    user,
    workspaces,
    currentWorkspace: workspaces[0] || null, // Default to first workspace
  }),

  // Logout action
  logout: () => set({
    token: null,
    user: null,
    workspaces: [],
    currentWorkspace: null,
  }),

  // Update tokn for refresh
  setToken: (token) => set({ token }),

  // Change current workspace
  setCurrentWorkspace: (workspace) => set({ currentWorkspace: workspace }),

  // Add new workspace after creation
  addWorkspace: (workspace) => set((state) => ({
    workspaces: [...state.workspaces, workspace],
  })),
}));