<?php

namespace App\Services;

use App\Models\Workspace;
use App\Models\FeedbackItem;
use App\Models\Theme;
use App\Models\CsvUpload;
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
     private const CACHE_PREFIX = 'dashboard:workspace:';
     
     /**
      * Get comprehensive dashboard data for a workspace
      * Use multi-level caching strategy
      */
    public function getDashboardData(int $workspaceId, bool $forceRefresh = false): array
    {
        $cacheKey = self::CACHE_PREFIX . $workspaceId . ':full';
        
        // Return cached data if available and not forcing refresh
        if (!$forceRefresh && Cache::has($cacheKey)) {
            $cached = Cache::get($cacheKey);
            // Use stale-while-revalidate pattern for critical data
            $this->warmCacheInBackground($workspaceId);
            
            return $cached;
        }
        
        // Generate fresh data
        $data = $this->generateDashboardData($workspaceId);
        
        // Store in cache with TTL
        Cache::put($cacheKey, $data, self::CACHE_TTL);
        
        // Also store for faster partial retrievals
        $this->cachePartialData($workspaceId, $data);
        
        return $data;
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
                'summary' => $this->getSummaryStats($workspace),
                'sentiment_trend' => $this->getSentimentTrend($workspace, $thirtyDaysAgo, $now),
                'top_themes' => $this->getTopThemes($workspace, 10),
                'recent_activity' => $this->getRecentActivity($workspace, 20),
                'quota_usage' => $this->getQuotaUsage($workspace),
                'generated_at' => $now->toISOString(),
                'cache_hit' => false,
             ];
         });
    }
     
     /**
      * Get summary statistics (optimized for frequent access)
      */
    public function getSummaryStats(Workspace $workspace): array
    {
         $cacheKey = self::CACHE_PREFIX . $workspace->id . ':summary';
         
         return Cache::tags(['workspace:' . $workspace->id])
            ->remember($cacheKey, self::CACHE_TTL, function () use ($workspace) {
                $totalItems = FeedbackItem::where('workspace_id', $workspace->id)->count();
                
                // Use a single query for all sentiment counts
                $sentimentCounts = FeedbackItem::where('workspace_id', $workspace->id)
                    ->select('sentiment', DB::raw('count(*) as count'))
                    ->groupBy('sentiment')
                    ->pluck('count', 'sentiment')
                    ->toArray();
                    
                $todayItems = FeedbackItem::where('workspace_id', $workspace->id)
                    ->whereDate('created_at', today())
                    ->count();
                    
                $uniqueThemes = Theme::where('workspace_id', $workspace->id)
                    ->where('item_count', '>', 0)
                    ->count();
                    
                // Calculate percentages
                $positive = $sentimentCounts['positive'] ?? 0;
                $negative = $sentimentCounts['negative'] ?? 0;
                $neutral = $sentimentCounts['neutral'] ?? 0;
                
                $totalSentiment = $positive + $negative + $neutral;
                
                return [
                    'total_feedback' => $totalItems,
                    'today_feedback' => $todayItems,
                    'unique_themes' => $uniqueThemes,
                    'sentiment_distribution' => [
                        $totalSentiment > 0 ? [
                            'positive' => round(($positive / $totalSentiment) * 100, 1),
                            'negative' => round(($negative / $totalSentiment) * 100, 1),
                            'neutral' => round(($neutral / $totalSentiment) * 100, 1),
                        ] : [
                            'positive' => 0,
                            'negative' => 0,
                            'neutral' => 0,
                        ],
                    ],
                ];
            });
    }
     
    /**
     * Get sentiment trend
     */
    public function getSentimentTrend(Workspace $workspace, Carbon $startDate, Carbon $endDate): array
    {
        $cacheKey = self::CACHE_PREFIX . $workspace->id . ':trend:' . $startDate->format('Y-m-d');
        
        return Cache::tags(['workspace:' . $workspace->id])
            ->remember($cacheKey, self::CACHE_TTL, function () use ($workspace, $startDate, $endDate) {
                // Generate date range for the last 30 days
                $dates = [];
                $current = $startDate->copy();
                
                while ($current <= $endDate) {
                    $dates[$current->format('Y-m-d')] = [
                        'positive' => 0,
                        'negative' => 0,
                        'neutral' => 0,
                        'total' => 0,
                    ];
                    $current->addDay();
                }
                
                // Query sentiment data grouped by day
                $trendData = FeedbackItem::where('workspace_id', $workspace->id)
                    ->whereBetween('created_at', [$startDate, $endDate])
                    ->select([
                        DB::raw('DATE(created_at) as date'),
                        'sentiment',
                        DB::raw('COUNT(*) as count'),
                    ])
                    ->groupBy('date', 'sentiment')
                    ->orderBy('date')
                    ->get();
                    
                // Fill in the data
                foreach ($trendData as $row) {
                    $date = Carbon::parse($row->date)->format('Y-m-d');
                    
                    if (isset($dates[$date])) {
                        $dates[$date][$row->sentiment] = (int) $row->count;
                        $dates[$date]['total'] += (int) $row->count;
                    }
                }
                
                // Format for frontend charts
                $formatted = [];
                foreach ($dates as $date => $counts) {
                    $formatted[] = [
                        'date' => $date,
                        'positive' => $counts['positive'],
                        'negative' => $counts['negative'],
                        'neutral' => $counts['neutral'],
                        'total' => $counts['total'],
                    ];
                }
                
                return $formatted;
            });
    }
    
    /**
     * Get top themes by item count
     */
    public function getTopThemes(Workspace $workspace, int $limit = 10): array
    {
        $cacheKey = self::CACHE_PREFIX . $workspace->id . ':themes:' . $limit;
        
        return Cache::tags(['workspace:' . $workspace->id])
            ->remember($cacheKey, self::CACHE_TTL, function () use ($workspace, $limit) {
                return Theme::where('workspace_id', $workspace->id)
                    ->where('item_count', '>', 0)
                    ->orderBy('item_count', 'desc')
                    ->limit($limit)
                    ->get(['id', 'name', 'keywords', 'item_count', 'sentiment_distribution', 'last_processed_at'])
                    ->map(function ($theme) {
                        $sentiment = json_decode($theme->sentiment_distribution, true);
                        $total = array_sum($sentiment);
                        
                        return [
                            'id' => $theme->id,
                            'name' => $theme->name,
                            'keywords' => json_decode($theme->keywords, true),
                            'item_count' => $theme->item_count,
                            'sentiment_percentages' => $total > 0 ? [
                                'positive' => round(($sentiment['positive'] / $total) * 100),
                                'negative' => round(($sentiment['negative'] / $total) * 100),
                                'neutral' => round(($sentiment['neutral'] / $total) * 100),
                            ] : [
                                'positive' => 0,
                                'negative' => 0,
                                'neutral' => 0,
                            ],
                            'last_updated' => $theme->last_processed_at->toISOString(),
                        ];
                    })
                    ->toArray();
            });
    }
    
    /**
     * Get recent activity (uploads, processing jobs, etc.)
     */
    public function getRecentActivity(Workspace $workspace, int $limit = 20): array
    {
        $cacheKey = self::CACHE_PREFIX . $workspace->id . ':activity:' . $limit;
        
        // 1 Minute Cache for recent activities
        return Cache::tags(['workspace:' . $workspace->id])
            ->remember($cacheKey, 60, function () use ($workspace, $limit) {
                $uploads = CsvUpload::where('workspace_id', $workspace->id)
                    ->with(['feedbackItems' => function ($query) {
                        $query->limit(3);
                    }])
                    ->orderBy('created_at', 'desc')
                    ->limit($limit)
                    ->get();
                    
                $feedbackItems = FeedbackItem::where('workspace_id', $workspace->id)
                    ->with(['themes', 'csvUpload'])
                    ->orderBy('created_at', 'desc')
                    ->limit($limit)
                    ->get()
                    ->map(function ($item) {
                        return [
                            'id' => $item->id,
                            'text_preview' => substr($item->text, 0, 100) . (strlen($item->text)) > 100 ? '...' : '',
                            'sentiment' => $item->sentiment,
                            'themes' => $item->themes->pluck('name')->toArray(),
                            'upload_name' => $item->csvUpload->fileName ?? 'Unknown',
                            'created_at' => $item->created_at->toISOString()
                        ];
                    });
                    
                return [
                    'recent_uploads' => $uploads->map(function ($upload) {
                        return [
                            'id' => $upload->id,
                            'filename' => $upload->fileName,
                            'status' => $upload->status,
                            'item_count' => $upload->feedbackItems->count(),
                            'processed_at' => $upload->processed_at?->toISOString(),
                            'created_at' => $upload->created_at->toISOString(),
                        ];
                    }),
                    'recent_feedback' => $feedbackItems,
                ];
            });
    }
    
    /**
     * Get quota usage information
     */
    public function getQuotaUsage(Workspace $workspace): array
    {
        // TODO: Integrate with billing system
        $totalItems = FeedbackItem::where('workspace_id', $workspace->id)->count();
        $thisMonthItems = FeedbackItem::where('workspace_id', $workspace->id)
            ->whereMonth('created_at', now()->month)
            ->whereYear('created_at', now()->year)
            ->count();
            
        $planQuota = $workspace->plan_quota ?? 100;
        
        return [
            'used_this_month' => $thisMonthItems,
            'total_used' => $totalItems,
            'plan_quota' => $planQuota,
            'percentage_used' => $planQuota > 0 ? round(($thisMonthItems / $planQuota) * 100, 1): 0,
            'remaining' => max(0, $planQuota - $thisMonthItems),
        ];
    }
    
    /**
     * Cache partial data for faster individual endpoint responses
     */
    private function cachePartialData(int $workspaceId, array $fullData): void
    {
        // Cache summary stats
        Cache::put(
            self::CACHE_PREFIX . $workspaceId . ':summary',
            $fullData['summary'],
            self::CACHE_TTL
        );
        
        // Cache top themes
        Cache::put(
            self::CACHE_PREFIX . $workspaceId . ':themes:10',
            $fullData['top_themes'],
            self::CACHE_TTL
        );       
    }
    
    /**
     * Warm cache in background for critical data
     */
    private function warmCacheInBackground(int $workspaceId): void
    {
        $lockKey = "cache_warming:{$workspaceId}";
        
        if (Cache::has($lockKey)) {
            return;
        }
        
        Cache::put($lockKey, true, 60); // Lock for 60 seconds
        
        // Dispatch a job to refresh cache in background
        // This ensures next requests gets fresh data without block current request
        dispatch(function () use ($workspaceId, $lockKey) {
            try {
                // Refresh only the most critical data
                $workspace = Workspace::find($workspaceId);
                
                if ($workspace) {
                    $this->getSummaryStats($workspace);
                    $this->getTopThemes($workspace, 10);
                }
            } catch (\Exception $e) {
                // Log but don't fail
                Log::debug('Cache warming failed', [
                    'workspace_id' => $workspaceId
                ]);
            } finally {
                Cache::forget($lockKey);
            }
        })->delay(now()->addSeconds(30)); // Wait 30 seconds before warming
    }
    
    /**
     * Invalidate all dashboard cache for a workspace
     * This is for when new data arrives
     */
    public function invalidateCache(int $workspaceId): void
    {
        // Instantly deletes summary, themes, trends and anything else tagged
        Cache::tags(['workspace:' . $workspaceId])->flush();
        
        Log::info('Dashboard cache flushed via tags', [
            'workspace_id' => $workspaceId
        ]);
    }
    
    /**
     * Get cache statistics for monitoring
     */
    public function getCacheStats(int $workspaceId): array
    {
        $keys = [
            'full' => self::CACHE_PREFIX . $workspaceId . ':full',
            'summary' => self::CACHE_PREFIX . $workspaceId . ':summary',
            'themes' => self::CACHE_PREFIX . $workspaceId . ':themes:10',
        ];
        
        $stats = [];
        foreach ($keys as $key => $cacheKey) {
            $stats[$key] = [
                'exists' => Cache::has($cacheKey),
                'ttl' => Cache::has($cacheKey) ? Cache::get($cacheKey . ':ttl', 'unknown'): null,
            ];
        }
        
        return $stats;
    }
 }
