import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useUIStore } from "../stores/useUIStore";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";
import axiosInstance from "../lib/axiosInstance";
import DashboardLayout, { DashboardSummaryStats } from "../components/dashboard/DashboardLayout";

// Define the shape of the API response from DashboardController@summary
interface SummaryApiResponse {
  data: {
    total_feedback: number;
    today_feedback: number;
    unique_themes: number;
    sentiment_distribution: {
      positive: number;
      negative: number;
      neutral: number;
    };
  };
  meta: {
    endpoint: string;
    lightweight: boolean;
  };
}

const Dashboard: React.FC = () => {
  const { currentWorkspace } = useWorkspaceStore();
  const { addToast } = useUIStore();
  const queryClient = useQueryClient();
  const [lastUpdated, setLastUpdated] = useState<string>(
    new Date().toISOString()
  );

  // 1. Fetch Summary Stats
  const {
    data: apiResponse,
    isLoading,
    error,
    refetch,
  } = useQuery<SummaryApiResponse>({
    queryKey: ["dashboard-summary", currentWorkspace?.id],
    queryFn: async () => {
      if (!currentWorkspace) throw new Error("No workspace selected");

      // Using the actual endpoint from api.php: Route::get('/summary', ...)
      const response = await axiosInstance.get("/dashboard/summary", {
        params: { workspace_id: currentWorkspace.id },
      });
      return response.data;
    },
    enabled: !!currentWorkspace?.id,
    staleTime: 5 * 60 * 1000,
  });

  // 2. Handle Refresh (Trigger backend cache refresh)
  const refreshCacheMutation = useMutation({
    mutationFn: async () => {
      if (!currentWorkspace) return;
      // Matching api.php: Route::post('/workspace/{workspace}/refresh-cache', ...)
      await axiosInstance.post(
        `/dashboard/workspace/${currentWorkspace.id}/refresh-cache`
      );
    },
    onSuccess: () => {
      // Invalidate all dashboard related queries
      queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-themes"] });
      queryClient.invalidateQueries({ queryKey: ["sentiment-trend"] });

      setLastUpdated(new Date().toISOString());
      addToast({
        type: "success",
        title: "Dashboard Refreshed",
        message: "Analysis cache updated successfully.",
        duration: 3000,
      });
    },
    onError: (err) => {
      console.error(err);
      addToast({
        type: "error",
        title: "Refresh Failed",
        message: "Could not refresh cache. You might not have permission.",
        duration: 5000,
      });
    },
  });

  const handleExport = () => {
    addToast({
      type: "info",
      title: "Coming Soon",
      message: "Export feature in development.",
    });
  };

  // 3. Loading/Error States
  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-cool-50 to-slate-cool-100 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600" />
      </div>
    );
  }

  if (error || !currentWorkspace) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-slate-cool-50 to-slate-cool-100 p-12 flex justify-center">
        <div className="text-center max-w-md bg-white rounded-3xl shadow-clay p-8">
          <h2 className="text-xl font-bold text-slate-cool-900">
            Unable to load Dashboard
          </h2>
          <p className="text-slate-cool-600 mt-4">
            {error ? (error as Error).message : "Select a workspace"}
          </p>
          <button
            onClick={() => refetch()}
            className="mt-6 px-6 py-3 bg-primary-600 text-white rounded-3xl hover:bg-primary-700 transition-all shadow-clay-positive active:scale-95 active:shadow-clay-pressed"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // 4. Transform Data for Layout
  // The backend returns pre-calculated percentages in sentiment_distribution
  const statsData = apiResponse?.data;

  const statsProps: DashboardSummaryStats = {
    total_feedback: statsData?.total_feedback || 0,
    positive_pct: statsData?.sentiment_distribution.positive || 0,
    neutral_pct: statsData?.sentiment_distribution.neutral || 0,
    negative_pct: statsData?.sentiment_distribution.negative || 0,
    // Backend doesn't track "active_users", so we use "today_feedback" as the activity metric
    feedback_today: statsData?.today_feedback || 0,
    total_themes: statsData?.unique_themes || 0,
  };

  return (
    <DashboardLayout
      workspaceId={currentWorkspace.id}
      workspaceName={currentWorkspace.name}
      stats={statsProps}
      lastUpdated={lastUpdated}
      isRefreshing={refreshCacheMutation.isPending}
      onRefresh={() => refreshCacheMutation.mutate()}
      onExport={handleExport}
    />
  );
};

export default Dashboard;
