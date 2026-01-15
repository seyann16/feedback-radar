import React, { useRef, useCallback, useEffect, useMemo } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { format } from "date-fns";
import {
  Calendar,
  Tag,
  ChevronRight,
  ThumbsUp,
  ThumbsDown,
  Minus,
  Loader,
  Filter,
} from "lucide-react";
import {
  useFeedbackInfiniteQuery,
  type FeedbackItem,
  type FeedbackFilters,
} from "../../hooks/useFeedbackInfiniteQuery";

interface FeedbackRowProps {
  item: FeedbackItem;
  onClick?: (item: FeedbackItem) => void;
  style: React.CSSProperties;
  isSelected: boolean;
}

const FeedbackRow = React.memo(
  ({ item, onClick, style, isSelected }: FeedbackRowProps) => {
    // Compute expensive logic (styles/icons) only when data changes
    const config = useMemo(() => {
      switch (item.sentiment) {
        case "positive":
          return {
            icon: <ThumbsUp className="w-4 h-4" />,
            bg: "bg-emerald-100",
            text: "text-emerald-700",
          };
        case "negative":
          return {
            icon: <ThumbsDown className="w-4 h-4" />,
            bg: "bg-rose-100",
            text: "text-rose-700",
          };
        default:
          return {
            icon: <Minus className="w-4 h-4" />,
            bg: "bg-amber-100",
            text: "text-amber-700",
          };
      }
    }, [item.sentiment]);

    return (
      <div
        onClick={() => onClick?.(item)}
        style={style}
        className={`absolute top-0 left-0 w-full p-4 border-b border-gray-100 cursor-pointer h-[100px] transition-colors ${
          isSelected ? "bg-blue-50" : "hover:bg-gray-50"
        }`}
      >
        <div className="flex items-start gap-3 h-full">
          {/* Icon Badge */}
          <div
            className={`w-8 h-8 rounded-full flex items-center justify-center ${config.bg} ${config.text}`}
          >
            {config.icon}
          </div>

          {/* Text Content */}
          <div className="flex-1 min-w-0">
            <p className="text-gray-900 text-sm line-clamp-2 mb-2">
              {item.text}
            </p>
            <div className="flex items-center gap-4 text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <Calendar className="w-3 h-3" />
                {format(new Date(item.created_at), "MMM d")}
              </span>
              {item.themes?.[0] && (
                <span className="flex items-center gap-1">
                  <Tag className="w-3 h-3" />
                  {item.themes[0].name}
                </span>
              )}
            </div>
          </div>

          <ChevronRight className="w-4 h-4 text-gray-300" />
        </div>
      </div>
    );
  },
);

interface VirtualizedFeedbackListProps {
  workspaceId: number;
  height?: number;
  onItemClick?: (item: FeedbackItem) => void;
  selectedItemId?: number;
  filters?: FeedbackFilters;
}

const VirtualizedFeedbackList: React.FC<VirtualizedFeedbackListProps> = ({
  workspaceId,
  height = 600,
  onItemClick,
  selectedItemId,
  filters,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);

  // Data Fetching
  const {
    allFeedbackItems,
    totalItems,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
    error,
  } = useFeedbackInfiniteQuery({ workspaceId, pageSize: 50, filters });

  // Virtualizer Setup
  const virtualizer = useVirtualizer({
    count: hasNextPage ? allFeedbackItems.length + 1 : allFeedbackItems.length,
    getScrollElement: () => containerRef.current,
    estimateSize: useCallback(() => 100, []),
    overscan: 5,
  });

  const virtualItems = virtualizer.getVirtualItems();

  // Infinite scroll trigger
  useEffect(() => {
    const lastItem = virtualItems[virtualItems.length - 1];
    if (!lastItem) return;

    if (
      lastItem.index >= allFeedbackItems.length - 1 &&
      hasNextPage &&
      !isFetchingNextPage
    ) {
      fetchNextPage();
    }
  }, [
    virtualItems,
    allFeedbackItems.length,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  ]);

  if (isLoading)
    return (
      <div className="p-10 text-center text-gray-400">
        Loading initial data...
      </div>
    );
  if (error) return <div className="p-10 text-red-500">Error loading data</div>;

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200">
      <div className="p-4 border-b border-gray-200 flex justify-between items-center">
        <h3 className="font-semibold text-gray-800">Feedback ({totalItems})</h3>
        <div className="flex items-center gap-2 text-xs text-gray-400 bg-gray-50 px-2 py-1 rounded">
          <Filter className="w-3 h-3" />
          <span>Performance Mode</span>
        </div>
      </div>

      <div
        ref={containerRef}
        className="overflow-y-auto relative"
        style={{ height, contain: "strict" }}
      >
        <div
          style={{
            height: `${virtualizer.getTotalSize()}px`,
            width: "100%",
            position: "relative",
          }}
        >
          {virtualItems.map((virtualItem) => {
            const isLoaderRow = virtualItem.index > allFeedbackItems.length - 1;
            const item = allFeedbackItems[virtualItem.index];

            // Render Loader Row
            if (isLoaderRow) {
              return (
                <div
                  key={virtualItem.key}
                  style={{
                    position: "absolute",
                    top: 0,
                    left: 0,
                    width: "100%",
                    height: `${virtualItem.size}px`,
                    transform: `translateY(${virtualItem.start}px)`,
                  }}
                  className="flex items-center justify-center text-gray-400 text-sm"
                >
                  <Loader className="w-4 h-4 animate-spin mr-2" /> Loading
                  more...
                </div>
              );
            }

            // Guard clause if item is missing
            if (!item) return null;

            // Render Real Row
            return (
              <FeedbackRow
                key={virtualItem.key}
                item={item}
                onClick={onItemClick}
                isSelected={selectedItemId === item.id}
                style={{
                  height: `${virtualItem.size}px`,
                  transform: `translateY(${virtualItem.start}px)`,
                }}
              />
            );
          })}
        </div>
      </div>
    </div>
  );
};

export default VirtualizedFeedbackList;
