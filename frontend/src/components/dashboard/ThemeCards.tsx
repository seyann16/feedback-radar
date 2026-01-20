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

  const filteredThemes = useMemo(() => {
    if (!themes) return [];

    let filtered = [...themes];

    if (filter !== "all") {
      filtered = filtered.filter((theme) => {
        const percentages = theme.sentiment_percentages;
        const dominant = Object.entries(percentages).reduce((a, b) =>
          a[1] > b[1] ? a : b,
        )[0];
        return dominant === filter;
      });
    }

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
      transition: {
        type: "spring",
        stiffness: 100,
        damping: 15,
      },
    },
    hover: {
      y: -2,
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
      bg: "bg-success-light",
      text: "text-success-dark",
      bar: "bg-success",
      light: "bg-success-light",
    },
    negative: {
      bg: "bg-error-light",
      text: "text-error-dark",
      bar: "bg-error",
      light: "bg-error-light",
    },
    neutral: {
      bg: "bg-bg-secondary",
      text: "text-text-primary",
      bar: "bg-text-tertiary",
      light: "bg-bg-secondary",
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
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6">
        {Array.from({ length: limit }).map((_, i) => (
          <div
            key={i}
            className="bg-surface border border-border rounded-lg p-6 animate-pulse"
          >
            <div className="h-6 bg-bg-secondary rounded w-3/4 mb-4"></div>
            <div className="flex flex-wrap gap-2 mb-4">
              <div className="h-4 bg-bg-secondary rounded w-16"></div>
              <div className="h-4 bg-bg-secondary rounded w-20"></div>
              <div className="h-4 bg-bg-secondary rounded w-12"></div>
            </div>
            <div className="space-y-2">
              <div className="h-2 bg-bg-secondary rounded"></div>
              <div className="h-2 bg-bg-secondary rounded w-5/6"></div>
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    const errorMessage = error instanceof Error 
      ? error.message 
      : (error as any)?.response?.data?.message || "Failed to load themes";
    
    return (
      <div className="bg-error-light border border-border rounded-lg p-6 md:p-8 text-center">
        <p className="text-error font-medium mb-2">Failed to load themes</p>
        <p className="text-text-secondary text-sm mb-4">
          {errorMessage}
        </p>
        <button
          onClick={() => refetch()}
          className="px-4 py-2 bg-error text-white rounded-lg hover:bg-error-dark transition-colors"
        >
          Retry
        </button>
      </div>
    );
  }

  // Handle empty themes gracefully
  if (!themes || themes.length === 0) {
    return (
      <div className="bg-surface border border-border rounded-lg p-6 md:p-8 text-center">
        <p className="text-text-secondary font-medium mb-2">No themes found</p>
        <p className="text-text-tertiary text-sm">
          Themes will appear here after processing your feedback. Upload a CSV file to get started.
        </p>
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
            <Filter className="w-4 h-4 text-text-tertiary" />
            <div className="flex bg-bg-secondary rounded-lg p-1">
              {(["all", "positive", "negative", "neutral"] as const).map(
                (sentiment) => (
                  <button
                    key={sentiment}
                    onClick={() => setFilter(sentiment)}
                    className={`px-4 py-2 rounded-lg text-sm font-medium capitalize transition-colors ${
                      filter === sentiment
                        ? sentiment === "all"
                          ? "bg-surface border border-border text-text-primary"
                          : `${sentimentColors[sentiment].bg} ${sentimentColors[sentiment].text} border border-border`
                        : "text-text-secondary hover:text-text-primary bg-surface border border-border"
                    }`}
                  >
                    {sentiment}
                  </button>
                ),
              )}
            </div>
          </div>

          <div className="flex items-center gap-4">
            <span className="text-sm text-text-secondary">Sort by:</span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as typeof sortBy)}
              className="bg-surface border border-border rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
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
            className="bg-bg-secondary border border-border rounded-lg p-8 md:p-12 text-center"
          >
            <p className="text-text-secondary">
              No themes found matching your filter.
            </p>
          </motion.div>
        ) : (
          <motion.div
            variants={containerVariants}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6"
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
                  whileTap="tap"
                  onClick={() => onThemeClick?.(theme)}
                  className={`${colors.bg} border border-border rounded-lg p-6 cursor-pointer transition-all`}
                >
                  {/* Card Header */}
                  <div className="flex items-start justify-between mb-4">
                    <h3 className="font-bold text-lg text-text-primary leading-tight">
                      {theme.name}
                    </h3>
                    <button className="text-text-tertiary hover:text-text-primary p-1 rounded-md hover:bg-bg-secondary transition-colors">
                      <MoreVertical className="w-5 h-5" />
                    </button>
                  </div>

                  {/* Keywords */}
                  <div className="flex flex-wrap gap-2 mb-6">
                    {theme.keywords.slice(0, 3).map((keyword, index) => (
                      <span
                        key={index}
                        className={`${colors.light} ${colors.text} px-3 py-1 rounded-full text-xs font-medium border border-border`}
                      >
                        {keyword}
                      </span>
                    ))}
                    {theme.keywords.length > 3 && (
                      <span className="px-3 py-1 bg-bg-secondary text-text-secondary rounded-full text-xs font-medium border border-border">
                        +{theme.keywords.length - 3}
                      </span>
                    )}
                  </div>

                  {/* Sentiment Bar */}
                  <div className="space-y-2 mb-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-success font-medium">
                        {theme.sentiment_percentages.positive}%
                      </span>
                      <span className="text-text-tertiary font-medium">
                        {theme.sentiment_percentages.neutral}%
                      </span>
                      <span className="text-error font-medium">
                        {theme.sentiment_percentages.negative}%
                      </span>
                    </div>
                    <div className="h-2 bg-bg-secondary rounded-full overflow-hidden">
                      <div className="flex h-full">
                        <div
                          className="bg-success transition-all duration-500"
                          style={{
                            width: `${theme.sentiment_percentages.positive}%`,
                          }}
                        />
                        <div
                          className="bg-warning transition-all duration-500"
                          style={{
                            width: `${theme.sentiment_percentages.neutral}%`,
                          }}
                        />
                        <div
                          className="bg-error transition-all duration-500"
                          style={{
                            width: `${theme.sentiment_percentages.negative}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {/* Footer */}
                  <div className="flex items-center justify-between pt-4 border-t border-border">
                    <div className="flex items-center gap-2">
                      <span className={`w-2 h-2 rounded-full ${colors.bar}`} />
                      <span className="text-sm font-medium text-text-secondary capitalize">
                        {dominant}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 text-text-secondary">
                        <div className="w-4 h-4 rounded-md bg-bg-secondary flex items-center justify-center border border-border">
                          <span className="text-xs font-bold">
                            {theme.item_count}
                          </span>
                        </div>
                        <span className="text-sm">items</span>
                      </div>
                      <div className="text-xs text-text-tertiary">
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
            className="bg-success-light border border-border rounded-lg p-6 md:p-8"
          >
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
            <div className="text-center">
              <div className="text-2xl md:text-3xl font-bold text-text-primary">
                {themes.length}
              </div>
              <div className="text-sm text-text-secondary">Total Themes</div>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 text-2xl md:text-3xl font-bold text-success">
                {Math.round(
                  themes.reduce(
                    (sum, t) => sum + t.sentiment_percentages.positive,
                    0,
                  ) / themes.length,
                )}
                <TrendingUp className="w-5 h-5" />
              </div>
              <div className="text-sm text-text-secondary">Avg Positive</div>
            </div>
            <div className="text-center">
              <div className="text-2xl md:text-3xl font-bold text-text-primary">
                {themes
                  .reduce((sum, t) => sum + t.item_count, 0)
                  .toLocaleString()}
              </div>
              <div className="text-sm text-text-secondary">Total Items</div>
            </div>
            <div className="text-center">
              <div className="flex items-center justify-center gap-1 text-2xl md:text-3xl font-bold text-error">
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
              <div className="text-sm text-text-secondary">Avg Negative</div>
            </div>
          </div>
        </motion.div>
      )}
    </div>
  );
};

export default ThemeCards;
