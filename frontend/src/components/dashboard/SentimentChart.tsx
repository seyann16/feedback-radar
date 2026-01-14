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
import axiosInstance from "../lib/axiosInstance";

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

  // Fetch sentiment trend data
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
        {},
        {
          params: {
            workspace_id: workspaceId,
            days: daysToFetch,
          },
        },
      );

      return data.data;
    },
    staleTime: 2 * 60 * 1000, // 2 minutes
    gcTime: 5 * 60 * 1000, // 5 minutes
  });

  // Format data for charts
  const chartData = useMemo(() => {
    if (!trendData) return [];

    // Format dates for display
    return trendData.map((point) => ({
      ...point,
      formattedDate: new Date(point.date).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      }),

      // Calculate percentages for stacked chartData
      positivePercent:
        point.total > 0 ? (point.positive / point.total) * 100 : 0,
      negativePercent:
        point.total > 0 ? (point.negative / point.total) * 100 : 0,
      neutralPercent: point.total > 0 ? (point.neutral / point.total) * 100 : 0,
    }));
  }, [trendData]);

  // Calculate summary statistics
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

  // Custom tooltip component
  const CustomToolTip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      const data = payload[0].payload;
      return (
        <motion.div
          initial={{ opacity: 0, scale: 0.9 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-white p-4 rounded-xl shadow-lg border border-gray-200 min-w-[200px]"
        >
          <p className="font-medium text-gray-900 mb-2">{data.formattedDate}</p>
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-emerald-500" />
                <span className="text-sm">Positive</span>
              </span>
              <span className="font-medium text-emerald-600">
                {data.positive}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-amber-500" />
                <span className="text-sm">Neutral</span>
              </span>
              <span className="font-medium text-emerald-600">
                {data.neutral}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-rose-500" />
                <span className="text-sm">Negative</span>
              </span>
              <span className="font-medium text-emerald-600">
                {data.negative}
              </span>
            </div>
            <div className="pt-2 border-t border-gray-100 mt-2">
              <div className="flex items-center justify-between font-medium">
                <span>Total</span>
                <span className="text-gray-900">{data.total}</span>
              </div>
            </div>
          </div>
        </motion.div>
      );
    }
    return null;
  };

  // Custom legend component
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
                ? "bg-gray-100"
                : "opacity-40"
            }`}
          >
            <div
              className="w-3 h-3 rounded-full"
              style={{ backgroundColor: entry.color }}
            >
              <span className="text-sm font-medium capitalize">
                {entry.value}
              </span>
            </div>
          </motion.div>
        ))}
      </div>
    );
  };

  if (isLoading) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
        <div className="animate-pulse space-y-4">
          <div className="h-8 bg-gray-200 rounded w-1/3"></div>
          <div className="h-64 bg-gray-200 rounded"></div>
          <div className="flex gap-4">
            <div className="h-10 bg-gray-200 rounded w-24"></div>
            <div className="h-10 bg-gray-200 rounded w-24"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-8 text-center">
        <p className="text-red-600 font-medium mb-4">
          Failed to load sentiment data
        </p>
        <button
          onClick={() => refetch()}
          className="px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors flex items-center gap-2 mx-auto"
        >
          <RefreshCw className="w-4 h-4" />
          Retry
        </button>
      </div>
    );
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden"
    >
      {/* Header with Controls */}
      <div className="p-6 border-b border-gray-100">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">Sentiment Trend</h2>
            <p className="text-gray-600 text-sm mt-1">
              Track feedback sentiment over time
            </p>
          </div>

          {showControls && (
            <div className="flex flex-wrap items-center">
              <div className="flex bg-gray-100 rounded-xl p-1">
                {(["7d", "30d", "90d"] as const).map((range) => (
                  <button
                    key={range}
                    onClick={() => setTimeRange(range)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                      timeRange === range
                        ? "bg-white shadow-sm text-gray-800"
                        : "text-gray-600 hover:text-gray-900"
                    }`}
                  >
                    {range}
                  </button>
                ))}
              </div>

              {/* Chart Type Selector */}
              <div className="flex bg-gray-100 rounded-xl p-1">
                <button
                  onClick={() => setChartType("area")}
                  className={`p-2 rounded-lg transition-colors ${
                    chartType === "area" ? "bg-white shadow-sm" : ""
                  }`}
                  title="Area Chart"
                >
                  <TrendingUp className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setChartType("line")}
                  className={`p-2 rounded-lg transition-colors ${
                    chartType === "line" ? "bg-white shadow-sm" : ""
                  }`}
                  title="Line Chart"
                >
                  <LineChartIcon className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setChartType("bar")}
                  className={`p-2 rounded-lg transition-colors ${
                    chartType === "bar" ? "bg-white shadow-sm" : ""
                  }`}
                  title="Bar Chart"
                >
                  <BarChartIcon className="w-4 h-4" />
                </button>

                {/* Export Button */}
                <button
                  className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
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
          className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 mt-6"
        >
          <div className="bg-emerald-50 p-4 rounded-xl">
            <div className="text-2xl font-bold text-emerald-700">
              {summaryStats.avgPositive}
            </div>
            <div className="text-sm text-emerald-600">Avg Positive/Day</div>
          </div>
          <div className="bg-amber-50 p-4 rounded-xl">
            <div className="text-2xl font-bold text-amber-700">
              {summaryStats.avgNeutral}
            </div>
            <div className="text-sm text-amber-600">Avg Positive/Day</div>
          </div>
          <div className="bg-rose-50 p-4 rounded-xl">
            <div className="text-2xl font-bold text-rose-700">
              {summaryStats.avgNegative}
            </div>
            <div className="text-sm text-rose-600">Avg Negative/Day</div>
          </div>
          <div className="bg-blue-50 p-4 rounded-xl">
            <div className="text-2xl font-bold text-blue-700">
              {summaryStats.total.toLocaleString()}
            </div>
            <div className="text-sm text-blue-600">Total Feedback</div>
          </div>
          <div className="bg-purple-50 p-4 rounded-xl">
            <div className="text-2xl font-bold text-purple-700">
              {summaryStats.positivePercentage}%
            </div>
            <div className="text-sm text-purple-600">Overall Positive</div>
          </div>
        </motion.div>
      </div>

      {/* Chart Container */}
      <div className="p-6">
        <ResponsiveContainer width="100%" height={height}>
          {chartType === "area" ? (
            <AreaChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="formattedDate"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#6b7280", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#6b7280", fontSize: 12 }}
              />
              <Tooltip content={<CustomToolTip />} />
              <Legend content={renderLegend} />
              <Area
                type="monotone"
                dataKey="positive"
                stackId="1"
                stroke="#10b981"
                fill="#10b981"
                fillOpacity={0.2}
                strokeWidth={2}
                hide={selectedMetric !== "all" && selectedMetric !== "positive"}
              />
              <Area
                type="monotone"
                dataKey="neutral"
                stackId="1"
                stroke="#f59e0b"
                fill="#f59e0b"
                fillOpacity={0.2}
                strokeWidth={2}
                hide={selectedMetric !== "all" && selectedMetric !== "neutral"}
              />
              <Area
                type="monotone"
                dataKey="negative"
                stackId="1"
                stroke="#ef4444"
                fill="#ef4444"
                fillOpacity={0.2}
                strokeWidth={2}
                hide={selectedMetric !== "all" && selectedMetric !== "negative"}
              />
            </AreaChart>
          ) : chartType === "line" ? (
            <LineChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="formattedDate"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#6b7280", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#6b7280", fontSize: 12 }}
              />
              <Tooltip content={<CustomToolTip />} />
              <Legend content={renderLegend} />
              <Line
                type="monotone"
                dataKey="positive"
                stroke="#10b981"
                strokeWidth={3}
                dot={false}
                activeDot={{ r: 6 }}
                hide={selectedMetric !== "all" && selectedMetric !== "positive"}
              />
              <Line
                type="monotone"
                dataKey="neutral"
                stroke="#f59e0b"
                strokeWidth={3}
                dot={false}
                hide={selectedMetric !== "all" && selectedMetric !== "neutral"}
              />
              <Line
                type="monotone"
                dataKey="negative"
                stroke="#ef4444"
                strokeWidth={3}
                dot={false}
                hide={selectedMetric !== "all" && selectedMetric !== "negative"}
              />
            </LineChart>
          ) : (
            <BarChart data={chartData}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis
                dataKey="formattedDate"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#6b7280", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#6b7280", fontSize: 12 }}
              />
              <Tooltip content={<CustomTooltip />} />
              <Legend content={renderLegend} />
              <Bar
                dataKey="positive"
                stackId="a"
                fill="#10b981"
                radius={[0, 0, 0, 0]}
                hide={selectedMetric !== "all" && selectedMetric !== "positive"}
              />
              <Bar
                dataKey="neutral"
                stackId="a"
                fill="#f59e0b"
                radius={[0, 0, 0, 0]}
                hide={selectedMetric !== "all" && selectedMetric !== "neutral"}
              />
              <Bar
                dataKey="negative"
                stackId="a"
                fill="#ef4444"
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
            className="mt-6 p-4 bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-100"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-blue-700 font-medium">
                  Peak Feedback Day
                </p>
                <p className="text-gray-900 font-bold mt-1">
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
                <p className="text-2xl font-bold text-blue-700">
                  {summaryStats.peakDay.total}
                </p>
                <p className="text-sm text-blue-600">total feedback</p>
              </div>
            </div>
          </motion.div>
        )}
      </div>
    </motion.div>
  );
};
