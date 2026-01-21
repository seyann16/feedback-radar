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
import { format } from "date-fns";
import { downloadFile } from "../lib/download";
import SectionErrorBoundary from "../components/SectionErrorBoundary";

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
    if (!currentWorkspace) return;
    downloadFile(
      `/workspaces/${currentWorkspace.id}/export/analytics.csv?days=${days}&interval=${interval}`,
      `analytics-${currentWorkspace.id}-${days}d-${interval}.csv`,
    )
      .then(() => {
        addToast({
          type: "success",
          title: "Export started",
          message: "Analytics CSV download should begin shortly.",
          duration: 3000,
        });
      })
      .catch((err: any) => {
        addToast({
          type: "error",
          title: "Export failed",
          message: err.response?.data?.message || "Could not export analytics.",
          duration: 5000,
        });
      });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg-primary flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-primary mx-auto mb-4" />
          <p className="text-text-secondary">Loading analytics...</p>
        </div>
      </div>
    );
  }

  if (error || !currentWorkspace) {
    return (
      <div className="min-h-screen bg-bg-primary p-8 flex justify-center">
        <div className="text-center max-w-md bg-surface border border-border rounded-lg p-8">
          <h2 className="text-xl font-bold text-text-primary">
            Unable to load Analytics
          </h2>
          <p className="text-text-secondary mt-2">
            {error ? (error as Error).message : "Select a workspace"}
          </p>
          <button
            onClick={() => refetch()}
            className="mt-4 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  const analyticsData = data?.data;

  return (
    <SectionErrorBoundary sectionName="Analytics">
      <div className="min-h-screen bg-bg-primary pb-20 md:pb-0">
      <div className="max-w-7xl mx-auto p-4 md:p-6 lg:p-8">
        {/* Header */}
        <div className="mb-6 md:mb-8">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-text-primary">
                Analytics
              </h1>
              <p className="text-text-secondary mt-2">
                Detailed insights and trends for {currentWorkspace.name}
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={handleExport}
                className="px-4 py-2 border border-border text-text-primary rounded-lg hover:bg-bg-secondary transition-colors flex items-center gap-2"
              >
                <Download className="h-4 w-4" />
                Export
              </button>
              <button
                onClick={() => refetch()}
                disabled={isLoading}
                className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors flex items-center gap-2 disabled:opacity-50"
              >
                <RefreshCw className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`} />
                Refresh
              </button>
            </div>
          </div>

          {/* Filters */}
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <Calendar className="h-4 w-4 text-text-tertiary" />
              <select
                value={days}
                onChange={(e) => setDays(Number(e.target.value))}
                className="px-3 py-2 border border-border rounded-lg bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value={7}>Last 7 days</option>
                <option value={30}>Last 30 days</option>
                <option value={90}>Last 90 days</option>
                <option value={180}>Last 6 months</option>
                <option value={365}>Last year</option>
              </select>
            </div>
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-text-tertiary" />
              <select
                value={interval}
                onChange={(e) => setInterval(e.target.value as "day" | "week" | "month")}
                className="px-3 py-2 border border-border rounded-lg bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary"
              >
                <option value="day">Daily</option>
                <option value="week">Weekly</option>
                <option value="month">Monthly</option>
              </select>
            </div>
          </div>
        </div>

        {/* Performance Metrics Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6 md:mb-8">
          <div className="bg-surface border border-border rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-text-secondary">Total Feedback</p>
                <p className="text-2xl font-bold text-text-primary mt-1">
                  {analyticsData?.sentiment_distribution.total.toLocaleString() || 0}
                </p>
              </div>
              <Activity className="h-8 w-8 text-primary" />
            </div>
          </div>

          <div className="bg-surface border border-border rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-text-secondary">Avg Confidence</p>
                <p className="text-2xl font-bold text-text-primary mt-1">
                  {analyticsData?.performance_metrics.avg_confidence.toFixed(2) || "0.00"}
                </p>
              </div>
              <TrendingUp className="h-8 w-8 text-success" />
            </div>
          </div>

          <div className="bg-surface border border-border rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-text-secondary">Processing Rate</p>
                <p className="text-2xl font-bold text-text-primary mt-1">
                  {analyticsData?.performance_metrics.processing_rate.toFixed(1) || "0.0"}%
                </p>
              </div>
              <Upload className="h-8 w-8 text-primary" />
            </div>
          </div>

          <div className="bg-surface border border-border rounded-lg p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-text-secondary">Top Themes</p>
                <p className="text-2xl font-bold text-text-primary mt-1">
                  {analyticsData?.themes_with_trends.length || 0}
                </p>
              </div>
              <Filter className="h-8 w-8 text-text-tertiary" />
            </div>
          </div>
        </div>

        {/* Charts Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
          {/* Volume Trends Chart */}
          <div className="bg-surface border border-border rounded-lg p-6">
            <h3 className="text-lg font-semibold text-text-primary mb-4">
              Volume Trends
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <AreaChart data={analyticsData?.volume_trends || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.3} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "var(--color-text-tertiary)" }}
                  tickFormatter={(value) => format(new Date(value), "MMM d")}
                />
                <YAxis tick={{ fill: "var(--color-text-tertiary)" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "8px",
                    color: "var(--color-text-primary)",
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
          <div className="bg-surface border border-border rounded-lg p-6">
            <h3 className="text-lg font-semibold text-text-primary mb-4">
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
                  label={({ name, payload }) => `${name}: ${payload.percentage}%`}
                  outerRadius={80}
                  fill="#8884d8"
                  dataKey="value"
                >
                  <Cell fill={COLORS.positive} />
                  <Cell fill={COLORS.negative} />
                  <Cell fill={COLORS.neutral} />
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "8px",
                    color: "var(--color-text-primary)",
                  }}
                  formatter={(value: number | undefined, name: string | undefined, props: any) => [
                    `${value || 0} (${props.payload.percentage}%)`,
                    name || '',
                  ]}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          {/* Hourly Distribution */}
          <div className="bg-surface border border-border rounded-lg p-6">
            <h3 className="text-lg font-semibold text-text-primary mb-4">
              Hourly Distribution
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart data={analyticsData?.hourly_distribution || []}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.3} />
                <XAxis
                  dataKey="label"
                  tick={{ fill: "var(--color-text-tertiary)" }}
                />
                <YAxis tick={{ fill: "var(--color-text-tertiary)" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "8px",
                    color: "var(--color-text-primary)",
                  }}
                />
                <Bar dataKey="count" fill={COLORS.primary} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Source Distribution */}
          <div className="bg-surface border border-border rounded-lg p-6">
            <h3 className="text-lg font-semibold text-text-primary mb-4">
              Source Distribution
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <BarChart
                data={analyticsData?.source_distribution || []}
                layout="vertical"
              >
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.3} />
                <XAxis type="number" tick={{ fill: "var(--color-text-tertiary)" }} />
                <YAxis
                  dataKey="source"
                  type="category"
                  tick={{ fill: "var(--color-text-tertiary)" }}
                  width={100}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "8px",
                    color: "var(--color-text-primary)",
                  }}
                />
                <Bar dataKey="count" fill={COLORS.secondary} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Themes with Trends */}
        <div className="bg-surface border border-border rounded-lg p-6 mb-6">
          <h3 className="text-lg font-semibold text-text-primary mb-4">
            Top Themes with Trends
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-3 px-4 text-sm font-medium text-text-secondary">
                    Theme
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">
                    Total Count
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">
                    Recent Count
                  </th>
                  <th className="text-right py-3 px-4 text-sm font-medium text-text-secondary">
                    Trend
                  </th>
                </tr>
              </thead>
              <tbody>
                {analyticsData?.themes_with_trends.map((theme) => (
                  <tr
                    key={theme.id}
                    className="border-b border-border hover:bg-bg-secondary transition-colors"
                  >
                    <td className="py-3 px-4 text-text-primary font-medium">
                      {theme.name}
                    </td>
                    <td className="py-3 px-4 text-right text-text-secondary">
                      {theme.total_count.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right text-text-secondary">
                      {theme.recent_count.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <span
                        className={`inline-flex items-center gap-1 ${
                          theme.trend_direction === "up"
                            ? "text-success"
                            : theme.trend_direction === "down"
                            ? "text-error"
                            : "text-text-secondary"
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
          <div className="bg-surface border border-border rounded-lg p-6">
            <h3 className="text-lg font-semibold text-text-primary mb-4">
              Upload Activity
            </h3>
            <ResponsiveContainer width="100%" height={300}>
              <LineChart data={analyticsData.upload_activity}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" opacity={0.3} />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "var(--color-text-tertiary)" }}
                  tickFormatter={(value) => format(new Date(value), "MMM d")}
                />
                <YAxis tick={{ fill: "var(--color-text-tertiary)" }} />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "var(--color-surface)",
                    border: "1px solid var(--color-border)",
                    borderRadius: "8px",
                    color: "var(--color-text-primary)",
                  }}
                />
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
    </SectionErrorBoundary>
  );
};

export default Analytics;
