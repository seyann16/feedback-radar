import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  MessageSquare,
  Smile,
  Frown,
  Meh,
  TrendingUp,
  Download,
  RefreshCw,
} from "lucide-react";
import { useUIStore } from "../stores/useUIStore";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";
import axiosInstance from "../lib/axiosInstance";
import SkeletonCard from "../components/Skeleton/SkeletonCard";
import SkeletonChart from "../components/Skeleton/SkeletonChart";

interface DashboardStats {
  total_feedback: number;
  sentiment: {
    positive: number;
    negative: number;
    neutral: number;
  };
  themes: Array<{
    name: string;
    frequency: number;
    last_seen: string;
  }>;
  ai_calls_today: number;
  ai_calls_remaining: number;
}

const Dashboard: React.FC = () => {
  const { currentWorkspace } = useWorkspaceStore();
  const { addToast } = useUIStore();
  const [refreshing, setRefreshing] = useState(false);

  const {
    data: dashboardData,
    isLoading,
    error,
    refetch,
  } = useQuery<DashboardStats>({
    queryKey: ["dashboard", currentWorkspace?.id],
    queryFn: async () => {
      if (!currentWorkspace) throw new Error("No workspace selected");
      const response = await axiosInstance.get(
        `/workspaces/${currentWorkspace.id}/dashboard`
      );
      return response.data;
    },
    enabled: !!currentWorkspace?.id,
    staleTime: 5 * 60 * 1000,
  });

  const handleRefresh = async () => {
    setRefreshing(true);
    try {
      await refetch();
      addToast({
        type: "success",
        title: "Dasbhoard updated",
        duration: 3000,
      });
    } catch (err) {
      addToast({
        type: "error",
        title: "Failed to refresh",
        message: `Error: ${err}, Please try again.`,
        duration: 5000,
      });
    } finally {
      setRefreshing(false);
    }
  };

  const handleExport = () => {
    addToast({
      type: "info",
      title: "Export feature coming soon",
      message: "Data export will be available in the next update",
      duration: 5000,
    });
  };

  if (error) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 pb-2 md:p-0">
        <div className="max-w-7xl mx-auto">
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-8 text-center">
            <h2 className="text-2xl font-bold text-red-800 dark:text-red-300 mb-4">
              Failed to load dashboard
            </h2>
            <p className="text-red-700 dark:text-red-400 mb-6">
              {error instanceof Error
                ? error.message
                : "An unknown error occurred"}
            </p>
            <button
              onClick={() => refetch()}
              className="px-6 py-3 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
            >
              Retry
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900">
      <div className="p-4 md:p-8">
        <div className="max-w-7xl mx-auto">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-8">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
                Dashboard
              </h1>
              <p className="text-slate-600 dark:text-slate-400 mt-2">
                {currentWorkspace?.name || "No workspace selected"}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <button
                onClick={handleRefresh}
                disabled={refreshing || isLoading}
                className="px-4 py-2 bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-300 dark:hover:bg-slate-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors items-center gap-2"
              >
                <RefreshCw
                  className={`h-4 w-4 ${refreshing ? "animate-spin" : ""}`}
                />
              </button>

              <button
                onClick={handleExport}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2"
              >
                <Download className="h-4 w-4" />
                Export
              </button>
            </div>
          </div>

          {/* KPI Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6 mb-8">
            {isLoading ? (
              // Skeleton KPI Cards
              <>
                {[...Array(4)].map((_, i) => (
                  <SkeletonCard key={i} height="h-24" />
                ))}
              </>
            ) : (
              <>
                {/* Total Feedback Card */}
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                      <MessageSquare className="h-6 w-6 text-blue-600 dark:text-blue-400" />
                    </div>
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                      Total
                    </span>
                  </div>
                  <h3 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
                    {dashboardData?.total_feedback?.toLocaleString() || 0}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    Feedback items analyzed
                  </p>
                </div>

                {/* Positive Sentiment Card */}
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                      <Smile className="h-6 w-6 text-green-600 dark:text-green-400" />
                    </div>
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                      Positive
                    </span>
                  </div>
                  <h3 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
                    {dashboardData?.sentiment?.positive?.toLocaleString() || 0}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {dashboardData?.total_feedback
                      ? `${Math.round(
                          (dashboardData.sentiment.positive /
                            dashboardData.total_feedback) *
                            100
                        )}% of total`
                      : "0% of total"}
                  </p>
                </div>

                {/* Negative Sentiment Card */}
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 rounded-lg bg-red-100 dark:bg-red-900/20">
                      <Frown className="h-6 w-6 text-red-600 dark:text-red-400" />
                    </div>
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                      Negative
                    </span>
                  </div>
                  <h3 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
                    {dashboardData?.sentiment?.negative?.toLocaleString() || 0}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {dashboardData?.total_feedback
                      ? `${Math.round(
                          (dashboardData.sentiment.negative /
                            dashboardData.total_feedback) *
                            100
                        )}% of total`
                      : "0% of total"}
                  </p>
                </div>

                {/* Neutral Sentiment Card */}
                <div className="mt-6 bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 rounded-lg bg-slate-100 dark:bg-slate-900/30">
                      <Meh className="h-6 w-6 text-slate-600 dark:text-slate-400" />
                    </div>
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                      Neutral
                    </span>
                  </div>
                  <h3 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
                    {dashboardData?.sentiment?.neutral?.toLocaleString() || 0}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {dashboardData?.total_feedback
                      ? `${Math.round(
                          (dashboardData.sentiment.neutral /
                            dashboardData.total_feedback) *
                            100
                        )}% of total`
                      : "0% of total"}
                  </p>
                </div>

                {/* AI Quota Card */}
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30">
                      <TrendingUp className="h-6 w-6 text-purple-600 dark:text-purple-400" />
                    </div>
                    <span className="text-sm font-medium text-slate-600 dark:text-slate-400">
                      AI Quota
                    </span>
                  </div>
                  <h3 className="text-3xl font-bold text-slate-900 dark:text-white mb-2">
                    {dashboardData?.ai_calls_remaining || 0}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-400">
                    {dashboardData?.ai_calls_today || 0} used today
                  </p>
                </div>
              </>
            )}
          </div>

          {/* Chart and Themes Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Chart Section */}
            <div className="lg:col-span-2">
              {isLoading ? (
                <SkeletonChart />
              ) : (
                <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                  <div className="flex items-center justify-between mb-6">
                    <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                      Sentiment Distribution
                    </h2>
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-2">
                        <div className="h-3 w-3 rounded-full bg-green-500"></div>
                        <span className="text-sm text-slate-600 dark:text-slate-400">
                          Positive
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="h-3 w-3 rounded-full bg-red-500"></div>
                        <span className="text-sm text-slate-600 dark:text-slate-400">
                          Negative
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        <div className="h-3 w-3 rounded-full bg-slate-400"></div>
                        <span className="text-sm text-slate-600 dark:text-slate-400">
                          Neutral
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Chart Placeholder - will be replaced with Chart.js in Day 19 */}
                  <div className="h-80 flex items-center justify-center border-2 border-dashed border-slate-200 dark:border-slate-700 rounded-lg">
                    <div className="text-center">
                      <div className="mx-auto w-16 h-16 mb-4 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                        <TrendingUp className="h-8 w-8 text-slate-400" />
                      </div>
                      <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">
                        Sentiment Chart
                      </h3>
                      <p className="text-slate-600 dark:text-slate-400 max-w-sm">
                        Interactive chart showing sentiment distribution will
                        appear here. Coming in Day 19.
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 text-sm text-slate-500 dark:text-slate-500 text-center">
                    Updated just now
                  </div>
                </div>
              )}
            </div>

            {/* Top Themes Section */}
            <div>
              <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
                <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-6">
                  Top Themes
                </h2>

                {isLoading ? (
                  // Skeleton Themes
                  <div className="space-y-4">
                    {[...Array(5)].map((_, i) => (
                      <div
                        key={i}
                        className="flex items-center justify-between"
                      >
                        <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-2/3"></div>
                        <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-1/6"></div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {dashboardData?.themes?.length ? (
                      dashboardData.themes.map((theme, index) => (
                        <div
                          key={theme.name}
                          className="flex items-center justify-between p-3 rounded-lg hover:bg-slate-50 dark:bg-slate-900/50 transition-colors"
                        >
                          <div className="flex items-center gap-3">
                            <span className="text-sm font-medium text-slate-900 dark:text-white">
                              {index + 1}.
                            </span>
                            <div>
                              <h4 className="font-medium text-slate-900 dark:text-white">
                                {theme.name}
                              </h4>
                              <p className="text-xs text-slate-500 dark:text-slate-500">
                                Last seen{" "}
                                {new Date(theme.last_seen).toLocaleDateString()}
                              </p>
                            </div>
                          </div>
                          <span className="px-3 py-1 rounded-full bg-primary-100 dark:bg-primary-900/30 text-primary-700 dark:text-primary-300 text-sm font-medium">
                            {theme.frequency}
                          </span>
                        </div>
                      ))
                    ) : (
                      <div className="text-center py-8">
                        <div className="mx-auto w-16 h-16 mb-4 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                          <MessageSquare className="h-8 w-8 text-slate-400" />
                        </div>
                        <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">
                          No themes yet
                        </h3>
                        <p className="text-slate-600 dark:text-slate-400">
                          Upload a CSV to discover themes in your feedback.
                        </p>
                      </div>
                    )}

                    {!isLoading && dashboardData?.themes?.length && (
                      <button
                        onClick={() =>
                          addToast({
                            type: "info",
                            title: "View all themes",
                            message: "Full themes page coming soon",
                            duration: 3000,
                          })
                        }
                        className="w-full mt-6 py-3 text-center text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300 font-medium rounded-lg border border-slate-200 dark:border-slate-700 hover:border-primary-300 dark:hover:border-primary-700 transition-colors"
                      >
                        View all themes
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="mt-8">
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-6">
                Recent Activity
              </h2>

              {isLoading ? (
                <div className="space-y-4">
                  {[...Array(3)].map((_, i) => (
                    <div key={i} className="flex items-center gap-4">
                      <div className="h-10 w-10 rounded-full bg-slate-200 dark:bg-slate-700 animate-pulse"></div>
                      <div className="flex-1">
                        <div className="h-4 bg-slate-200 dark:bg-slate-700 rounded w-3/4 mb-2"></div>
                        <div className="h-3 bg-slate-200 dark:bg-slate-700 rounded w-1/2"></div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-center py-8">
                  <div className="mx-auto w-16 h-16 mb-4 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
                    <MessageSquare className="h-8 w-8 text-slate-400" />
                  </div>
                  <h3 className="text-lg font-medium text-slate-900 dark:text-white mb-2">
                    No recent activity
                  </h3>
                  <p className="text-slate-600 dark:text-slate-400 mb-6">
                    Activity feed will show recent uploads and processing
                    events.
                  </p>
                  <button
                    onClick={() =>
                      addToast({
                        type: "info",
                        title: "Activity feed",
                        message: "Real-time activity feed coming soon",
                        duration: 3000,
                      })
                    }
                    className="px-6 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
                  >
                    Upload CSV
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
