<?php

namespace App\Services;

use App\Models\Workspace;
use App\Models\FeedbackItem;
use App\Models\Theme;
use App\Models\CsvUpload;
use App\Jobs\WarmDashboardCache;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Carbon\Carbon;

/**
 * Dashboard data aggregation service with intelligent caching
 *
 * Key Performance Strategies:
 * 1. Multi-level caching (workspace-specific, time-based, event-driven)
 * 2. Query optimization with eager loading and indexes
 * 3. Progressive loading for expensive operations
 * 4. Cache warming for frequently accessed data
 */
class DashboardService
{
    private const CACHE_TTL = 300; // 5 Minutes
    private const CACHE_VERSION_PREFIX = "dashboard:workspace:version:";
    private const CACHE_DATA_PREFIX = "dashboard:workspace:data:";

    /**
     * Get comprehensive dashboard data for a workspace
     * Use multi-level caching strategy
     */
    public function getDashboardData(
        int $workspaceId,
        bool $forceRefresh = false,
    ): array {
        $currentVersion = $this->getCacheVersion($workspaceId);
        $cacheKey =
            self::CACHE_DATA_PREFIX .
            $workspaceId .
            ":full:v" .
            $currentVersion;

        // Return cached data if available and not forcing refresh
        if (!$forceRefresh && Cache::has($cacheKey)) {
            $cached = Cache::get($cacheKey);

            Cache::increment(
                "dashboard:metrics:" . $workspaceId . ":stale_hits",
            );

            // Verify version hasn't changed while we were reading
            if ($this->getCacheVersion($workspaceId) === $currentVersion) {
                // Use stale-while-revalidate pattern
                $this->warmCacheInBackground($workspaceId);

                return array_merge($cached, [
                    "cache_info" => [
                        "version" => $currentVersion,
                        "hit" => true,
                        "type" => "versioned",
                    ],
                ]);
            }
        }

        // Check if another request is already generating data (cache stampede protection)
        $generationLock = Cache::lock($cacheKey . ":generating", 30);

        if (!$generationLock->get()) {
            // Another request is generating, wait and retry
            usleep(100000); // 100ms
            return $this->getDashboardData($workspaceId, $forceRefresh);
        }

        try {
            // Generate fresh data
            $data = $this->generateDashboardData($workspaceId);

            // Store with current version
            Cache::put($cacheKey, $data, self::CACHE_TTL);

            // Also store partial data with version
            $this->cachePartialData($workspaceId, $data, $currentVersion);

            return array_merge($data, [
                "cache_info" => [
                    "version" => $currentVersion,
                    "hit" => false,
                    "type" => "fresh",
                ],
            ]);
        } catch (\Exception $e) {
            Log::error("Dashboard data generation failed", [
                "workspace_id" => $workspaceId,
                "error" => $e->getMessage(),
                "trace" => $e->getTraceAsString(),
            ]);

            // Return stale cache if available, otherwise empty
            if (Cache::has($cacheKey)) {
                return Cache::get($cacheKey);
            }

            return [
                "summary" => [],
                "sentiment_trend" => [],
                "top_themes" => [],
                "recent_activity" => [],
                "quota_usage" => [],
                "generated_at" => now()->toISOString(),
                "cache_hit" => false,
            ];
        } finally {
            $generationLock->release();
        }
    }

    /**
     * Generate complete dashboard data from scratch
     */
    private function generateDashboardData(int $workspaceId): array
    {
        $workspace = Workspace::findOrFail($workspaceId);

        // Use database transactions for consistent snapshot
        return DB::transaction(function () use ($workspace) {
            $now = now();
            $thirtyDaysAgo = $now->copy()->subDays(30);

            return [
                "summary" => $this->getSummaryStats($workspace),
                "sentiment_trend" => $this->getSentimentTrend(
                    $workspace,
                    $thirtyDaysAgo,
                    $now,
                ),
                "top_themes" => $this->getTopThemes($workspace, 10),
                "recent_activity" => $this->getRecentActivity($workspace, 20),
                "quota_usage" => $this->getQuotaUsage($workspace),
                "generated_at" => $now->toISOString(),
                "cache_hit" => false,
            ];
        });
    }

