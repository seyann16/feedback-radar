<?php

namespace App\Services;

use App\Models\Workspace;
use App\Models\FeedbackItem;
use App\Models\Theme;
use App\Models\CsvUpload;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Cache;
use Carbon\Carbon;

/**
 * Analytics Service
 * 
 * Provides detailed analytics and reporting data for workspaces.
 * Focuses on time-series data, trends, and detailed breakdowns.
 */
class AnalyticsService
{
    private const CACHE_TTL = 600; // 10 minutes for analytics (less frequently updated)

    /**
     * Get volume trends over time
     * 
     * @param Workspace $workspace
     * @param int $days Number of days to analyze
     * @param string $interval 'day', 'week', or 'month'
     * @return array
     */
    public function getVolumeTrends(Workspace $workspace, int $days = 30, string $interval = 'day'): array
    {
        $cacheKey = "analytics:volume:{$workspace->id}:{$days}:{$interval}";

        return Cache::remember($cacheKey, self::CACHE_TTL, function () use ($workspace, $days, $interval) {
            $startDate = now()->subDays($days);
            $endDate = now();

            $query = FeedbackItem::where('workspace_id', $workspace->id)
                ->whereBetween('created_at', [$startDate, $endDate])
                ->select(
                    DB::raw("DATE(created_at) as date"),
                    DB::raw("COUNT(*) as total"),
                    DB::raw("SUM(CASE WHEN sentiment = 'positive' THEN 1 ELSE 0 END) as positive"),
                    DB::raw("SUM(CASE WHEN sentiment = 'negative' THEN 1 ELSE 0 END) as negative"),
                    DB::raw("SUM(CASE WHEN sentiment = 'neutral' THEN 1 ELSE 0 END) as neutral")
                )
                ->groupBy(DB::raw("DATE(created_at)"))
                ->orderBy('date', 'asc');

            $dailyData = $query->get()->keyBy('date');

            // Group by interval if needed
            if ($interval === 'week') {
                return $this->groupByWeek($dailyData);
            } elseif ($interval === 'month') {
                return $this->groupByMonth($dailyData);
            }

            // Return daily data
            return $dailyData->map(function ($item) {
                return [
                    'date' => $item->date,
                    'total' => (int) $item->total,
                    'positive' => (int) $item->positive,
                    'negative' => (int) $item->negative,
                    'neutral' => (int) $item->neutral,
                ];
            })->values()->toArray();
        });
    }

    /**
     * Get source distribution
     * 
     * @param Workspace $workspace
     * @param int $limit
     * @return array
     */
    public function getSourceDistribution(Workspace $workspace, int $limit = 10): array
    {
        $cacheKey = "analytics:sources:{$workspace->id}:{$limit}";

        return Cache::remember($cacheKey, self::CACHE_TTL, function () use ($workspace, $limit) {
            $sources = FeedbackItem::where('workspace_id', $workspace->id)
                ->whereNotNull('source')
                ->select('source', DB::raw('COUNT(*) as count'))
                ->groupBy('source')
                ->orderByDesc('count')
                ->limit($limit)
                ->get();

            $total = FeedbackItem::where('workspace_id', $workspace->id)->count();

            return $sources->map(function ($source) use ($total) {
                return [
                    'source' => $source->source ?? 'Unknown',
                    'count' => (int) $source->count,
                    'percentage' => $total > 0 ? round(($source->count / $total) * 100, 2) : 0,
                ];
            })->toArray();
        });
    }

    /**
     * Get sentiment distribution over time
     * 
     * @param Workspace $workspace
     * @param int $days
     * @return array
     */
    public function getSentimentDistribution(Workspace $workspace, int $days = 30): array
    {
        $cacheKey = "analytics:sentiment:{$workspace->id}:{$days}";

        return Cache::remember($cacheKey, self::CACHE_TTL, function () use ($workspace, $days) {
            $startDate = now()->subDays($days);

            $distribution = FeedbackItem::where('workspace_id', $workspace->id)
                ->where('created_at', '>=', $startDate)
                ->select(
                    'sentiment',
                    DB::raw('COUNT(*) as count'),
                    DB::raw('AVG(sentiment_confidence) as avg_confidence')
                )
                ->groupBy('sentiment')
                ->get()
                ->keyBy('sentiment');

            $total = $distribution->sum('count');

            $positiveData = $distribution->get('positive');
            $negativeData = $distribution->get('negative');
            $neutralData = $distribution->get('neutral');

            return [
                'positive' => [
                    'count' => (int) ($positiveData->count ?? 0),
                    'percentage' => $total > 0 ? round((($positiveData->count ?? 0) / $total) * 100, 2) : 0,
                    'avg_confidence' => round((float) ($positiveData->avg_confidence ?? 0), 2),
                ],
                'negative' => [
                    'count' => (int) ($negativeData->count ?? 0),
                    'percentage' => $total > 0 ? round((($negativeData->count ?? 0) / $total) * 100, 2) : 0,
                    'avg_confidence' => round((float) ($negativeData->avg_confidence ?? 0), 2),
                ],
                'neutral' => [
                    'count' => (int) ($neutralData->count ?? 0),
                    'percentage' => $total > 0 ? round((($neutralData->count ?? 0) / $total) * 100, 2) : 0,
                    'avg_confidence' => round((float) ($neutralData->avg_confidence ?? 0), 2),
                ],
                'total' => $total,
            ];
        });
    }

