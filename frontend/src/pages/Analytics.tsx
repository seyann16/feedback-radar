import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  LineChart,
  Line,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  AreaChart,
  Area,
} from "recharts";
import {
  TrendingUp,
  Calendar,
  Clock,
  Upload,
  Activity,
  Filter,
  Download,
  RefreshCw,
  Loader2,
} from "lucide-react";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";
import { useUIStore } from "../stores/useUIStore";
import axiosInstance from "../lib/axiosInstance";
import { format, subDays } from "date-fns";

interface AnalyticsData {
  volume_trends: Array<{
    date: string;
    total: number;
    positive: number;
    negative: number;
    neutral: number;
  }>;
  source_distribution: Array<{
    source: string;
    count: number;
    percentage: number;
  }>;
  sentiment_distribution: {
    positive: { count: number; percentage: number; avg_confidence: number };
    negative: { count: number; percentage: number; avg_confidence: number };
    neutral: { count: number; percentage: number; avg_confidence: number };
    total: number;
  };
  themes_with_trends: Array<{
    id: number;
    name: string;
    total_count: number;
    recent_count: number;
    trend: number;
    trend_direction: "up" | "down" | "stable";
  }>;
  hourly_distribution: Array<{
    hour: number;
    label: string;
    count: number;
  }>;
  upload_activity: Array<{
    date: string;
    upload_count: number;
    total_rows: number;
    processed_rows: number;
    failed_rows: number;
    success_rate: number;
  }>;
  performance_metrics: {
    avg_confidence: number;
    min_confidence: number;
    max_confidence: number;
    total_items: number;
    processed_count: number;
    failed_count: number;
    processing_rate: number;
    failure_rate: number;
  };
}

const COLORS = {
  positive: "#10b981",
  negative: "#ef4444",
  neutral: "#6b7280",
  primary: "#3b82f6",
  secondary: "#8b5cf6",
};