    /**
     * Get summary statistics (optimized for frequent access)
     */
    public function getSummaryStats(Workspace $workspace): array
    {
        $version = $this->getCacheVersion($workspace->id);
        $cacheKey =
            self::CACHE_DATA_PREFIX . $workspace->id . ":summary:v" . $version;

        return Cache::tags(["workspace:" . $workspace->id])->remember(
            $cacheKey,
            self::CACHE_TTL,
            function () use ($workspace) {
                $totalItems = FeedbackItem::where(
                    "workspace_id",
                    $workspace->id,
                )->count();

                // Use a single query for all sentiment counts (exclude NULL sentiments)
                $sentimentCounts = FeedbackItem::where(
                    "workspace_id",
                    $workspace->id,
                )
                    ->whereNotNull("sentiment")
                    ->select("sentiment", DB::raw("count(*) as count"))
                    ->groupBy("sentiment")
                    ->pluck("count", "sentiment")
                    ->toArray();

                $todayItems = FeedbackItem::where(
                    "workspace_id",
                    $workspace->id,
                )
                    ->whereDate("created_at", today())
                    ->count();

                $uniqueThemes = Theme::where("workspace_id", $workspace->id)
                    ->where("item_count", ">", 0)
                    ->count();

                // Calculate percentages
                $positive = $sentimentCounts["positive"] ?? 0;
                $negative = $sentimentCounts["negative"] ?? 0;
                $neutral = $sentimentCounts["neutral"] ?? 0;

                $totalSentiment = $positive + $negative + $neutral;

                return [
                    "total_feedback" => $totalItems,
                    "today_feedback" => $todayItems,
                    "unique_themes" => $uniqueThemes,
                    "sentiment_distribution" =>
                        $totalSentiment > 0
                            ? [
                                "positive" => round(
                                    ($positive / $totalSentiment) * 100,
                                    1,
                                ),
                                "negative" => round(
                                    ($negative / $totalSentiment) * 100,
                                    1,
                                ),
                                "neutral" => round(
                                    ($neutral / $totalSentiment) * 100,
                                    1,
                                ),
                            ]
                            : [
                                "positive" => 0,
                                "negative" => 0,
                                "neutral" => 0,
                            ],
                ];
            },
        );
    }

    /**
     * Get sentiment trend
     */
    public function getSentimentTrend(
        Workspace $workspace,
        Carbon $startDate,
        Carbon $endDate,
    ): array {
        $version = $this->getCacheVersion($workspace->id);
        $cacheKey =
            self::CACHE_DATA_PREFIX .
            $workspace->id .
            ":trend:" .
            $startDate->format("Y-m-d") .
            ":v" .
            $version;

        return Cache::tags(["workspace:" . $workspace->id])->remember(
            $cacheKey,
            self::CACHE_TTL,
            function () use ($workspace, $startDate, $endDate) {
                // Generate date range for the last 30 days
                $dates = [];
                $current = $startDate->copy();

                while ($current <= $endDate) {
                    $dates[$current->format("Y-m-d")] = [
                        "positive" => 0,
                        "negative" => 0,
                        "neutral" => 0,
                        "total" => 0,
                    ];
                    $current->addDay();
                }

                // Query sentiment data grouped by day (exclude NULL sentiments)
                $trendData = FeedbackItem::where("workspace_id", $workspace->id)
                    ->whereBetween("created_at", [$startDate, $endDate])
                    ->whereNotNull("sentiment")
                    ->select([
                        DB::raw("DATE(created_at) as date"),
                        "sentiment",
                        DB::raw("COUNT(*) as count"),
                    ])
                    ->groupBy("date", "sentiment")
                    ->orderBy("date")
                    ->get();

                // Fill in the data
                foreach ($trendData as $row) {
                    $date = Carbon::parse($row->date)->format("Y-m-d");
                    
                    // Convert enum to string value for array key
                    $sentimentValue = $row->sentiment instanceof \App\Enums\FeedbackSentiment 
                        ? $row->sentiment->value 
                        : (string) $row->sentiment;

                    if (isset($dates[$date]) && isset($dates[$date][$sentimentValue])) {
                        $dates[$date][$sentimentValue] = (int) $row->count;
                        $dates[$date]["total"] += (int) $row->count;
                    }
                }

                // Format for frontend charts
                $formatted = [];
                foreach ($dates as $date => $counts) {
                    $formatted[] = [
                        "date" => $date,
                        "positive" => $counts["positive"],
                        "negative" => $counts["negative"],
                        "neutral" => $counts["neutral"],
                        "total" => $counts["total"],
                    ];
                }

                return $formatted;
            },
        );
    }

