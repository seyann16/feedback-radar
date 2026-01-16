import React, { useState, useCallback, useMemo, useEffect } from "react";
// DELETED: framer-motion (Too heavy for AMD E2)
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
  const [isSaving, setIsSaving] = useState(false); // UI state for save input
  const [saveName, setSaveName] = useState("");

  // Local state for immediate typing response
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

  // 1. OPTIMIZATION: Debounce the search
  // Only trigger the heavy search 300ms after the user STOPS typing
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

  // 2. OPTIMIZATION: Memoize Theme counting
  const availableThemes = useMemo(() => {
    const themeMap = new Map<
      number,
      { id: number; name: string; count: number }
    >();

    // Single pass loop (O(N))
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

  // Apply filters helper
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

  // 3. BUG FIX: Correctly check 'filters.themes' (not sentiment)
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
    setLocalQuery(""); // Clear the input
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

  // 4. UX IMPROVEMENT: No more 'prompt()'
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

  // Helper for date ranges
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
    <div className="bg-white rounded-3xl shadow-clay mb-8">
      {/* Main Search Bar */}
      <div className="p-6 border-b border-slate-cool-100">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            value={localQuery}
            onChange={(e) => setLocalQuery(e.target.value)}
            placeholder="Search feedback..."
            className="w-full pl-10 pr-10 py-3 bg-gray-50 border border-gray-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all"
          />

          {localQuery && (
            <button
              onClick={() => {
                setLocalQuery("");
                clearSearch();
              }}
              className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-cool-400 hover:text-slate-cool-600"
            >
              <X className="w-5 h-5" />
            </button>
          )}

          {isSearching && (
            <div className="absolute right-10 top-1/2 transform -translate-y-1/2">
              <Loader className="w-4 h-4 animate-spin text-blue-600" />
            </div>
          )}
        </div>

        {/* Quick Actions Row */}
        <div className="flex items-center justify-between mt-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsExpanded(!isExpanded)}
              className={`flex items-center gap-2 px-6 py-3 rounded-3xl transition-all active:scale-95 active:shadow-clay-pressed ${
                isExpanded
                  ? "bg-slate-cool-100 text-slate-cool-900 shadow-clay"
                  : "text-slate-cool-700 hover:bg-slate-cool-50 shadow-clay"
              }`}
            >
              <Filter className="w-4 h-4" />
              <span className="text-sm font-medium">Filters</span>
              {activeFilterCount > 0 && (
                <span className="bg-mint-100 text-mint-700 text-xs px-3 py-1 rounded-full shadow-clay-positive">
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
                className="px-3 py-2 text-gray-500 hover:text-red-600 text-sm"
              >
                Clear all
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {!isSaving ? (
              <button
                onClick={() => setIsSaving(true)}
                className="flex items-center gap-2 px-6 py-3 text-slate-cool-600 hover:bg-slate-cool-50 rounded-3xl shadow-clay active:scale-95 active:shadow-clay-pressed transition-all"
              >
                <Save className="w-4 h-4" />
                <span className="text-sm">Save Search</span>
              </button>
            ) : (
              <div className="flex items-center gap-2 animate-in fade-in slide-in-from-right-5 duration-200">
                <input
                  autoFocus
                  type="text"
                  placeholder="Name..."
                  value={saveName}
                  onChange={(e) => setSaveName(e.target.value)}
                  className="w-32 px-4 py-2 text-sm rounded-3xl shadow-clay-inset focus:outline-none focus:ring-2 focus:ring-primary-500"
                  onKeyDown={(e) => e.key === "Enter" && handleSaveSearch()}
                />
                <button
                  onClick={handleSaveSearch}
                  className="p-2 bg-mint-50 text-mint-600 rounded-3xl hover:bg-mint-100 shadow-clay-positive active:scale-95 active:shadow-clay-pressed transition-all"
                >
                  <Check className="w-4 h-4" />
                </button>
                <button
                  onClick={() => setIsSaving(false)}
                  className="p-2 text-slate-cool-400 hover:text-slate-cool-600 rounded-3xl hover:bg-slate-cool-50 transition-all active:scale-95"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            <button
              onClick={() => onExport?.("csv")}
              className="p-3 text-slate-cool-600 hover:bg-slate-cool-50 rounded-3xl shadow-clay active:scale-95 active:shadow-clay-pressed transition-all"
              title="Export CSV"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Expanded Filters Panel (No Animation Library = Instant) */}
      {isExpanded && (
        <div className="border-b border-slate-cool-100 bg-slate-cool-50/50">
          <div className="p-8 space-y-8">
            {/* 1. Sentiment */}
            <div>
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                Sentiment
              </h4>
              <div className="flex flex-wrap gap-2">
                {[
                  {
                    value: "positive",
                    label: "Positive",
                    icon: ThumbsUp,
                    color: "mint",
                  },
                  {
                    value: "negative",
                    label: "Negative",
                    icon: ThumbsDown,
                    color: "coral",
                  },
                  {
                    value: "neutral",
                    label: "Neutral",
                    icon: Minus,
                    color: "slate-cool",
                  },
                ].map((s) => {
                  const Icon = s.icon;
                  const isActive = filters.sentiment.includes(s.value as any);
                  return (
                    <button
                      key={s.value}
                      onClick={() => handleSentimentToggle(s.value as any)}
                      className={`flex items-center gap-2 px-4 py-2 rounded-3xl text-sm transition-all active:scale-95 active:shadow-clay-pressed ${
                        isActive
                          ? s.value === "positive"
                            ? "bg-mint-50 text-mint-700 shadow-clay-positive"
                            : s.value === "negative"
                            ? "bg-coral-50 text-coral-700 shadow-clay-negative"
                            : "bg-slate-cool-50 text-slate-cool-700 shadow-clay-neutral"
                          : "bg-white text-slate-cool-600 hover:text-slate-cool-900 shadow-clay"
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
              <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                Top Themes
              </h4>
              <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                {availableThemes.slice(0, 15).map((theme) => {
                  // Only show top 15 to save render time
                  const isActive = filters.themes.includes(theme.id);
                  return (
                    <button
                      key={theme.id}
                      onClick={() => handleThemeToggle(theme.id)}
                      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border text-sm transition-all ${
                        isActive
                          ? "bg-blue-50 border-blue-200 text-blue-700 shadow-sm"
                          : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"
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
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                  Date Range
                </h4>
                <div className="flex flex-wrap gap-2 mb-3">
                  {dateRanges.map((range) => (
                    <button
                      key={range.label}
                      onClick={() => handleDateRangeSelect(range.getRange())}
                      className="px-4 py-2 bg-white hover:bg-slate-cool-50 text-slate-cool-600 rounded-3xl text-xs font-medium shadow-clay active:scale-95 active:shadow-clay-pressed transition-all"
                    >
                      {range.label}
                    </button>
                  ))}
                </div>
                <div className="flex gap-2">
                  <input
                    type="date"
                    className="w-full px-4 py-3 bg-white rounded-3xl shadow-clay-inset text-sm focus:ring-2 focus:ring-primary-500 outline-none transition-all"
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
                    className="w-full px-4 py-3 bg-white rounded-3xl shadow-clay-inset text-sm focus:ring-2 focus:ring-primary-500 outline-none transition-all"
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
                <h4 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
                  Filters
                </h4>
                <div className="space-y-4 bg-white p-6 rounded-3xl shadow-clay">
                  <label className="flex items-center gap-4 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filters.hasThemes}
                      onChange={(e) =>
                        applyFilters({ hasThemes: e.target.checked })
                      }
                      className="w-5 h-5 text-primary-600 rounded focus:ring-primary-500"
                    />
                    <span className="text-sm text-slate-cool-700">
                      Only items with themes
                    </span>
                  </label>

                  <div>
                    <div className="flex justify-between text-xs text-slate-cool-500 mb-2">
                      <span>Min Text Length</span>
                      <span>{filters.minLength} chars</span>
                    </div>
                    <input
                      type="range"
                      min="0"
                      max="500"
                      step="50" // Stepped to reduce render triggers
                      value={filters.minLength}
                      onChange={(e) =>
                        applyFilters({ minLength: parseInt(e.target.value) })
                      }
                      className="w-full h-2 bg-slate-cool-100 rounded-full appearance-none cursor-pointer"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Saved Searches Chips */}
            {savedSearches.length > 0 && (
              <div className="pt-2 border-t border-gray-100">
                <div className="flex flex-wrap gap-2">
                  {savedSearches.map((saved) => (
                    <button
                      key={saved.id}
                      onClick={() => {
                        setFilters(saved.filters);
                        onFilterChange?.(saved.filters);
                      }}
                      className="flex items-center gap-1.5 px-4 py-2 bg-slate-cool-100 hover:bg-slate-cool-200 text-slate-cool-600 rounded-full text-xs shadow-clay active:scale-95 transition-all"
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