const Analytics: React.FC = () => {
  const { currentWorkspace } = useWorkspaceStore();
  const { addToast } = useUIStore();
  const [days, setDays] = useState(30);
  const [interval, setInterval] = useState<"day" | "week" | "month">("day");

  const { data, isLoading, error, refetch } = useQuery<{ data: AnalyticsData; meta: any }>({
    queryKey: ["analytics", currentWorkspace?.id, days, interval],
    queryFn: async () => {
      if (!currentWorkspace) throw new Error("No workspace selected");
      const response = await axiosInstance.get("/analytics", {
        params: {
          workspace_id: currentWorkspace.id,
          days,
          interval,
        },
      });
      return response.data;
    },
    enabled: !!currentWorkspace?.id,
    staleTime: 5 * 60 * 1000,
  });

  const handleExport = () => {
    addToast({
      type: "info",
      title: "Export Analytics",
      message: "Export feature coming soon",
      duration: 3000,
    });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary-600 mx-auto mb-4" />
          <p className="text-slate-600 dark:text-slate-400">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (error || !currentWorkspace) {
    return (
      <div className="min-h-screen bg-slate-50 dark:bg-slate-900 p-8 flex justify-center">
        <div className="text-center max-w-md">
          <h2 className="text-xl font-bold text-slate-900 dark:text-white">
            Unable to load Analytics
          </h2>
          <p className="text-slate-600 dark:text-slate-400 mt-2">
            {error ? (error as Error).message : "Select a workspace"}
          </p>
          <button
            onClick={() => refetch()}
            className="mt-4 px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const analyticsData = data?.data;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 pb-20 md:pb-0">
      <div className="max-w-7xl mx-auto p-4 md:p-8">
        {/* Header */}
        <div className="mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
                Analytics
              </h1>
              <p className="text-slate-600 dark:text-slate-400 mt-2">
                Detailed insights and trends for {currentWorkspace.name}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={handleExport}
                className="px-4 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-2"
              >
                <Download className="h-4 w-4" />
                Export
              </button>
              <button
                onClick={() => refetch()}
                disabled={isLoading}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-slate-500" />
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value={7}>Last 7 days</option>
                <option value={30}>Last 30 days</option>
                <option value={90}>Last 90 days</option>
                <option value={180}>Last 6 months</option>
                <option value={365}>Last year</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-slate-500" />
              <select
                value={interval}
                onChange={(e) => setInterval(e.target.value as "day" | "week" | "month")}
                className="px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-lg bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="day">Daily</option>
                <option value="week">Weekly</option>
                <option value="month">Monthly</option>
              </select>
            </div>
          </div>
        </div>

        {/* Performance Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-8">
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400">Total Feedback</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                  {analyticsData?.sentiment_distribution.total.toLocaleString() || 0}
                </p>
              </div>
              <Activity className="h-8 w-8 text-primary-600" />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400">Avg Confidence</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                  {analyticsData?.performance_metrics.avg_confidence.toFixed(2) || "0.00"}
                </p>
              </div>
              <TrendingUp className="h-8 w-8 text-green-600" />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400">Processing Rate</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                  {analyticsData?.performance_metrics.processing_rate.toFixed(1) || "0.0"}%
                </p>
              </div>
              <Upload className="h-8 w-8 text-blue-600" />
            </div>
          </div>

          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-slate-600 dark:text-slate-400">Top Themes</p>
                <p className="text-2xl font-bold text-slate-900 dark:text-white mt-1">
                  {analyticsData?.themes_with_trends.length || 0}
                </p>
              </div>
              <Filter className="h-8 w-8 text-purple-600" />
            </div>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Volume Trends Chart */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
              Volume Trends
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={analyticsData?.volume_trends || []}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#64748b" }}
                  tickFormatter={(value) => format(new Date(value), "MMM d")}
                />
                <YAxis tick={{ fill: "#64748b" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "rgba(255, 255, 255, 0.95)",
                    border: "1px solid #e2e8f0",
                    borderRadius: "8px",
                  }}
                />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="positive"
                  stackId="1"
                  stroke={COLORS.positive}
                  fill={COLORS.positive}
                  fillOpacity={0.6}
                />
                <Area
                  type="monotone"
                  dataKey="negative"
                  stackId="1"
                  stroke={COLORS.negative}
                  fill={COLORS.negative}
                  fillOpacity={0.6}
                />
                <Area
                  type="monotone"
                  dataKey="neutral"
                  stackId="1"
                  stroke={COLORS.neutral}
                  fill={COLORS.neutral}
                  fillOpacity={0.6}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          {/* Sentiment Distribution Pie Chart */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
              Sentiment Distribution
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <PieChart>
                <Pie
                  data={[
                    {
                      name: "Positive",
                      value: analyticsData?.sentiment_distribution.positive.count || 0,
                      percentage: analyticsData?.sentiment_distribution.positive.percentage || 0,
                    },
                    {
                      name: "Negative",
                      value: analyticsData?.sentiment_distribution.negative.count || 0,
                      percentage: analyticsData?.sentiment_distribution.negative.percentage || 0,
                    },
                    {
                      name: "Neutral",
                      value: analyticsData?.sentiment_distribution.neutral.count || 0,
                      percentage: analyticsData?.sentiment_distribution.neutral.percentage || 0,
                    },
                  ]}
                  cx="50%"
                  cy="50%"
                  labelLine={false}
                  label={({ name, percentage }) => `${name}: ${percentage}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  <Cell fill={COLORS.positive} />
                  <Cell fill={COLORS.negative} />
                  <Cell fill={COLORS.neutral} />
                </Pie>
                <Tooltip
                  formatter={(value: number, name: string, props: any) => [
                    `${value} (${props.payload.percentage}%)`,
                    name,
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Hourly Distribution */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
              Hourly Distribution
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={analyticsData?.hourly_distribution || []}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "#64748b" }}
                />
                <YAxis tick={{ fill: "#64748b" }} />
                <Tooltip />
                <Bar dataKey="count" fill={COLORS.primary} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Source Distribution */}
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
              Source Distribution
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={analyticsData?.source_distribution || []}
                layout="vertical"
              >
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis type="number" tick={{ fill: "#64748b" }} />
                <YAxis
                  dataKey="source"
                  type="category"
                  tick={{ fill: "#64748b" }}
                  width={100}
                />
                <Tooltip />
                <Bar dataKey="count" fill={COLORS.secondary} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Themes with Trends */}
        <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6 mb-6">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Top Themes with Trends
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  <th className="text-left py-3 px-4 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Theme
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Total Count
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Recent Count
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-slate-700 dark:text-slate-300">
                    Trend
                  </th>
                </tr>
              </thead>
              <tbody>
                {analyticsData?.themes_with_trends.map((theme) => (
                  <tr
                    key={theme.id}
                    className="border-b border-slate-100 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-700/50"
                  >
                    <td className="py-3 px-4 text-slate-900 dark:text-white font-medium">
                      {theme.name}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-600 dark:text-slate-400">
                      {theme.total_count.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right text-slate-600 dark:text-slate-400">
                      {theme.recent_count.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span
                        className={`inline-flex items-center gap-1 ${
                          theme.trend_direction === "up"
                            ? "text-green-600"
                            : theme.trend_direction === "down"
                            ? "text-red-600"
                            : "text-slate-600"
                        }`}
                      >
                        {theme.trend_direction === "up" && <TrendingUp className="h-4 w-4" />}
                        {theme.trend_direction === "down" && (
                          <TrendingUp className="h-4 w-4 rotate-180" />
                        )}
                        {Math.abs(theme.trend).toFixed(1)}%
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Upload Activity */}
        {analyticsData?.upload_activity && analyticsData.upload_activity.length > 0 && (
          <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
              Upload Activity
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={analyticsData.upload_activity}>
                <CartesianGrid strokeDasharray="3 3" className="opacity-30" />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#64748b" }}
                  tickFormatter={(value) => format(new Date(value), "MMM d")}
                />
                <YAxis tick={{ fill: "#64748b" }} />
                <Tooltip />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="upload_count"
                  stroke={COLORS.primary}
                  name="Uploads"
                />
                <Line
                  type="monotone"
                  dataKey="processed_rows"
                  stroke={COLORS.positive}
                  name="Processed Rows"
                />
                <Line
                  type="monotone"
                  dataKey="failed_rows"
                  stroke={COLORS.negative}
                  name="Failed Rows"
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>
    </div>
  );
};

export default Analytics;