    /**
     * Get top themes by item count
     */
    public function getTopThemes(Workspace $workspace, int $limit = 10): array
    {
        $version = $this->getCacheVersion($workspace->id);
        $cacheKey =
            self::CACHE_DATA_PREFIX .
            $workspace->id .
            ":themes:" .
            $limit .
            ":v" .
            $version;

        return Cache::tags(["workspace:" . $workspace->id])->remember(
            $cacheKey,
            self::CACHE_TTL,
            function () use ($workspace, $limit) {
                return Theme::where("workspace_id", $workspace->id)
                    ->where("item_count", ">", 0)
                    ->orderBy("item_count", "desc")
                    ->limit($limit)
                    ->get([
                        "id",
                        "name",
                        "keywords",
                        "item_count",
                        "sentiment_distribution",
                        "last_processed_at",
                    ])
                    ->map(function ($theme) {
                        // sentiment_distribution is already cast as array in Theme model
                        $sentiment = is_array($theme->sentiment_distribution) 
                            ? $theme->sentiment_distribution 
                            : (json_decode($theme->sentiment_distribution, true) ?? ['positive' => 0, 'neutral' => 0, 'negative' => 0]);
                        
                        // keywords is already cast as array in Theme model
                        $keywords = is_array($theme->keywords)
                            ? $theme->keywords
                            : (json_decode($theme->keywords, true) ?? []);
                        
                        $total = array_sum($sentiment);

                        return [
                            "id" => $theme->id,
                            "name" => $theme->name,
                            "keywords" => $keywords,
                            "item_count" => $theme->item_count,
                            "sentiment_percentages" =>
                                $total > 0
                                    ? [
                                        "positive" => round(
                                            ($sentiment["positive"] / $total) *
                                                100,
                                        ),
                                        "negative" => round(
                                            ($sentiment["negative"] / $total) *
                                                100,
                                        ),
                                        "neutral" => round(
                                            ($sentiment["neutral"] / $total) *
                                                100,
                                        ),
                                    ]
                                    : [
                                        "positive" => 0,
                                        "negative" => 0,
                                        "neutral" => 0,
                                    ],
                            "last_updated" => $theme->last_processed_at ? $theme->last_processed_at->toISOString() : now()->toISOString(),
                        ];
                    })
                    ->toArray();
            },
        );
    }

    /**
     * Get recent activity (uploads, processing jobs, etc.)
     */
    public function getRecentActivity(
        Workspace $workspace,
        int $limit = 20,
    ): array {
        $version = $this->getCacheVersion($workspace->id);
        $cacheKey =
            self::CACHE_DATA_PREFIX .
            $workspace->id .
            ":activity:" .
            $limit .
            ":v" .
            $version;

        // 1 Minute Cache for recent activities
        return Cache::tags(["workspace:" . $workspace->id])->remember(
            $cacheKey,
            60,
            function () use ($workspace, $limit) {
                $uploads = CsvUpload::where("workspace_id", $workspace->id)
                    ->with([
                        "feedbackItems" => function ($query) {
                            $query->limit(3);
                        },
                    ])
                    ->orderBy("created_at", "desc")
                    ->limit($limit)
                    ->get();

                $feedbackItems = FeedbackItem::where(
                    "workspace_id",
                    $workspace->id,
                )
                    ->with(["themes", "csvUpload"])
                    ->orderBy("created_at", "desc")
                    ->limit($limit)
                    ->get()
                    ->map(function ($item) {
                        return [
                            "id" => $item->id,
                            "text_preview" =>
                                substr($item->text, 0, 100) .
                                (strlen($item->text) > 100 ? "..." : ""),
                            "sentiment" => $item->sentiment,
                            "themes" => $item->themes->pluck("name")->toArray(),
                            "upload_name" =>
                                $item->csvUpload->fileName ?? "Unknown",
                            "created_at" => $item->created_at->toISOString(),
                        ];
                    });

                return [
                    "recent_uploads" => $uploads->map(function ($upload) {
                        return [
                            "id" => $upload->id,
                            "filename" => $upload->fileName,
                            "status" => $upload->status,
                            "item_count" => $upload->feedbackItems->count(),
                            "processed_at" => $upload->processed_at?->toISOString(),
                            "created_at" => $upload->created_at->toISOString(),
                        ];
                    }),
                    "recent_feedback" => $feedbackItems,
                ];
            },
        );
    }

    /**
     * Get quota usage information
     * Now uses the smart quota system aligned with Paddle billing
     */
    public function getQuotaUsage(Workspace $workspace): array
    {
        // Use the workspace's quota summary which is aligned with Paddle billing
        return $workspace->getQuotaSummary();
    }

    /**
     * Cache partial data for faster individual endpoint responses
     */
    private function cachePartialData(
        int $workspaceId,
        array $fullData,
        int $version,
    ): void {
        // Cache summary stats
        Cache::tags(["workspace:" . $workspaceId])->put(
            self::CACHE_DATA_PREFIX . $workspaceId . ":summary:v" . $version,
            $fullData["summary"],
            self::CACHE_TTL,
        );

        // Cache top themes
        Cache::tags(["workspace:" . $workspaceId])->put(
            self::CACHE_DATA_PREFIX . $workspaceId . ":themes:10:v" . $version,
            $fullData["top_themes"],
            self::CACHE_TTL,
        );
    }

