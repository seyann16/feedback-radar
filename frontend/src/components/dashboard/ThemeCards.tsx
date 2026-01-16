import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence, Variants } from "framer-motion";
import { useQuery } from "@tanstack/react-query";
import {
  TrendingUp,
  TrendingDown,
  Minus,
  MoreVertical,
  Filter,
} from "lucide-react";
import axiosInstance from "../../lib/axiosInstance";

interface Theme {
  id: number;
  name: string;
  keywords: string[];
  item_count: number;
  sentiment_percentages: {
    positive: number;
    negative: number;
    neutral: number;
  };
  last_updated: string;
}

interface ThemeCardsProps {
  workspaceId: number;
  limit?: number;
  onThemeClick?: (theme: Theme) => void;
  showControls?: boolean;
}

const ThemeCards: React.FC<ThemeCardsProps> = ({
  workspaceId,
  limit = 12,
  onThemeClick,
  showControls = true,
}) => {
  const [filter, setFilter] = useState<
    "all" | "positive" | "negative" | "neutral"
  >("all");
  const [sortBy, setSortBy] = useState<
    "items" | "positive" | "negative" | "name"
  >("items");

  // Fetch themes from Dashboard API
  const {
    data: themes,
    isLoading,
    error,
    refetch,
  } = useQuery({
    queryKey: ["dashboard-themes", workspaceId],
    queryFn: async () => {
      const { data } = await axiosInstance.get<{ data: Theme[] }>(
        "/dashboard/themes",
        {
          params: {
            workspace_id: workspaceId,
            limit: limit,
          },
        },
      );

      return data.data;
    },
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });

  // Filter and sort themes
  const filteredThemes = useMemo(() => {
    if (!themes) return [];

    let filtered = [...themes];

    // Apply sentiment filter
    if (filter !== "all") {
      filtered = filtered.filter((theme) => {
        const percentages = theme.sentiment_percentages;
        const dominant = Object.entries(percentages).reduce((a, b) =>
          a[1] > b[1] ? a : b,
        )[0];
        return dominant === filter;
      });
    }

    // Apply sorting
    filtered.sort((a, b) => {
      switch (sortBy) {
        case "items":
          return b.item_count - a.item_count;
        case "positive":
          return (
            b.sentiment_percentages.positive - a.sentiment_percentages.positive
          );
        case "negative":
          return (
            b.sentiment_percentages.negative - a.sentiment_percentages.negative
          );
        case "name":
          return a.name.localeCompare(b.name);
        default:
          return 0;
      }
    });

    return filtered;
  }, [themes, filter, sortBy]);

  // Animation variants
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05,
        delayChildren: 0.1,
      },
    },
  };

  const cardVariants: Variants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      boxShadow: "0 0 0 rgba(0,0,0,0)",
      transition: {
        type: "spring",
        stiffness: 100,
        damping: 15,
      },
    },
    hover: {
      y: -8,
      boxShadow: "0 20px 40px rgba(0,0,0,0.1)",
      transition: {
        type: "spring",
        stiffness: 400,
        damping: 25,
      },
    },
    tap: {
      scale: 0.98,
    },
  };

  const sentimentColors = {
    positive: {
      bg: "bg-mint-50",
      text: "text-mint-700",
      bar: "bg-mint-500",
      light: "bg-mint-100",
      shadow: "shadow-clay-positive",
    },
    negative: {
      bg: "bg-coral-50",
      text: "text-coral-700",
      bar: "bg-coral-500",
      light: "bg-coral-100",
      shadow: "shadow-clay-negative",
    },
    neutral: {
      bg: "bg-slate-cool-50",
      text: "text-slate-cool-700",
      bar: "bg-slate-cool-500",
      light: "bg-slate-cool-100",
      shadow: "shadow-clay-neutral",
    },
  };

  const getDominantSentiment = (
    percentages: Theme["sentiment_percentages"],
  ) => {
    const entries = Object.entries(percentages) as [
      keyof typeof percentages,
      number,
    ][];
    return entries.reduce((max, current) =>
      current[1] > max[1] ? current : max,
    )[0];
  };

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
        {Array.from({ length: limit }).map((_, i) => (
          <div
            key={i}
            className="bg-white rounded-3xl shadow-clay p-8 animate-pulse"
          >
            <div className="h-6 bg-gray-200 rounded w-3/4 mb-4"></div>
            <div className="flex flex-wrap gap-2 mb-4">
              <div className="h-4 bg-gray-200 rounded w-16"></div>
              <div className="h-4 bg-gray-200 rounded w-20"></div>
              <div className="h-4 bg-gray-200 rounded w-12"></div>
            </div>
            <div className="space-y-2">
              <div className="h-2 bg-gray-200 rounded"></div>
              <div className="h-2 bg-gray-200 rounded w-5/6"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-2xl p-8 text-center">
        <p className="text-red-600 font-medium">Failed to load themes</p>
        <button
          onClick={() => refetch()}
          className="mt-4 px-4 py-2 bg-red-100 text-red-700 rounded-lg hover:bg-red-200 transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls */}
      {showControls && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex flex-wrap items-center justify-between gap-4"
        >
          <div className="flex items-center gap-2">
            <Filter className="w-4 h-4 text-gray-500" />
            <div className="flex bg-gray-100 rounded-xl p-1">
              {(["all", "positive", "negative", "neutral"] as const).map(
                (sentiment) => (
                  <button
                    key={sentiment}
                    onClick={() => setFilter(sentiment)}
                    className={`px-6 py-3 rounded-3xl text-sm font-medium capitalize transition-all ${
                      filter === sentiment
                        ? sentiment === "all"
                          ? "bg-white shadow-clay text-gray-800"
                          : `${sentimentColors[sentiment].bg} ${sentimentColors[sentiment].text} ${sentimentColors[sentiment].shadow}`
                        : "text-gray-600 hover:text-gray-900 bg-white shadow-clay hover:shadow-clay-positive"
                    } active:scale-95 active:shadow-clay-pressed`}
                  >
                    {sentiment}
                  </button>
                ),
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm text-gray-600">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="bg-white border border-gray-200 rounded-xl px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              <option value="items">Most Items</option>
              <option value="positive">Most Positive</option>
              <option value="negative">Most Negative</option>
              <option value="name">Alphabetical</option>
            </select>
          </div>
        </motion.div>
      )}

      {/* Theme Cards Grid */}
      <AnimatePresence mode="wait">
        {filteredThemes.length === 0 ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="bg-slate-cool-50 rounded-3xl shadow-clay-neutral p-12 text-center"
          >
            <p className="text-gray-500">
              No themes found matching your filter.
            </p>
          </motion.div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6"
          >
            {filteredThemes.map((theme) => {
              const dominant = getDominantSentiment(
                theme.sentiment_percentages,
              );
              const colors = sentimentColors[dominant];

              return (
                <motion.div
                  key={theme.id}
                  variants={cardVariants}
                  initial="hidden"
                  animate="visible"
                  whileHover="hover"
                  whileTap="whileTap"
                  onClick={() => onThemeClick?.(theme)}
                  className={`${colors.bg} rounded-2xl shadow-sm border border-gray-100 p-6 cursor-pointer transition-all`}
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between mb-4">
                    <h3 className="font-bold text-lg text-gray-900 leading-tight">
                      {theme.name}
                    </h3>
                    <button className="text-gray-400 hover:text-gray-600 p-1 rounded-lg hover:bg-gray-100">
                      <MoreVertical className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Keywords */}
                  <div className="flex flex-wrap gap-2 mb-6">
                    {theme.keywords.slice(0, 3).map((keyword, index) => (
                      <span
                        key={index}
                        className={`${colors.light} ${colors.text} px-3 py-1 rounded-full text-xs font-medium`}
                      >
                        {keyword}
                      </span>
                    ))}
                    {theme.keywords.length > 3 && (
                      <span className="px-3 py-1 bg-gray-100 text-gray-600 rounded-full text-xs font-medium">
                        +{theme.keywords.length - 3}
                      </span>
                    )}
                  </div>

                  {/* Sentiment Bar */}
                  <div className="space-y-2 mb-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-mint-600 font-medium">
                        {theme.sentiment_percentages.positive}%
                      </span>
                      <span className="text-slate-cool-600 font-medium">
                        {theme.sentiment_percentages.neutral}%
                      </span>
                      <span className="text-coral-600 font-medium">
                        {theme.sentiment_percentages.negative}%
                      </span>
                    </div>
                    <div className="h-2 bg-gray-200 rounded-full overflow-hidden">
                      <div className="flex h-full">
                        <div
                          className="bg-emerald-500 transition-all duration-500"
                          style={{
                            width: `${theme.sentiment_percentages.positive}%`,
                          }}
                        />
                        <div
                          className="bg-amber-500 transition-all duration-500"
                          style={{
                            width: `${theme.sentiment_percentages.neutral}%`,
                          }}
                        />
                        <div
                          className="bg-rose-500 transition-all duration-500"
                          style={{
                            width: `${theme.sentiment_percentages.negative}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between pt-4 border-t border-gray-100">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${colors.bar}`} />
                      <span className="text-sm font-medium text-gray-700 capitalize">
                        {dominant}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 text-gray-600">
                        <div className="w-4 h-4 rounded-md bg-gray-100 flex item-center justify-center">
                          <span className="text-xs font-bold">
                            {theme.item_count}
                          </span>
                        </div>
                        <span className="text-sm">items</span>
                      </div>
                      <div className="text-xs text-gray-400">
                        {new Date(theme.last_updated).toLocaleDateString(
                          "en-US",
                          {
                            month: "short",
                            day: "numeric",
                          },
                        )}
                      </div>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Stats Summary */}
      {showControls && themes && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="bg-gradient-to-r from-mint-50 to-mint-100 rounded-3xl shadow-clay-positive p-8"
          >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
            <div className="text-center">
              <div className="text-3xl font-bold text-gray-900">
                {themes.length}
              </div>
              <div className="text-sm text-gray-600">Total Themes</div>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 text-3xl font-bold text-mint-600">
                {Math.round(
                  themes.reduce(
                    (sum, t) => sum + t.sentiment_percentages.positive,
                    0,
                  ) / themes.length,
                )}
                <TrendingUp className="w-5 h-5" />
              </div>
              <div className="text-sm text-slate-cool-600">Avg Positive</div>
            </div>
            <div className="text-center">
              <div className="text-3xl font-bold text-gray-900">
                {themes
                  .reduce((sum, t) => sum + t.item_count, 0)
                  .toLocaleString()}
              </div>
              <div className="text-sm text-gray-600">Total Items</div>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 text-3xl font-bold text-coral-600">
                {themes.length > 0
                  ? Math.round(
                      themes.reduce(
                        (sum, t) => sum + t.sentiment_percentages.negative,
                        0,
                      ) / themes.length,
                    )
                  : 0}
                <TrendingDown className="w-5 h-5" />
              </div>
              <div className="text-sm text-slate-cool-600">Avg Negative</div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default ThemeCards;
