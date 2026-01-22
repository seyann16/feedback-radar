import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useUIStore } from "../stores/useUIStore";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";
import axiosInstance from "../lib/axiosInstance";
import DashboardLayout, { DashboardSummaryStats } from "../components/dashboard/DashboardLayout";
import { downloadFile } from "../lib/download";
import { errorLogger } from "../lib/errorLogger";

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
      await axiosInstance.post(
        `/dashboard/workspace/${currentWorkspace.id}/refresh-cache`
      );
    },
    onSuccess: () => {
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
      errorLogger.error('Dashboard cache refresh failed', err);
      addToast({
        type: "error",
        title: "Refresh Failed",
        message: "Could not refresh cache. You might not have permission.",
        duration: 5000,
      });
    },
  });

  const handleExport = () => {
    if (!currentWorkspace) return;
    downloadFile(`/workspaces/${currentWorkspace.id}/export/workspace.zip`, `workspace-export-${currentWorkspace.id}.zip`)
      .then(() => {
        addToast({
          type: "success",
          title: "Export started",
          message: "Your workspace export download should begin shortly.",
          duration: 3000,
        });
      })
      .catch((err: any) => {
        addToast({
          type: "error",
          title: "Export failed",
          message: err.response?.data?.message || "Could not export workspace.",
          duration: 5000,
        });
      });
  };

  // 3. Loading/Error States
  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg-primary flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
      </div>
    );
  }

  if (error || !currentWorkspace) {
    return (
      <div className="min-h-screen bg-bg-primary p-12 flex justify-center">
        <div className="text-center max-w-md bg-surface border border-border rounded-lg p-8">
          <h2 className="text-xl font-bold text-text-primary">
            Unable to load Dashboard
          </h2>
          <p className="text-text-secondary mt-4">
            {error ? (error as Error).message : "Select a workspace"}
          </p>
          <button
            onClick={() => refetch()}
            className="mt-6 px-6 py-3 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  // 4. Transform Data for Layout
  const statsData = apiResponse?.data;

  const statsProps: DashboardSummaryStats = {
    total_feedback: statsData?.total_feedback || 0,
    positive_pct: statsData?.sentiment_distribution.positive || 0,
    neutral_pct: statsData?.sentiment_distribution.neutral || 0,
    negative_pct: statsData?.sentiment_distribution.negative || 0,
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
