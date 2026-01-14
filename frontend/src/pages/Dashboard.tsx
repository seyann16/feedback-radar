import React, { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { useUIStore } from "../stores/useUIStore";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";
import axiosInstance from "../lib/axiosInstance";
import DashboardLayout, { DashboardSummaryStats } from "./DashboardLayout";

interface ApiStatsResponse {
  total_feedback: number;
  sentiment_counts: {
    positive: number;
    neutral: number;
    negative: number;
  };
  active_users_count: number;
  total_themes_count: number;
}

const Dashboard: React.FC = () => {
  const { currentWorkspace } = useWorkspaceStore();
  const { addToast } = useUIStore();
  const queryClient = useQueryClient();
  const [lastUpdated, setLastUpdated] = useState<string>(new Date().toISOString());

  const {
    data: apiStats,
    isLoading,
    error,
    refetch,
  } = useQuery<ApiStatsResponse>({
    queryKey: ["dashboard-stats", currentWorkspace?.id],
    queryFn: async () => {
      if (!currentWorkspace) throw new Error("No workspace selected");
      
      const response = await axiosInstance.get("/dashboard/stats", {
        params: { workspace_id: currentWorkspace.id }
      });
      return response.data;
    },
    enabled: !!currentWorkspace?.id,
    staleTime: 5 * 60 * 1000, 
  });

  const refreshCacheMutation = useMutation({
    mutationFn: async () => {
      if (!currentWorkspace) return;
      await axiosInstance.post("/dashboard/refresh-cache", {}, {
        params: { workspace_id: currentWorkspace.id },
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["dashboard-stats"] });
      queryClient.invalidateQueries({ queryKey: ["dashboard-themes"] });
      queryClient.invalidateQueries({ queryKey: ["sentiment-trend"] });
      
      setLastUpdated(new Date().toISOString());
      addToast({
        type: "success",
        title: "Dashboard Refreshed",
        message: "Analysis cache updated.",
        duration: 3000,
      });
    },
    onError: (err) => {
      console.error(err);
      addToast({
        type: "error",
        title: "Refresh Failed",
        message: "Could not refresh cache.",
        duration: 5000,
      });
    },
  });

  const handleExport = () => {
    addToast({ type: "info", title: "Coming Soon", message: "Export feature in development." });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (error || !currentWorkspace) {
    return (
      <div className="min-h-screen bg-gray-50 p-8 flex justify-center">
         <div className="text-center max-w-md">
            <h2 className="text-xl font-bold text-gray-900">Unable to load Dashboard</h2>
            <p className="text-gray-600 mt-2">{error ? (error as Error).message : "Select a workspace"}</p>
            <button onClick={() => refetch()} className="mt-4 px-4 py-2 bg-blue-600 text-white rounded-lg">
              Retry
            </button>
         </div>
      </div>
    );
  }

  const total = apiStats?.total_feedback || 0;
  
  const getPct = (val: number) => total > 0 ? Math.round((val / total) * 100) : 0;

  const statsProps: DashboardSummaryStats = {
    total_feedback: total,
    positive_pct: getPct(apiStats?.sentiment_counts.positive || 0),
    neutral_pct: getPct(apiStats?.sentiment_counts.neutral || 0),
    negative_pct: getPct(apiStats?.sentiment_counts.negative || 0),
    active_users: apiStats?.active_users_count || 0,
    total_themes: apiStats?.total_themes_count || 0,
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
