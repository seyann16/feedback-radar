import React from "react";
import { BrowserRouter as Router, Routes, Route, Navigate } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "react-query-devtools";
import Login from "./pages/Login";
import Register from "./pages/Register";
import ProtectedRoute from "./components/ProtectedRoute";
import ToastContainer from "./components/ToastContainer";
import ThemeProvider from "./components/ThemeProvider";
import { useUIStore } from "./stores/useUIStore";
import { useWorkspaceStore } from './stores/useWorkspaceStore';
import TopBar from "./components/TopBar";
import Sidebar from "./components/Sidebar";
import Upload from "./pages/Upload";

// Create React Query client
const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 5 * 60 * 1000, // 5 minutes
      gcTime: 10 * 60 * 1000, // 10 minutes
      refetchOnWindowFocus: true,
      retry: (failureCount, error: any) => {
        // No retries for 401/403 errors
        if (error?.response?.status === 401 || error?.response?.status === 403) {
          return false;
        }
        return failureCount < 3;
      },
    },
    mutations: {
      retry: false, // No retry mutations by default
      onError: (error: any) => {
        // Glboal mutation error handler - show toast
        const addToast = useUIStore.getState().addToast;
        if (addToast) {
          addToast({
            type: 'error',
            title: 'Operation failed',
            message: error.response?.data?.message || 'Something went wrong',
            duration: 5000,
          });
        }
      },
    },
  },
});

// Dashboard component (placeholder - we'll build this tomorrow)
const DashboardPlaceholder: React.FC = () => {
  const { addToast } = useUIStore();
  const { workspaces, currentWorkspace, switchWorkspace } = useWorkspaceStore();
  const { sidebarOpen } = useUIStore();

  const handleTestToast = () => {
    addToast({
      type: 'success',
      title: 'Test Toast!',
      message: 'This is a test notification from the dashboard.',
      duration: 3000,
    });
  };
  
  const handleSwitchWorkspace = async () => {
    if (workspaces.length > 1) {
      const nextWorkspace = workspaces.find(w => w.id !== currentWorkspace?.id);
      if (nextWorkspace) {
        await switchWorkspace(nextWorkspace.id);
        addToast({
          type: 'info',
          title: 'Workspace switched',
          message: `Now viewing ${nextWorkspace.name}`,
          duration: 3000,
        });
      }
    }
  };
  
  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <TopBar />
      <div className="flex">
        <Sidebar />

        {/* Main Content */}
        <main className={`flex-1 transition-all duration-300 ${
          sidebarOpen ? 'lg:ml-64' : ''
        }`}>
          <div className="p-4 md:p-8">
          <div className="max-w-7xl mx-auto">
              <div className="flex items-center justify-between mb-8">
                <div>
                  <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
                    Dashboard {currentWorkspace && `- ${currentWorkspace.name}`}
                  </h1>
                  <p className="text-slate-600 dark:text-slate-400 mt-2">
                    Welcome to your feedback analytics dashboard
                  </p>
                </div>
                
                <div className="flex gap-3">
                  <button
                    onClick={handleTestToast}
                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                  >
                    Test Toast
                  </button>
                  
                  {workspaces.length > 1 && (
                    <button
                      onClick={handleSwitchWorkspace}
                      className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-800 dark:text-slate-200 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-600 transition-colors"
                    >
                      Switch Workspace
                    </button>
                  )}
                </div>
              </div>
              
              {/* Stats Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
                <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                    AI Calls Today
                  </h3>
                  <p className="text-3xl font-bold text-primary-600 dark:text-primary-400">
                    {currentWorkspace?.ai_calls_today || 0}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                    Out of 100 daily quota
                  </p>
                </div>
                
                <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                    Workspace Role
                  </h3>
                  <p className="text-3xl font-bold text-slate-800 dark:text-slate-200">
                    {currentWorkspace?.role || 'N/A'}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                    {currentWorkspace?.role === 'owner' ? 'Full access' : 'Limited access'}
                  </p>
                </div>
                
                <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
                  <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-2">
                    Total Workspaces
                  </h3>
                  <p className="text-3xl font-bold text-slate-800 dark:text-slate-200">
                    {workspaces.length}
                  </p>
                  <p className="text-sm text-slate-600 dark:text-slate-400 mt-2">
                    You have access to {workspaces.length} workspace(s)
                  </p>
                </div>
              </div>
              
              {/* Main Content */}
              <div className="bg-white dark:bg-slate-800 rounded-xl p-6 shadow-sm border border-slate-200 dark:border-slate-700">
                <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-4">
                  Quick Start
                </h2>
                <div className="space-y-4">
                  <p className="text-slate-700 dark:text-slate-300">
                    This dashboard will display:
                  </p>
                  <ul className="list-disc list-inside space-y-2 text-slate-600 dark:text-slate-400">
                    <li>Top themes from your feedback</li>
                    <li>Sentiment analysis charts</li>
                    <li>CSV upload progress</li>
                    <li>AI quota usage</li>
                  </ul>
                  <p className="text-slate-600 dark:text-slate-400 mt-4">
                    Coming in Day 12-15: Complete dashboard with skeleton loaders and real data.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </div>
  );
};

const App: React.FC = () => {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <Router>
          <ToastContainer />

          <Routes>
            {/* Public Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="register" element={<Register />} />

            {/* Protected Routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute>
                  <DashboardPlaceholder />
                </ProtectedRoute>
              }
            />

            {/* Upload Route */}
            <Route
              path="/upload"
              element={
                <ProtectedRoute>
                  <Upload />
                </ProtectedRoute>
              }
            />

            {/* Redirect root to dashboard if authenticated, otherwise to login */}
            <Route path="/" element={<Navigate to="dashboard" replace />} />
            {/* 404 fallback */}
            <Route path="*" element={<Navigate to="/login" replace />}/>
          </Routes>
        </Router>
      </ThemeProvider>

      {/* React Query Dev Tools for Development Only */}
      {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
    </QueryClientProvider>
  );
};

export default App;