    /**
     * Get top themes with trends
     * 
     * @param Workspace $workspace
     * @param int $limit
     * @param int $days
     * @return array
     */
    public function getTopThemesWithTrends(Workspace $workspace, int $limit = 10, int $days = 30): array
    {
        $cacheKey = "analytics:themes:trends:{$workspace->id}:{$limit}:{$days}";

        return Cache::remember($cacheKey, self::CACHE_TTL, function () use ($workspace, $limit, $days) {
            $startDate = now()->subDays($days);

            // Get top themes
            $themes = Theme::where('workspace_id', $workspace->id)
                ->where('item_count', '>', 0)
                ->orderByDesc('item_count')
                ->limit($limit)
                ->get();

            // Get trend data for each theme
            $themesWithTrends = $themes->map(function ($theme) use ($workspace, $startDate, $days) {
                $recentCount = DB::table('feedback_item_theme')
                    ->join('feedback_items', 'feedback_item_theme.feedback_item_id', '=', 'feedback_items.id')
                    ->where('feedback_item_theme.theme_id', $theme->id)
                    ->where('feedback_items.workspace_id', $workspace->id)
                    ->where('feedback_items.created_at', '>=', $startDate)
                    ->count();

                $previousPeriodCount = DB::table('feedback_item_theme')
                    ->join('feedback_items', 'feedback_item_theme.feedback_item_id', '=', 'feedback_items.id')
                    ->where('feedback_item_theme.theme_id', $theme->id)
                    ->where('feedback_items.workspace_id', $workspace->id)
                    ->whereBetween('feedback_items.created_at', [
                        $startDate->copy()->subDays($days),
                        $startDate
                    ])
                    ->count();

                $trend = $previousPeriodCount > 0 
                    ? round((($recentCount - $previousPeriodCount) / $previousPeriodCount) * 100, 1)
                    : ($recentCount > 0 ? 100 : 0);

                return [
                    'id' => $theme->id,
                    'name' => $theme->name,
                    'total_count' => $theme->item_count,
                    'recent_count' => $recentCount,
                    'trend' => $trend,
                    'trend_direction' => $trend > 0 ? 'up' : ($trend < 0 ? 'down' : 'stable'),
                ];
            });

            return $themesWithTrends->toArray();
        });
    }

    /**
     * Get hourly distribution (when feedback is submitted)
     * 
     * @param Workspace $workspace
     * @param int $days
     * @return array
     */
    public function getHourlyDistribution(Workspace $workspace, int $days = 30): array
    {
        $cacheKey = "analytics:hourly:{$workspace->id}:{$days}";

        return Cache::remember($cacheKey, self::CACHE_TTL, function () use ($workspace, $days) {
            $startDate = now()->subDays($days);

            $hourly = FeedbackItem::where('workspace_id', $workspace->id)
                ->where('created_at', '>=', $startDate)
                ->select(
                    DB::raw('HOUR(created_at) as hour'),
                    DB::raw('COUNT(*) as count')
                )
                ->groupBy(DB::raw('HOUR(created_at)'))
                ->orderBy('hour')
                ->get();

            // Fill in missing hours with 0
            $result = [];
            for ($i = 0; $i < 24; $i++) {
                $hourData = $hourly->firstWhere('hour', $i);
                $result[] = [
                    'hour' => $i,
                    'label' => sprintf('%02d:00', $i),
                    'count' => $hourData ? (int) $hourData->count : 0,
                ];
            }

            return $result;
        });
    }

    /**
     * Get upload activity trends
     * 
     * @param Workspace $workspace
     * @param int $days
     * @return array
     */
    public function getUploadActivity(Workspace $workspace, int $days = 30): array
    {
        $cacheKey = "analytics:uploads:{$workspace->id}:{$days}";

        return Cache::remember($cacheKey, self::CACHE_TTL, function () use ($workspace, $days) {
            $startDate = now()->subDays($days);

            $uploads = CsvUpload::where('workspace_id', $workspace->id)
                ->where('created_at', '>=', $startDate)
                ->select(
                    DB::raw("DATE(created_at) as date"),
                    DB::raw("COUNT(*) as upload_count"),
                    DB::raw("SUM(total_rows) as total_rows"),
                    DB::raw("SUM(processed_rows) as processed_rows"),
                    DB::raw("SUM(failed_rows) as failed_rows")
                )
                ->groupBy(DB::raw("DATE(created_at)"))
                ->orderBy('date', 'asc')
                ->get();

            return $uploads->map(function ($upload) {
                return [
                    'date' => $upload->date,
                    'upload_count' => (int) $upload->upload_count,
                    'total_rows' => (int) $upload->total_rows,
                    'processed_rows' => (int) $upload->processed_rows,
                    'failed_rows' => (int) $upload->failed_rows,
                    'success_rate' => $upload->total_rows > 0 
                        ? round(($upload->processed_rows / $upload->total_rows) * 100, 2)
                        : 0,
                ];
            })->values()->toArray();
        });
    }

