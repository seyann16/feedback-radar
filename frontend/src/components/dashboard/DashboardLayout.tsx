import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Grid,
  Filter,
  Download,
  RefreshCw,
  Calendar,
  MessageSquare, // Changed icon to represent feedback
  TrendingUp,
  AlertCircle,
} from "lucide-react";
import ThemeCards from "./ThemeCards";
import SentimentChart from "./SentimentChart";

export interface DashboardSummaryStats {
  total_feedback: number;
  positive_pct: number;
  neutral_pct: number;
  negative_pct: number;
  feedback_today: number;
  total_themes: number;
}

interface DashboardLayoutProps {
  workspaceId: number;
  workspaceName?: string;
  stats: DashboardSummaryStats;
  lastUpdated: string;
  isRefreshing: boolean;
  onRefresh: () => void;
  onExport: () => void;
}

const DashboardLayout: React.FC<DashboardLayoutProps> = ({
  workspaceId,
  workspaceName = "Workspace",
  stats,
  lastUpdated,
  isRefreshing,
  onRefresh,
  onExport,
}) => {
  const [activeView, setActiveView] = useState<
    "overview" | "themes" | "trends"
  >("overview");

  const viewTabs = [
    { id: "overview", label: "Overview", icon: Grid },
    { id: "themes", label: "Themes", icon: Filter },
    { id: "trends", label: "Trends", icon: TrendingUp },
  ];

  return (
    <div className="min-h-screen bg-gray-50 p-4 md:p-6">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-3xl font-bold text-gray-900">Dashboard</h1>
            <p className="text-gray-600 mt-1">
              Analyzing feedback for{" "}
              <span className="font-medium text-blue-600">{workspaceName}</span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-200 rounded-xl text-gray-700 hover:bg-gray-50 disabled:opacity-50 transition-colors"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <button
              onClick={onExport}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl hover:bg-blue-700 transition-colors"
            >
              <Download className="w-4 h-4" />
              Export
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex border-b border-gray-200">
          {viewTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveView(tab.id as any)}
                className={`flex items-center gap-2 px-6 py-3 border-b-2 font-medium transition-colors ${
                  activeView === tab.id
                    ? "border-blue-600 text-blue-600"
                    : "border-transparent text-gray-600 hover:text-gray-900"
                }`}
              >
                <Icon className="w-4 h-4" />
                {tab.label}
              </button>
            );
          })}
        </div>
      </motion.div>

      {/* Timestamp */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="mb-6 flex items-center justify-between"
      >
        <div className="flex items-center gap-2 text-sm text-gray-500">
          <Calendar className="w-4 h-4" />
          Last updated: {new Date(lastUpdated).toLocaleString()}
        </div>
      </motion.div>

      {/* Main Content Area */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeView}
          initial={{ opacity: 0, x: 20 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -20 }}
          transition={{ duration: 0.2 }}
          className="space-y-6"
        >
          {activeView === "overview" && (
            <>
              {/* 1. Main Sentiment Chart */}
              <SentimentChart
                workspaceId={workspaceId}
                days={30}
                chartType="area"
                height={400}
                showControls={true}
              />

              {/* 2. KPI Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                {/* Positive Sentiment Card */}
                <motion.div
                  whileHover={{ y: -4 }}
                  className="bg-gradient-to-br from-emerald-50 to-emerald-100 rounded-2xl p-6 border border-emerald-200"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-emerald-700 font-medium">
                        Positive Feedback
                      </p>
                      <p className="text-3xl font-bold text-emerald-800 mt-2">
                        {stats.positive_pct}%
                      </p>
                    </div>
                    <TrendingUp className="w-12 h-12 text-emerald-400" />
                  </div>
                </motion.div>

                {/* Total Themes Card */}
                <motion.div
                  whileHover={{ y: -4 }}
                  className="bg-gradient-to-br from-amber-50 to-amber-100 rounded-2xl p-6 border border-amber-200"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-amber-700 font-medium">Total Themes</p>
                      <p className="text-3xl font-bold text-amber-800 mt-2">
                        {stats.total_themes}
                      </p>
                    </div>
                    <Filter className="w-12 h-12 text-amber-400" />
                  </div>
                </motion.div>

                {/* Feedback Today Card (Replaced Active Users) */}
                <motion.div
                  whileHover={{ y: -4 }}
                  className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-2xl p-6 border border-blue-200"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-blue-700 font-medium">
                        Feedback Today
                      </p>
                      <p className="text-3xl font-bold text-blue-800 mt-2">
                        {stats.feedback_today}
                      </p>
                    </div>
                    <MessageSquare className="w-12 h-12 text-blue-400" />
                  </div>
                </motion.div>
              </div>

              {/* 3. Top Themes Preview */}
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-gray-900">
                    Top Themes
                  </h3>
                  <p className="text-gray-500 text-sm">
                    Key topics driving feedback
                  </p>
                </div>
                <ThemeCards
                  workspaceId={workspaceId}
                  limit={8}
                  showControls={false}
                />
              </div>
            </>
          )}

          {activeView === "themes" && (
            <div className="space-y-6">
              <div className="bg-white rounded-2xl shadow-sm border border-gray-100 p-6">
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-gray-900">
                    All Themes
                  </h2>
                  <p className="text-gray-600 mt-1">
                    Discover patterns across all feedback
                  </p>
                </div>
                <ThemeCards
                  workspaceId={workspaceId}
                  limit={50}
                  showControls={true}
                />
              </div>
            </div>
          )}

          {activeView === "trends" && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <SentimentChart
                  workspaceId={workspaceId}
                  days={7}
                  chartType="line"
                  height={350}
                  showControls={false}
                />
                <SentimentChart
                  workspaceId={workspaceId}
                  days={90}
                  chartType="bar"
                  height={350}
                  showControls={false}
                />
              </div>
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Data Quality Warning */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.5 }}
        className="mt-8 p-4 bg-amber-50 border border-amber-200 rounded-2xl flex items-start gap-3"
      >
        <AlertCircle className="w-5 h-5 text-amber-600 mt-0.5" />
        <div className="flex-1">
          <p className="font-medium text-amber-800">Data Processing</p>
          <p className="text-amber-700 text-sm mt-1">
            Metrics are updated every 5 minutes. Recent uploads may still be
            processing.
          </p>
        </div>
      </motion.div>
    </div>
  );
};

export default DashboardLayout;