    /**
     * Warm cache in background for critical data
     */
    private function warmCacheInBackground(int $workspaceId): void
    {
        WarmDashboardCache::dispatch($workspaceId)->delay(
            now()->addSeconds(30),
        );
    }

    /**
     * Invalidate all dashboard cache for a workspace
     * This is for when new data arrives
     */
    public function invalidateCache(int $workspaceId): void
    {
        $oldVersion = $this->getCacheVersion($workspaceId);
        $newVersion = $this->incrementCacheVersion($workspaceId);

        // Schedule cleanup of old versioned cache entries after 1 hour
        $this->scheduleOldCacheCleanup($workspaceId, $oldVersion);

        Log::info("Dashboard cache invalidation with versioning", [
            "workspace_id" => $workspaceId,
            "old_version" => $oldVersion,
            "new_version" => $newVersion,
            "timestamp" => now()->toISOString(),
        ]);
    }

    /**
     * Get cache statistics for monitoring
     */
    public function getCacheStats(int $workspaceId): array
    {
        $keys = [
            "full" => self::CACHE_DATA_PREFIX . $workspaceId . ":full",
            "summary" => self::CACHE_DATA_PREFIX . $workspaceId . ":summary",
            "themes" => self::CACHE_DATA_PREFIX . $workspaceId . ":themes:10",
        ];

        $stats = [];
        foreach ($keys as $key => $cacheKey) {
            $stats[$key] = [
                "exists" => Cache::has($cacheKey),
            ];
        }

        if (config("cache.default") === "redis") {
            $redis = Cache::connection()->client();
            foreach ($keys as $key => $cacheKey) {
                $stats[$key]["ttl"] = $redis->ttl($cacheKey);
            }
        }

        return $stats;
    }

    /**
     * Get current cache version for workspace
     */
    private function getCacheVersion(int $workspaceId): int
    {
        return Cache::rememberForever(
            self::CACHE_VERSION_PREFIX . $workspaceId,
            fn() => 1,
        );
    }

    /**
     * Increment cache version for workspace
     */
    private function incrementCacheVersion(int $workspaceId): int
    {
        $versionKey = self::CACHE_VERSION_PREFIX . $workspaceId;

        // Use atomic increment to prevent race conditions
        return Cache::lock($versionKey . ":lock", 5)->block(3, function () use (
            $versionKey,
            $workspaceId,
        ) {
            $currentVersion = Cache::get($versionKey, 1);
            $newVersion = $currentVersion + 1;

            Cache::forever($versionKey, $newVersion);

            Log::info("Cache version incremented", [
                "workspace_id" => $workspaceId,
                "old_version" => $currentVersion,
                "new_version" => $newVersion,
            ]);

            return $newVersion;
        });
    }

    /**
     * Schedule cleanup of old cache entries
     */
    private function scheduleOldCacheCleanup(
        int $workspaceId,
        int $oldVersion,
    ): void {
        dispatch(function () use ($workspaceId, $oldVersion) {
            sleep(3600); // Wait 1 hour before cleaning old version

            $patterns = [
                self::CACHE_DATA_PREFIX . $workspaceId . ":*:v" . $oldVersion,
                self::CACHE_DATA_PREFIX . $workspaceId . ":*", // Clean old format if exists
            ];

            foreach ($patterns as $pattern) {
                if (config("cache.default") === "redis") {
                    $redis = Cache::connection()->client();
                    $keys = $redis->keys(config("cache.prefix") . $pattern);

                    if (!empty($keys)) {
                        $redis->del($keys);
                    }
                }
            }
        })->delay(now()->addHour());
    }

    /**
     * Get cache health and version information
     */
    public function getCacheHealth(int $workspaceId): array
    {
        $currentVersion = $this->getCacheVersion($workspaceId);

        $keys = [
            "full" =>
                self::CACHE_DATA_PREFIX .
                $workspaceId .
                ":full:v" .
                $currentVersion,
            "summary" =>
                self::CACHE_DATA_PREFIX .
                $workspaceId .
                ":summary:v" .
                $currentVersion,
            "themes" =>
                self::CACHE_DATA_PREFIX .
                $workspaceId .
                ":themes:10:v" .
                $currentVersion,
        ];

        $health = [];
        foreach ($keys as $type => $key) {
            $health[$type] = [
                "exists" => Cache::has($key),
                "version" => $currentVersion,
                "key" => $key,
            ];
        }

        // Check if any requests are using old versions
        $health["stale_requests"] = $this->detectStaleRequests($workspaceId);

        return $health;
    }

    /**
     * Detect if any requests are using stale cache versions
     */
    private function detectStaleRequests(int $workspaceId): int
    {
        return (int) Cache::get(
            "dashboard:metrics:" . $workspaceId . ":stale_hits",
            0,
        );
    }
}
