import React, { useState, useCallback, useMemo, useEffect } from "react";
import {
  Search,
  Filter,
  X,
  ChevronDown,
  Calendar,
  Tag,
  ThumbsUp,
  ThumbsDown,
  Minus,
  RefreshCw,
  Download,
  Save,
  Loader,
  Check,
} from "lucide-react";
import { format, subDays, startOfDay, endOfDay } from "date-fns";
import {
  useFeedbackSearch,
  type FeedbackItem,
} from "../../hooks/useFeedbackInfiniteQuery";

interface FeedbackSearchProps {
  workspaceId: number;
  feedbackItems: FeedbackItem[];
  onSearch?: (query: string) => void;
  onFilterChange?: (filters: SearchFilters) => void;
  onExport?: (format: "csv" | "json") => void;
}

interface SearchFilters {
  query: string;
  sentiment: ("positive" | "negative" | "neutral")[];
  themes: number[];
  dateRange: {
    start: Date | null;
    end: Date | null;
  };
  hasThemes: boolean;
  minLength: number;
}

const FeedbackSearch: React.FC<FeedbackSearchProps> = ({
  workspaceId,
  feedbackItems,
  onSearch,
  onFilterChange,
  onExport,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  const [saveName, setSaveName] = useState("");
  const [localQuery, setLocalQuery] = useState("");

  const [filters, setFilters] = useState<SearchFilters>({
    query: "",
    sentiment: [],
    themes: [],
    dateRange: { start: null, end: null },
    hasThemes: false,
    minLength: 0,
  });

  const [savedSearches, setSavedSearches] = useState<
    Array<{
      id: string;
      name: string;
      filters: SearchFilters;
      createdAt: Date;
    }>
  >([]);

  const { searchResults, isSearching, search, clearSearch } = useFeedbackSearch(
    feedbackItems,
    { keys: ["text", "themes.name"], threshold: 0.3 },
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      if (localQuery !== filters.query) {
        setFilters((prev) => ({ ...prev, query: localQuery }));
        search(localQuery);
        onSearch?.(localQuery);
      }
    }, 300);

    return () => clearTimeout(timer);
  }, [localQuery, search, onSearch, filters.query]);

  const availableThemes = useMemo(() => {
    const themeMap = new Map<
      number,
      { id: number; name: string; count: number }
    >();

    feedbackItems.forEach((item) => {
      item.themes?.forEach((theme) => {
        if (themeMap.has(theme.id)) {
          themeMap.get(theme.id)!.count++;
        } else {
          themeMap.set(theme.id, { ...theme, count: 1 });
        }
      });
    });

    return Array.from(themeMap.values()).sort((a, b) => b.count - a.count);
  }, [feedbackItems]);

  const applyFilters = useCallback(
    (newFilter: Partial<SearchFilters>) => {
      const updatedFilters = { ...filters, ...newFilter };
      setFilters(updatedFilters);
      onFilterChange?.(updatedFilters);
    },
    [filters, onFilterChange],
  );

  const handleSentimentToggle = useCallback(
    (sentiment: "positive" | "negative" | "neutral") => {
      const newSentiments = filters.sentiment.includes(sentiment)
        ? filters.sentiment.filter((s) => s !== sentiment)
        : [...filters.sentiment, sentiment];
      applyFilters({ sentiment: newSentiments });
    },
    [filters.sentiment, applyFilters],
  );

  const handleThemeToggle = useCallback(
    (themeId: number) => {
      const newThemes = filters.themes.includes(themeId)
        ? filters.themes.filter((id) => id !== themeId)
        : [...filters.themes, themeId];
      applyFilters({ themes: newThemes });
    },
    [filters.themes, applyFilters],
  );

  const handleDateRangeSelect = useCallback(
    (range: { start: Date; end: Date }) => {
      applyFilters({ dateRange: range });
    },
    [applyFilters],
  );

  const clearAllFilters = useCallback(() => {
    setLocalQuery("");
    const clearedFilters: SearchFilters = {
      query: "",
      sentiment: [],
      themes: [],
      dateRange: { start: null, end: null },
      hasThemes: false,
      minLength: 0,
    };
    setFilters(clearedFilters);
    clearSearch();
    onFilterChange?.(clearedFilters);
  }, [clearSearch, onFilterChange]);

  const handleSaveSearch = () => {
    if (!saveName.trim()) return;

    const newSavedSearch = {
      id: Date.now().toString(),
      name: saveName,
      filters: { ...filters },
      createdAt: new Date(),
    };

    setSavedSearches((prev) => [newSavedSearch, ...prev.slice(0, 9)]);
    setSaveName("");
    setIsSaving(false);
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (filters.query) count++;
    if (filters.sentiment.length > 0) count++;
    if (filters.themes.length > 0) count++;
    if (filters.dateRange.start) count++;
    if (filters.hasThemes) count++;
    if (filters.minLength > 0) count++;
    return count;
  }, [filters]);

  const dateRanges = [
    {
      label: "Today",
      getRange: () => ({
        start: startOfDay(new Date()),
        end: endOfDay(new Date()),
      }),
    },
    {
      label: "7d",
      getRange: () => ({
        start: subDays(new Date(), 7),
        end: endOfDay(new Date()),
      }),
    },
    {
      label: "30d",
      getRange: () => ({
        start: subDays(new Date(), 30),
        end: endOfDay(new Date()),
      }),
    },
  ];

  return (
    <div className="bg-surface border border-border rounded-lg mb-6">
      {/* Main Search Bar */}
      <div className="p-6">
        <div className="relative">
          <input
            type="text"
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder="Search feedback..."
            className="w-full pl-10 pr-10 py-3 bg-bg-secondary border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary transition-all"
          />

          {localQuery && (
            <button
              onClick={() => {
                setLocalQuery("");
                clearSearch();
              }}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-text-tertiary hover:text-text-secondary"
            >
              <X className="w-5 h-5" />
            </button>
          )}

          {isSearching && (
            <div className="absolute right-10 top-1/2 transform -translate-y-1/2">
              <Loader className="w-4 h-4 animate-spin text-primary" />
            </div>
          )}
        </div>

        {/* Quick Actions Row */}
        <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className={`flex items-center gap-2 px-4 py-2 rounded-lg transition-colors ${
                isExpanded
                  ? "bg-bg-secondary text-text-primary"
                  : "text-text-secondary hover:bg-bg-secondary hover:text-text-primary"
              }`}
            >
              <Filter className="w-4 h-4" />
              <span className="text-sm font-medium">Filters</span>
              {activeFilterCount > 0 && (
                <span className="bg-success-light text-success-dark text-xs px-2 py-1 rounded-full">
                  {activeFilterCount}
                </span>
              )}
              <ChevronDown
                className={`w-4 h-4 transition-transform ${isExpanded ? "rotate-180" : ""}`}
              />
            </button>

            {activeFilterCount > 0 && (
              <button
                onClick={clearAllFilters}
                className="px-3 py-2 text-text-secondary hover:text-error text-sm transition-colors"
              >
                Clear all
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isSaving ? (
              <button
                onClick={() => setIsSaving(true)}
                className="flex items-center gap-2 px-4 py-2 text-text-secondary hover:bg-bg-secondary rounded-lg transition-colors"
              >
                <Save className="w-4 h-4" />
                <span className="text-sm">Save Search</span>
              </button>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  autoFocus
                  type="text"
                  placeholder="Name..."
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  className="w-32 px-3 py-2 text-sm rounded-lg border border-border bg-surface focus:outline-none focus:ring-2 focus:ring-primary"
                  onKeyDown={(e) => e.key === "Enter" && handleSaveSearch()}
                />
                <button
                  onClick={handleSaveSearch}
                  className="p-2 bg-success-light text-success rounded-lg hover:bg-success-light/80 transition-colors"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsSaving(false)}
                  className="p-2 text-text-tertiary hover:text-text-secondary rounded-lg hover:bg-bg-secondary transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              onClick={() => onExport?.("csv")}
              className="p-2 text-text-secondary hover:bg-bg-secondary rounded-lg transition-colors"
              title="Export CSV"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Expanded Filters Panel */}
      {isExpanded && (
        <div className="border-b border-border bg-bg-secondary">
          <div className="p-6 md:p-8 space-y-6 md:space-y-8">
            {/* 1. Sentiment */}
            <div>
              <h4 className="text-xs font-semibold text-text-tertiary uppercase tracking-wider mb-3">
                Sentiment
              </h4>
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    value: "positive",
                    label: "Positive",
                    icon: ThumbsUp,
                  },
                  {
                    value: "negative",
                    label: "Negative",
                    icon: ThumbsDown,
                  },
                  {
                    value: "neutral",
                    label: "Neutral",
                    icon: Minus,
                  },
                ].map((s) => {
                  const Icon = s.icon;
                  const isActive = filters.sentiment.includes(s.value as any);
                  return (
                    <button
                      key={s.value}
                      onClick={() => handleSentimentToggle(s.value as any)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm transition-colors ${
                        isActive
                          ? s.value === "positive"
                            ? "bg-success-light text-success-dark"
                            : s.value === "negative"
                            ? "bg-error-light text-error-dark"
                            : "bg-bg-secondary text-text-primary"
                          : "bg-surface border border-border text-text-secondary hover:text-text-primary hover:bg-bg-secondary"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      {s.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 2. Themes */}
            <div>
              <h4 className="text-xs font-semibold text-text-tertiary uppercase tracking-wider mb-3">
                Top Themes
              </h4>
              <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                {availableThemes.slice(0, 15).map((theme) => {
                  const isActive = filters.themes.includes(theme.id);
                  return (
                    <button
                      key={theme.id}
                      onClick={() => handleThemeToggle(theme.id)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm transition-colors ${
                        isActive
                          ? "bg-primary-light border-primary text-primary-dark"
                          : "border-border bg-surface text-text-secondary hover:border-border-strong"
                      }`}
                    >
                      <Tag className="w-3 h-3" />
                      {theme.name}
                      <span className="text-xs opacity-60">
                        ({theme.count})
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 3. Date & Advanced */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <h4 className="text-xs font-semibold text-text-tertiary uppercase tracking-wider mb-3">
                  Date Range
                </h4>
                <div className="flex flex-wrap gap-2 mb-3">
                  {dateRanges.map((range) => (
                    <button
                      key={range.label}
                      onClick={() => handleDateRangeSelect(range.getRange())}
                      className="px-4 py-2 bg-surface border border-border text-text-secondary rounded-lg text-xs font-medium hover:bg-bg-secondary transition-colors"
                    >
                      {range.label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="date"
                    className="w-full px-4 py-3 bg-surface border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    onChange={(e) =>
                      handleDateRangeSelect({
                        start: e.target.value ? new Date(e.target.value) : null,
                        end: filters.dateRange.end,
                      })
                    }
                    value={
                      filters.dateRange.start
                        ? format(filters.dateRange.start, "yyyy-MM-dd")
                        : ""
                    }
                  />
                  <input
                    type="date"
                    className="w-full px-4 py-3 bg-surface border border-border rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary"
                    onChange={(e) =>
                      handleDateRangeSelect({
                        start: filters.dateRange.start,
                        end: e.target.value ? new Date(e.target.value) : null,
                      })
                    }
                    value={
                      filters.dateRange.end
                        ? format(filters.dateRange.end, "yyyy-MM-dd")
                        : ""
                    }
                  />
                </div>
              </div>

              <div>
                <h4 className="text-xs font-semibold text-text-tertiary uppercase tracking-wider mb-3">
                  Filters
                </h4>
                <div className="space-y-4 bg-surface border border-border p-6 rounded-lg">
                  <label className="flex items-center gap-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filters.hasThemes}
                      onChange={(e) =>
                        applyFilters({ hasThemes: e.target.checked })
                      }
                      className="w-5 h-5 text-primary rounded focus:ring-primary"
                    />
                    <span className="text-sm text-text-secondary">
                      Only items with themes
                    </span>
                  </label>

                  <div>
                    <div className="flex justify-between text-xs text-text-tertiary mb-2">
                      <span>Min Text Length</span>
                      <span>{filters.minLength} chars</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="500"
                      step="50"
                      value={filters.minLength}
                      onChange={(e) =>
                        applyFilters({ minLength: parseInt(e.target.value) })
                      }
                      className="w-full h-2 bg-bg-secondary rounded-full appearance-none cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Saved Searches Chips */}
            {savedSearches.length > 0 && (
              <div className="pt-2 border-t border-border">
                <div className="flex flex-wrap gap-2">
                  {savedSearches.map((saved) => (
                    <button
                      key={saved.id}
                      onClick={() => {
                        setFilters(saved.filters);
                        onFilterChange?.(saved.filters);
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 bg-bg-secondary hover:bg-bg-tertiary text-text-secondary rounded-full text-xs transition-colors"
                    >
                      <RefreshCw className="w-3 h-3" />
                      {saved.name}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default FeedbackSearch;
