<?php

namespace App\Http\Controllers;

use App\Models\Workspace;
use App\Services\DashboardService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class DashboardController extends Controller
{
    private DashboardService $dashboardService;

    public function __construct(DashboardService $dashboardService)
    {
        $this->dashboardService = $dashboardService;
    }

    /**
     * Get complete dashboard data
     */
    public function index(Request $request)
    {
        $workspaceId = $this->getCurrentWorkspaceId($request);
        $forceRefresh = $request->boolean('force_refresh', false);

        $data = $this->dashboardService->getDashboardData($workspaceId, $forceRefresh);

        return response()->json([
            'data' => $data,
            'meta' => [
                'workspace_id' => $workspaceId,
                'cache_status' => $data['cache_hit'] ? 'hit' : 'miss',
                'response_time' => microtime(true) - LARAVEL_START,
            ]
        ]);
    }

    /**
     * Get only summary statistics (lightweight endpoint)
     */
    public function summary(Request $request)
    {
        $workspaceId = $this->getCurrentWorkspaceId($request);

        // For mobile devices or slow connections, return only essential data
        $data = $this->dashboardService->getSummaryStats(
            Workspace::findOrFail($workspaceId)
        );

        return response()->json([
            'data' => $data,
            'meta' => [
                'endpoint' => 'summary',
                'lightweight' => true,
            ],
        ]);
    }

    /**
     * Get sentiment trend data
     */
    public function sentimentTrend(Request $request)
    {
        $request->validate([
            'days' => 'integer|min:1|max:90',
            'interval' => 'in:day,week,month',
        ]);

        $workspaceId = $this->getCurrentWorkspaceId($request);
        $days = $request->input('days', 30);
        $interval = $request->input('interval', 'day');

        $workspace = Workspace::findOrFail($workspaceId);
        $endDate = now();
        $startDate = $endDate->copy()->subDays($days);

        $data = $this->dashboardService->getSentimentTrend($workspace, $startDate, $endDate);

        // Apply interval grouping if needed
        if ($interval !== 'day') {
            $data = $this->groupByInterval($data, $interval);
        }

        return response()->json([
            'data' => $data,
            'meta' => [
                'days' => $days,
                'interval' => $interval,
                'date_range' => [
                    'start' => $startDate->toISOString(),
                    'end' => $endDate->toISOString(),
                ],
            ],
        ]);
    }

    /**
     * Get top themes
     */
    public function themes(Request $request)
    {
        $request->validate([
            'limit' => 'integer|min:1|max:50',
        ]);
        
        $workspaceId = $this->getCurrentWorkspaceId($request);
        $limit = $request->input('limit', 10);
        
        $workspace = Workspace::findOrFail($workspaceId);
        $data = $this->dashboardService->getTopThemes($workspace, $limit);
        
        return response()->json([
            'data' => $data,
            'meta' => [
                'limit' => $limit,
                'total_themes' => count($data),
            ],
        ]);
    }
    
    /**
     * Get recent activity
     */
    public function activity(Request $request)
    {
        $workspaceId = $this->getCurrentWorkspaceId($request);
        
        $workspace = Workspace::findOrFail($workspaceId);
        $data = $this->dashboardService->getRecentActivity($workspace, 20);
        
        return response()->json([
            'data' => $data,
            'meta' => [
                'timestamp' => now()->toISOString(),
            ],
        ]);
    }
    
    /**
     * Get quota usage
     */
    public function quota(Request $request)
    {
        $workspaceId = $this->getCurrentWorkspaceId($request);
        
        $workspace = Workspace::findOrFail($workspaceId);
        $data = $this->dashboardService->getQuotaUsage($workspace);
        
        return response()->json([
            'data' => $data,
            'meta' => [
                'workspace_plan' => $workspace->plan ?? 'free',
                'billing_cycle' => 'monthly',
            ],
        ]);
    }
    
    /**
     * Force refresh dashboard cache
     * Requires admin permission
     */
    public function refreshCache(Workspace $workspace)
    {       
        $this->dashboardService->invalidateCache($workspace->id);
        
        return response()->json([
            'message' => 'Dashboard cache refreshed successfully',
            'meta' => [
                'workspace_id' => $workspace->id,
                'timestamp' => now()->toISOString(),
            ],
        ]);
    }
    
    /**
     * Get cache statistics (for debugging/monitoring)
     */
    public function cacheStats(Workspace $workspace)
    {
        $stats = $this->dashboardService->getCacheStats($workspace->id);
        
        return response()->json([
            'data' => $stats,
            'meta' => [
                'cache_driver' => config('cache.default'),
                'workspace_id' => $workspace->id,
            ],
        ]);
    }
    
    /**
     * Group trend data interval (week, month)
     */
    private function groupByInterval(array $dailyData, string $interval): array
    {
        if ($interval === 'day') {
            return $dailyData;
        }
        
        $grouped = [];
        $currentGroup = null;
        
        foreach ($dailyData as $day) {
            $date = \Carbon\Carbon::parse($day['date']);
            
            if ($interval === 'week') {
                $groupKey = $date->startOfWeek()->format('Y-m-d');
                $label = 'Week of ' . $date->startOfWeek()->format('M j');
            } else {
                $groupKey = $date->format('Y-m');
                $label = $date->format('F Y');
            }
            
            if (!isset($grouped[$groupKey])) {
                $grouped[$groupKey] = [
                    'period' => $label,
                    'positive' => 0,
                    'negative' => 0,
                    'neutral' => 0,
                    'total' => 0,
                    'start_date' => $day['date'],
                    'end_date' => $day['date'],
                ];
            }
            
            // Aggregate data
            $grouped[$groupKey]['positive'] += $day['positive'];
            $grouped[$groupKey]['negative'] += $day['negative'];
            $grouped[$groupKey]['neutral'] += $day['neutral'];
            $grouped[$groupKey]['total'] += $day['total'];
        }
        
        return array_values($grouped);
    }
    
    /**
     * Get current workspace id from request or user context
     */
    private function getCurrentWorkspaceId(Request $request): int
    {
        // Check for workspace_id in query paramaters
        if ($request->has('workspace_id')) {
            $workspaceId = $request->input('workspace_id');
            
            // Verify user has access to this workspace
            /** @var \App\Models\User $user */
            $user = Auth::user();
            if (! $user->workspaces()->where('id', $workspaceId)->exists()) {
                abort(403, 'You do not have access to this workspace');
            }
            
            return $workspaceId;
        }
        
        // Fallback to user's current workspace
        $user = Auth::user();
        $currentWorkspace = $user->currentWorkspace;
        
        if (!$currentWorkspace) {
            abort(400, 'No workspace selected. Please select a workspace first.');
        }
        
        return $currentWorkspace->id;
    }
    
    /**
     * Check if user can refresh cache
     */
    private function canRefreshCache($user, int $workspaceId): bool
    {
        // Admin users can always refresh cache
        if ($user->hasRole('admin')) {
            return true;
        }
        
        // Workspace owners can refresh their own workspace cache
        $workspace = $user->workspaces()->where('id', $workspaceId)->first();
        return $workspace && $workspace->pivot->role === 'owner';
    }
    
    /**
     * Get cache health information
     */
    public function cacheHealth(Workspace $workspace)
    {
        $health = $this->dashboardService->getCacheHealth($workspace->id);
        
        return response()->json([
            'data' => $health,
            'meta' => [
                'workspace_id' => $workspace->id,
                'cache_driver' => config('cache.default'),
                'timestamp' => now()->toISOString(),
            ]
        ]);
    }
}
