import { useInfiniteQuery, useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Fuse from "fuse.js";
import axiosInstance from "../lib/axiosInstance";

export interface FeedbackFilters {
  search?: string;
  sentiment?: string[];
  themes?: number[];
  dateRange?: { start: Date | null; end: Date | null };
}

export interface FeedbackItem {
  id: number;
  text: string;
  sentiment: "positive" | "negative" | "neutral";
  sentiment_confidence?: number;
  themes: Array<{ id: number; name: string }>;
  csv_upload_id: number;
  workspace_id: number;
  created_at: string;
  metadata?: Record<string, any>;
}

interface FeedbackListResponse {
  data: FeedbackItem[];
  meta: {
    current_page: number;
    per_page: number;
    total: number;
    total_pages: number;
    has_more: boolean;
  };
}

interface UseFeedbackInfiniteQueryOptions {
  workspaceId: number;
  pageSize?: number;
  enabled?: boolean;
  filters?: FeedbackFilters;
}

function escapeRegExp(string: string) {
  return string.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export const useFeedbackInfiniteQuery = ({
  workspaceId,
  pageSize = 50,
  enabled = true,
  filters,
}: UseFeedbackInfiniteQueryOptions) => {
  const queryClient = useQueryClient();

  const fetchFeedbackPage = useCallback(
    async ({ pageParam = 1 }): Promise<FeedbackListResponse> => {
      const params: Record<string, any> = {
        workspace_id: workspaceId,
        page: pageParam,
        per_page: pageSize,
      };

      if (filters?.search) params.search = filters.search;
      if (filters?.sentiment?.length)
        params.sentiment = filters.sentiment.join(",");
      if (filters?.themes?.length) params.themes = filters.themes.join(",");
      if (filters?.dateRange?.start)
        params.start_date = filters.dateRange.start.toISOString();
      if (filters?.dateRange?.end)
        params.end_date = filters.dateRange.end.toISOString();

      const { data } = await axiosInstance.get<FeedbackListResponse>(
        `/feedback`,
        {
          params,
        },
      );
      
      return data;
    },
    [workspaceId, pageSize],
  );

  const query = useInfiniteQuery({
    queryKey: ["feedback", workspaceId, pageSize, filters],
    queryFn: fetchFeedbackPage,
    getNextPageParam: (lastPage) => {
      if (!lastPage.meta.has_more) return undefined;
      return lastPage.meta.current_page + 1;
    },
    getPreviousPageParam: (firstPage) => {
      if (firstPage.meta.current_page === 1) return undefined;
      return firstPage.meta.current_page - 1;
    },
    initialPageParam: 1,
    enabled,
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
    structuralSharing: true,
    maxPages: 5,
  });

  useEffect(() => {
    if (!query.data || !query.hasNextPage || query.isFetchingNextPage) return;

    const pages = query.data.pages;
    const lastPage = pages[pages.length - 1];
    const nextPageNumber = lastPage.meta.current_page + 1;

    queryClient.prefetchInfiniteQuery({
      queryKey: ["feedback", workspaceId, pageSize],
      queryFn: () => fetchFeedbackPage({ pageParam: nextPageNumber }),
      initialPageParam: nextPageNumber,
    });
  }, [
    query.data,
    query.hasNextPage,
    query.isFetchingNextPage,
    queryClient,
    workspaceId,
    pageSize,
    fetchFeedbackPage,
  ]);

  const allFeedbackItems = useMemo(() => {
    return query.data?.pages.flatMap((page) => page.data) || [];
  }, [query.data]);

  const totalItems = query.data?.pages[0]?.meta.total || 0;
  const estimatedTotalHeight = totalItems * 100;

  return {
    ...query,
    allFeedbackItems,
    totalItems,
    estimatedTotalHeight,
    isItemCached: useCallback(
      (itemId: number) => {
        return allFeedbackItems.some((item) => item.id === itemId);
      },
      [allFeedbackItems],
    ),
    refreshList: async () => {
      await queryClient.invalidateQueries({
        queryKey: ["feedback", workspaceId],
      });
    },
  };
};

export const useFeedbackSearch = (
  feedbackItems: FeedbackItem[],
  options?: {
    keys?: string[];
    threshold?: number;
  },
) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<FeedbackItem[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Fuse instance ref
  const fuseRef = useRef<Fuse<FeedbackItem> | null>(null);

  // Timer ref for debounce
  const timeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Re-instantiate Fuse only when data changes
  useEffect(() => {
    if (feedbackItems.length > 0) {
      fuseRef.current = new Fuse(feedbackItems, {
        keys: options?.keys || ["text", "themes.name"],
        threshold: options?.threshold || 0.3,
        includeScore: true,
        includeMatches: true,
        minMatchCharLength: 2,
        ignoreLocation: true,
        findAllMatches: true,
      });
    }
  }, [feedbackItems, options]);

  const search = useCallback((query: string) => {
    setSearchQuery(query);

    // Clear previous timer
    if (timeoutRef.current) {
      clearTimeout(timeoutRef.current);
    }

    if (!query.trim()) {
      setSearchResults([]);
      setIsSearching(false);
      return;
    }

    if (!fuseRef.current) return;

    setIsSearching(true);

    timeoutRef.current = setTimeout(() => {
      const results = fuseRef.current!.search(query);
      setSearchResults(results.map((result) => result.item));
      setIsSearching(false);
    }, 150);
  }, []);

  const highlightMatches = useCallback((text: string, query: string) => {
    if (!query) return text;
    const safeQuery = escapeRegExp(query);
    const regex = new RegExp(`(${safeQuery})`, "gi");
    return text.replace(regex, "<mark>$1</mark>");
  }, []);

  return {
    searchQuery,
    searchResults,
    isSearching,
    search,
    clearSearch: () => {
      setSearchQuery("");
      setSearchResults([]);
      setIsSearching(false);
    },
    highlightMatches,
  };
};