    /**
     * Get performance metrics
     * 
     * @param Workspace $workspace
     * @param int $days
     * @return array
     */
    public function getPerformanceMetrics(Workspace $workspace, int $days = 30): array
    {
        $cacheKey = "analytics:performance:{$workspace->id}:{$days}";

        return Cache::remember($cacheKey, self::CACHE_TTL, function () use ($workspace, $days) {
            $startDate = now()->subDays($days);

            $metrics = FeedbackItem::where('workspace_id', $workspace->id)
                ->where('created_at', '>=', $startDate)
                ->select(
                    DB::raw('AVG(sentiment_confidence) as avg_confidence'),
                    DB::raw('MIN(sentiment_confidence) as min_confidence'),
                    DB::raw('MAX(sentiment_confidence) as max_confidence'),
                    DB::raw('COUNT(*) as total_items'),
                    DB::raw('SUM(CASE WHEN status = "processed" THEN 1 ELSE 0 END) as processed_count'),
                    DB::raw('SUM(CASE WHEN status = "failed" THEN 1 ELSE 0 END) as failed_count')
                )
                ->first();

            $total = (int) $metrics->total_items;
            $processed = (int) $metrics->processed_count;
            $failed = (int) $metrics->failed_count;

            return [
                'avg_confidence' => round((float) ($metrics->avg_confidence ?? 0), 3),
                'min_confidence' => round((float) ($metrics->min_confidence ?? 0), 3),
                'max_confidence' => round((float) ($metrics->max_confidence ?? 0), 3),
                'total_items' => $total,
                'processed_count' => $processed,
                'failed_count' => $failed,
                'processing_rate' => $total > 0 ? round(($processed / $total) * 100, 2) : 0,
                'failure_rate' => $total > 0 ? round(($failed / $total) * 100, 2) : 0,
            ];
        });
    }

    /**
     * Invalidate analytics cache for workspace
     */
    public function invalidateCache(int $workspaceId): void
    {
        $patterns = [
            "analytics:volume:{$workspaceId}:*",
            "analytics:sources:{$workspaceId}:*",
            "analytics:sentiment:{$workspaceId}:*",
            "analytics:themes:trends:{$workspaceId}:*",
            "analytics:hourly:{$workspaceId}:*",
            "analytics:uploads:{$workspaceId}:*",
            "analytics:performance:{$workspaceId}:*",
        ];

        foreach ($patterns as $pattern) {
            // Note: Cache::forget with wildcards may not work in all drivers
            // In production, use cache tags if available
            Cache::forget($pattern);
        }
    }

    /**
     * Group daily data by week
     */
    private function groupByWeek($dailyData): array
    {
        $grouped = [];

        foreach ($dailyData as $item) {
            $date = Carbon::parse($item->date);
            $weekStart = $date->copy()->startOfWeek()->format('Y-m-d');
            $weekLabel = $date->copy()->startOfWeek()->format('M j') . ' - ' . $date->copy()->endOfWeek()->format('M j, Y');

            if (!isset($grouped[$weekStart])) {
                $grouped[$weekStart] = [
                    'period' => $weekLabel,
                    'date' => $weekStart,
                    'total' => 0,
                    'positive' => 0,
                    'negative' => 0,
                    'neutral' => 0,
                ];
            }

            $grouped[$weekStart]['total'] += (int) $item->total;
            $grouped[$weekStart]['positive'] += (int) $item->positive;
            $grouped[$weekStart]['negative'] += (int) $item->negative;
            $grouped[$weekStart]['neutral'] += (int) $item->neutral;
        }

        return array_values($grouped);
    }

    /**
     * Group daily data by month
     */
    private function groupByMonth($dailyData): array
    {
        $grouped = [];

        foreach ($dailyData as $item) {
            $date = Carbon::parse($item->date);
            $monthKey = $date->format('Y-m');
            $monthLabel = $date->format('F Y');

            if (!isset($grouped[$monthKey])) {
                $grouped[$monthKey] = [
                    'period' => $monthLabel,
                    'date' => $monthKey,
                    'total' => 0,
                    'positive' => 0,
                    'negative' => 0,
                    'neutral' => 0,
                ];
            }

            $grouped[$monthKey]['total'] += (int) $item->total;
            $grouped[$monthKey]['positive'] += (int) $item->positive;
            $grouped[$monthKey]['negative'] += (int) $item->negative;
            $grouped[$monthKey]['neutral'] += (int) $item->neutral;
        }

        return array_values($grouped);
    }
}
