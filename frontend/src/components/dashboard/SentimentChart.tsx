import React, { useState, useMemo } from "react";
import { motion } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
} from "recharts";
import {
  Calendar,
  TrendingUp,
  BarChart as BarChartIcon,
  LineChart as LineChartIcon,
  Download,
  RefreshCw,
} from "lucide-react";
import axiosInstance from "../../lib/axiosInstance";

interface SentimentDataPoint {
  date: string;
  positive: number;
  negative: number;
  neutral: number;
  total: number;
}

interface SentimentChartProps {
  workspaceId: number;
  days?: number;
  chartType?: "line" | "area" | "bar" | "stacked";
  showControls?: boolean;
  height?: number;
}

const SentimentChart: React.FC<SentimentChartProps> = ({
  workspaceId,
  days = 30,
  chartType: initialChartType = "area",
  showControls = true,
  height = 400,
}) => {
  const [chartType, setChartType] = useState<"line" | "area" | "bar">(
    initialChartType,
  );
  const [timeRange, setTimeRange] = useState<"7d" | "30d" | "90d" | "custom">(
    days === 7 ? "7d" : "30d",
  );
  const [selectedMetric, setSelectedMetric] = useState<
    "all" | "positive" | "negative" | "neutral"
  >("all");

  const {
    data: trendData,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["sentiment-trend", workspaceId, timeRange],
    queryFn: async () => {
      const dayMap = { "7d": 7, "30d": 30, "90d": 90 };
      const daysToFetch = dayMap[timeRange as keyof typeof dayMap] || 30;

      const { data } = await axiosInstance.get<{ data: SentimentDataPoint[] }>(
        "dashboard/sentiment-trend",
        {
          params: {
            workspace_id: workspaceId,
            days: daysToFetch,
          },
        },
      );

      return data.data;
    },
    staleTime: 2 * 60 * 1000,
    gcTime: 5 * 60 * 1000,
  });

  const chartData = useMemo(() => {
    if (!trendData) return [];

    return trendData.map((point) => ({
      ...point,
      formattedDate: new Date(point.date).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),
      positivePercent:
        point.total > 0 ? (point.positive / point.total) * 100 : 0,
      negativePercent:
        point.total > 0 ? (point.negative / point.total) * 100 : 0,
      neutralPercent: point.total > 0 ? (point.neutral / point.total) * 100 : 0,
    }));
  }, [trendData]);

  const summaryStats = useMemo(() => {
    if (!trendData || trendData.length === 0) {
      return { avgPositive: 0, avgNegative: 0, peakDay: null, total: 0 };
    }

    const totalPositive = trendData.reduce((sum, day) => sum + day.positive, 0);
    const totalNegative = trendData.reduce((sum, day) => sum + day.negative, 0);
    const totalNeutral = trendData.reduce((sum, day) => sum + day.neutral, 0);
    const totalAll = totalPositive + totalNegative + totalNeutral;

    const peakDay = trendData.reduce((max, day) =>
      day.total > max.total ? day : max,
    );

    return {
      avgPositive: Math.round((totalPositive / trendData.length) * 10) / 10,
      avgNegative: Math.round((totalNegative / trendData.length) * 10) / 10,
      avgNeutral: Math.round((totalNeutral / trendData.length) * 10) / 10,
      peakDay,
      total: totalAll,
      positivePercentage:
        totalAll > 0 ? Math.round((totalPositive / totalAll) * 100) : 0,
      negativePercentage:
        totalAll > 0 ? Math.round((totalNegative / totalAll) * 100) : 0,
      neutralPercentage:
        totalAll > 0 ? Math.round((totalNeutral / totalAll) * 100) : 0,
    };
  }, [trendData]);

  const CustomToolTip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-surface border border-border rounded-lg p-4 shadow-md min-w-[200px]"
        >
          <p className="font-medium text-text-primary mb-2">{data.formattedDate}</p>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-success" />
                <span className="text-sm text-text-secondary">Positive</span>
              </span>
              <span className="font-medium text-text-primary">
                {data.positive}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-text-tertiary" style={{ backgroundColor: '#64748b' }} />
                <span className="text-sm text-text-secondary">Neutral</span>
              </span>
              <span className="font-medium text-text-primary">
                {data.neutral}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-error" />
                <span className="text-sm text-text-secondary">Negative</span>
              </span>
              <span className="font-medium text-text-primary">
                {data.negative}
              </span>
            </div>
            <div className="pt-2 border-t border-border mt-2">
              <div className="flex items-center justify-between font-medium">
                <span className="text-text-secondary">Total</span>
                <span className="text-text-primary">{data.total}</span>
              </div>
            </div>
          </div>
        </motion.div>
      );
    }
    return null;
  };

  const renderLegend = (props: any) => {
    const { payload } = props;
    return (
      <div className="flex justify-center gap-6 mt-4">
        {payload.map((entry: any, index: number) => (
          <motion.div
            key={`item-${index}`}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => {
              setSelectedMetric(
                selectedMetric === entry.dataKey ? "all" : entry.dataKey,
              );
            }}
            className={`flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors ${
              selectedMetric === "all" || selectedMetric === entry.dataKey
                ? "bg-bg-secondary"
                : "opacity-40"
            }`}
          >
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: entry.color }}
            />
            <span className="text-sm font-medium capitalize text-text-secondary">
              {entry.value}
            </span>
          </motion.div>
        ))}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="bg-surface border border-border rounded-lg p-6 md:p-8">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-bg-secondary rounded w-1/3"></div>
          <div className="h-64 bg-bg-secondary rounded"></div>
          <div className="flex gap-4">
            <div className="h-10 bg-bg-secondary rounded w-24"></div>
            <div className="h-10 bg-bg-secondary rounded w-24"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    const errorMessage = error instanceof Error 
      ? error.message 
      : (error as any)?.response?.data?.message || "Failed to load sentiment data";
    
    return (
      <div className="bg-surface border border-border rounded-lg p-6 md:p-8 text-center">
        <p className="text-error font-medium mb-2">
          Failed to load sentiment data
        </p>
        <p className="text-text-secondary text-sm mb-6">
          {errorMessage}
        </p>
        <button
          onClick={() => refetch()}
          className="px-6 py-3 bg-error-light text-error rounded-lg hover:bg-error-light/80 transition-colors flex items-center gap-2 mx-auto"
        >
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      </div>
    );
  }

  // Handle empty data gracefully
  if (!trendData || trendData.length === 0) {
    return (
      <div className="bg-surface border border-border rounded-lg p-6 md:p-8 text-center">
        <p className="text-text-secondary font-medium mb-6">
          No sentiment data available yet
        </p>
        <p className="text-text-tertiary text-sm">
          Upload a CSV file to start analyzing feedback sentiment.
        </p>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-surface border border-border rounded-lg overflow-hidden"
    >
      {/* Header with Controls */}
      <div className="p-6 md:p-8 border-b border-border">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-text-primary">Sentiment Trend</h2>
            <p className="text-text-secondary text-sm mt-1">
              Track feedback sentiment over time
            </p>
          </div>

          {showControls && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex bg-bg-secondary rounded-lg p-1">
                {(["7d", "30d", "90d"] as const).map((range) => (
                  <button
                    key={range}
                    onClick={() => setTimeRange(range)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      timeRange === range
                        ? "bg-surface border border-border text-text-primary"
                        : "text-text-secondary hover:text-text-primary"
                    }`}
                  >
                    {range}
                  </button>
                ))}
              </div>

              {/* Chart Type Selector */}
              <div className="flex bg-bg-secondary rounded-lg p-1">
                <button
                  onClick={() => setChartType("area")}
                  className={`p-2 rounded-lg transition-colors ${
                    chartType === "area" ? "bg-surface border border-border" : ""
                  }`}
                  title="Area Chart"
                >
                  <TrendingUp className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setChartType("line")}
                  className={`p-2 rounded-lg transition-colors ${
                    chartType === "line" ? "bg-surface border border-border" : ""
                  }`}
                  title="Line Chart"
                >
                  <LineChartIcon className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setChartType("bar")}
                  className={`p-2 rounded-lg transition-colors ${
                    chartType === "bar" ? "bg-surface border border-border" : ""
                  }`}
                  title="Bar Chart"
                >
                  <BarChartIcon className="w-4 h-4" />
                </button>

                {/* Export Button */}
                <button
                  className="p-2 text-text-secondary hover:text-text-primary hover:bg-surface rounded-lg transition-colors"
                  title="Export Data"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Summary Stats */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 md:gap-6 mt-6 md:mt-8"
        >
          <div className="bg-success-light border border-border p-4 md:p-6 rounded-lg">
            <div className="text-2xl font-bold text-text-primary">
              {summaryStats.avgPositive}
            </div>
            <div className="text-sm text-text-secondary">Avg Positive/Day</div>
          </div>
          <div className="bg-bg-secondary border border-border p-4 md:p-6 rounded-lg">
            <div className="text-2xl font-bold text-text-primary">
              {summaryStats.avgNeutral}
            </div>
            <div className="text-sm text-text-secondary">Avg Neutral/Day</div>
          </div>
          <div className="bg-error-light border border-border p-4 md:p-6 rounded-lg">
            <div className="text-2xl font-bold text-text-primary">
              {summaryStats.avgNegative}
            </div>
            <div className="text-sm text-text-secondary">Avg Negative/Day</div>
          </div>
          <div className="bg-bg-secondary border border-border p-4 md:p-6 rounded-lg">
            <div className="text-2xl font-bold text-text-primary">
              {summaryStats.total.toLocaleString()}
            </div>
            <div className="text-sm text-text-secondary">Total Feedback</div>
          </div>
          <div className="bg-success-light border border-border p-4 md:p-6 rounded-lg">
            <div className="text-2xl font-bold text-text-primary">
              {summaryStats.positivePercentage}%
            </div>
            <div className="text-sm text-text-secondary">Overall Positive</div>
          </div>
        </motion.div>
      </div>

      {/* Chart Container */}
      <div className="p-6">
        <ResponsiveContainer width="100%" height={height}>
          {chartType === "area" ? (
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis
                dataKey="formattedDate"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
              />
              <Tooltip content={<CustomToolTip />} />
              <Legend content={renderLegend} />
              <Area
                type="monotone"
                dataKey="positive"
                stackId="1"
                stroke="#22c55e"
                fill="#22c55e"
                fillOpacity={0.2}
                strokeWidth={2}
                hide={selectedMetric !== "all" && selectedMetric !== "positive"}
              />
              <Area
                type="monotone"
                dataKey="neutral"
                stackId="1"
                stroke="#64748b"
                fill="#64748b"
                fillOpacity={0.2}
                strokeWidth={2}
                hide={selectedMetric !== "all" && selectedMetric !== "neutral"}
              />
              <Area
                type="monotone"
                dataKey="negative"
                stackId="1"
                stroke="#f43f5e"
                fill="#f43f5e"
                fillOpacity={0.2}
                strokeWidth={2}
                hide={selectedMetric !== "all" && selectedMetric !== "negative"}
              />
            </AreaChart>
          ) : chartType === "line" ? (
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis
                dataKey="formattedDate"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
              />
              <Tooltip content={<CustomToolTip />} />
              <Legend content={renderLegend} />
              <Line
                type="monotone"
                dataKey="positive"
                stroke="#22c55e"
                strokeWidth={3}
                dot={false}
                activeDot={{ r: 6 }}
                hide={selectedMetric !== "all" && selectedMetric !== "positive"}
              />
              <Line
                type="monotone"
                dataKey="neutral"
                stroke="#64748b"
                strokeWidth={3}
                dot={false}
                hide={selectedMetric !== "all" && selectedMetric !== "neutral"}
              />
              <Line
                type="monotone"
                dataKey="negative"
                stroke="#f43f5e"
                strokeWidth={3}
                dot={false}
                hide={selectedMetric !== "all" && selectedMetric !== "negative"}
              />
            </LineChart>
          ) : (
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" />
              <XAxis
                dataKey="formattedDate"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--color-text-tertiary)", fontSize: 12 }}
              />
              <Tooltip content={<CustomToolTip />} />
              <Legend content={renderLegend} />
              <Bar
                dataKey="positive"
                stackId="a"
                fill="#22c55e"
                radius={[0, 0, 0, 0]}
                hide={selectedMetric !== "all" && selectedMetric !== "positive"}
              />
              <Bar
                dataKey="neutral"
                stackId="a"
                fill="#64748b"
                radius={[0, 0, 0, 0]}
                hide={selectedMetric !== "all" && selectedMetric !== "neutral"}
              />
              <Bar
                dataKey="negative"
                stackId="a"
                fill="#f43f5e"
                radius={
                  selectedMetric === "negative" ? [4, 4, 0, 0] : [0, 0, 0, 0]
                }
                hide={selectedMetric !== "all" && selectedMetric !== "negative"}
              />
            </BarChart>
          )}
        </ResponsiveContainer>

        {/* Peak Day Highlight */}
        {summaryStats.peakDay && (
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="mt-6 p-4 bg-primary-light border border-border rounded-lg"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-primary-dark font-medium">
                  Peak Feedback Day
                </p>
                <p className="text-text-primary font-bold mt-1">
                  {new Date(summaryStats.peakDay.date).toLocaleDateString(
                    "en-US",
                    {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                    },
                  )}
                </p>
              </div>
              <div className="text-right">
                <p className="text-2xl font-bold text-primary-dark">
                  {summaryStats.peakDay.total}
                </p>
                <p className="text-sm text-text-secondary">total feedback</p>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};

export default SentimentChart;
