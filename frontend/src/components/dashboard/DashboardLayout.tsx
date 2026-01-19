import React, { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Grid,
  Filter,
  Download,
  RefreshCw,
  Calendar,
  MessageSquare,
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
    <div className="min-h-screen bg-bg-primary p-1">
      {/* Header */}
      <motion.div
        initial={{ opacity: 0, y: -20 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-text-primary">Dashboard</h1>
            <p className="text-text-secondary mt-1">
              Analyzing feedback for{" "}
              <span className="font-medium text-primary">{workspaceName}</span>
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={onRefresh}
              disabled={isRefreshing}
              className="flex items-center gap-2 px-4 py-2 bg-surface border border-border text-text-primary rounded-lg hover:bg-bg-secondary disabled:opacity-50 transition-colors"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? "animate-spin" : ""}`}
              />
              Refresh
            </button>
            <button
              onClick={onExport}
              className="flex items-center gap-2 px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors"
            >
              <Download className="w-4 h-4" />
              Export
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex gap-2">
          {viewTabs.map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveView(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors ${
                  activeView === tab.id
                    ? "bg-primary text-white"
                    : "bg-surface border border-border text-text-secondary hover:text-text-primary hover:bg-bg-secondary"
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
        <div className="flex items-center gap-2 text-sm text-text-secondary">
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
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-6">
                {/* Positive Sentiment Card */}
                <motion.div
                  whileHover={{ y: -2 }}
                  className="bg-surface border border-border rounded-lg p-6"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-success-dark font-medium text-sm">
                        Positive Feedback
                      </p>
                      <p className="text-3xl font-bold text-text-primary mt-2">
                        {stats.positive_pct}%
                      </p>
                    </div>
                    <TrendingUp className="w-12 h-12 text-success opacity-50" />
                  </div>
                </motion.div>

                {/* Total Themes Card */}
                <motion.div
                  whileHover={{ y: -2 }}
                  className="bg-surface border border-border rounded-lg p-6"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-text-secondary font-medium text-sm">Total Themes</p>
                      <p className="text-3xl font-bold text-text-primary mt-2">
                        {stats.total_themes}
                      </p>
                    </div>
                    <Filter className="w-12 h-12 text-text-tertiary opacity-50" />
                  </div>
                </motion.div>

                {/* Feedback Today Card */}
                <motion.div
                  whileHover={{ y: -2 }}
                  className="bg-surface border border-border rounded-lg p-6"
                >
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-primary-dark font-medium text-sm">
                        Feedback Today
                      </p>
                      <p className="text-3xl font-bold text-text-primary mt-2">
                        {stats.feedback_today}
                      </p>
                    </div>
                    <MessageSquare className="w-12 h-12 text-primary opacity-50" />
                  </div>
                </motion.div>
              </div>

              {/* 3. Top Themes Preview */}
              <div className="bg-surface border border-border rounded-lg p-6">
                <div className="mb-6">
                  <h3 className="text-lg font-bold text-text-primary">
                    Top Themes
                  </h3>
                  <p className="text-text-secondary text-sm">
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
              <div className="bg-surface border border-border rounded-lg p-6">
                <div className="mb-6">
                  <h2 className="text-xl font-bold text-text-primary">
                    All Themes
                  </h2>
                  <p className="text-text-secondary mt-1">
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
        className="mt-8 p-6 bg-surface border border-border rounded-lg flex items-start gap-4"
      >
        <AlertCircle className="w-5 h-5 text-text-secondary mt-0.5 flex-shrink-0" />
        <div className="flex-1">
          <p className="font-medium text-text-primary">Data Processing</p>
          <p className="text-text-secondary text-sm mt-1">
            Metrics are updated every 5 minutes. Recent uploads may still be
            processing.
          </p>
        </div>
      </motion.div>
    </div>
  );
};

export default DashboardLayout;
