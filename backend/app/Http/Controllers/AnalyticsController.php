<?php

namespace App\Http\Controllers;

use App\Models\Workspace;
use App\Services\AnalyticsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;

class AnalyticsController extends Controller
{
    private AnalyticsService $analyticsService;

    public function __construct(AnalyticsService $analyticsService)
    {
        $this->analyticsService = $analyticsService;
    }

    /**
     * Get volume trends over time
     */
    public function volumeTrends(Request $request)
    {
        $request->validate([
            'days' => 'integer|min:1|max:365',
            'interval' => 'in:day,week,month',
        ]);

        $workspaceId = $this->getCurrentWorkspaceId($request);
        $workspace = Workspace::findOrFail($workspaceId);
        
        $days = $request->input('days', 30);
        $interval = $request->input('interval', 'day');

        $data = $this->analyticsService->getVolumeTrends($workspace, $days, $interval);

        return response()->json([
            'data' => $data,
            'meta' => [
                'days' => $days,
                'interval' => $interval,
                'workspace_id' => $workspaceId,
            ],
        ]);
    }

    /**
     * Get source distribution
     */
    public function sourceDistribution(Request $request)
    {
        $request->validate([
            'limit' => 'integer|min:1|max:50',
        ]);

        $workspaceId = $this->getCurrentWorkspaceId($request);
        $workspace = Workspace::findOrFail($workspaceId);
        
        $limit = $request->input('limit', 10);

        $data = $this->analyticsService->getSourceDistribution($workspace, $limit);

        return response()->json([
            'data' => $data,
            'meta' => [
                'limit' => $limit,
                'workspace_id' => $workspaceId,
            ],
        ]);
    }

    /**
     * Get sentiment distribution
     */
    public function sentimentDistribution(Request $request)
    {
        $request->validate([
            'days' => 'integer|min:1|max:365',
        ]);

        $workspaceId = $this->getCurrentWorkspaceId($request);
        $workspace = Workspace::findOrFail($workspaceId);
        
        $days = $request->input('days', 30);

        $data = $this->analyticsService->getSentimentDistribution($workspace, $days);

        return response()->json([
            'data' => $data,
            'meta' => [
                'days' => $days,
                'workspace_id' => $workspaceId,
            ],
        ]);
    }

    /**
     * Get top themes with trends
     */
    public function themesWithTrends(Request $request)
    {
        $request->validate([
            'limit' => 'integer|min:1|max:50',
            'days' => 'integer|min:1|max:365',
        ]);

        $workspaceId = $this->getCurrentWorkspaceId($request);
        $workspace = Workspace::findOrFail($workspaceId);
        
        $limit = $request->input('limit', 10);
        $days = $request->input('days', 30);

        $data = $this->analyticsService->getTopThemesWithTrends($workspace, $limit, $days);

        return response()->json([
            'data' => $data,
            'meta' => [
                'limit' => $limit,
                'days' => $days,
                'workspace_id' => $workspaceId,
            ],
        ]);
    }

    /**
     * Get hourly distribution
     */
    public function hourlyDistribution(Request $request)
    {
        $request->validate([
            'days' => 'integer|min:1|max:365',
        ]);

        $workspaceId = $this->getCurrentWorkspaceId($request);
        $workspace = Workspace::findOrFail($workspaceId);
        
        $days = $request->input('days', 30);

        $data = $this->analyticsService->getHourlyDistribution($workspace, $days);

        return response()->json([
            'data' => $data,
            'meta' => [
                'days' => $days,
                'workspace_id' => $workspaceId,
            ],
        ]);
    }

    /**
     * Get upload activity trends
     */
    public function uploadActivity(Request $request)
    {
        $request->validate([
            'days' => 'integer|min:1|max:365',
        ]);

        $workspaceId = $this->getCurrentWorkspaceId($request);
        $workspace = Workspace::findOrFail($workspaceId);
        
        $days = $request->input('days', 30);

        $data = $this->analyticsService->getUploadActivity($workspace, $days);

        return response()->json([
            'data' => $data,
            'meta' => [
                'days' => $days,
                'workspace_id' => $workspaceId,
            ],
        ]);
    }

    /**
     * Get performance metrics
     */
    public function performanceMetrics(Request $request)
    {
        $request->validate([
            'days' => 'integer|min:1|max:365',
        ]);

        $workspaceId = $this->getCurrentWorkspaceId($request);
        $workspace = Workspace::findOrFail($workspaceId);
        
        $days = $request->input('days', 30);

        $data = $this->analyticsService->getPerformanceMetrics($workspace, $days);

        return response()->json([
            'data' => $data,
            'meta' => [
                'days' => $days,
                'workspace_id' => $workspaceId,
            ],
        ]);
    }

    /**
     * Get comprehensive analytics data (all metrics)
     */
    public function index(Request $request)
    {
        $request->validate([
            'days' => 'integer|min:1|max:365',
            'interval' => 'in:day,week,month',
        ]);

        $workspaceId = $this->getCurrentWorkspaceId($request);
        $workspace = Workspace::findOrFail($workspaceId);
        
        $days = $request->input('days', 30);
        $interval = $request->input('interval', 'day');

        return response()->json([
            'data' => [
                'volume_trends' => $this->analyticsService->getVolumeTrends($workspace, $days, $interval),
                'source_distribution' => $this->analyticsService->getSourceDistribution($workspace, 10),
                'sentiment_distribution' => $this->analyticsService->getSentimentDistribution($workspace, $days),
                'themes_with_trends' => $this->analyticsService->getTopThemesWithTrends($workspace, 10, $days),
                'hourly_distribution' => $this->analyticsService->getHourlyDistribution($workspace, $days),
                'upload_activity' => $this->analyticsService->getUploadActivity($workspace, $days),
                'performance_metrics' => $this->analyticsService->getPerformanceMetrics($workspace, $days),
            ],
            'meta' => [
                'days' => $days,
                'interval' => $interval,
                'workspace_id' => $workspaceId,
                'generated_at' => now()->toIso8601String(),
            ],
        ]);
    }

    /**
     * Get current workspace id from request or user context
     */
    private function getCurrentWorkspaceId(Request $request): int
    {
        // Check for workspace_id in query parameters
        if ($request->has('workspace_id')) {
            $workspaceId = $request->input('workspace_id');
            
            // Verify user has access to this workspace
            $user = Auth::user();
            if (!$user->workspaces()->where('id', $workspaceId)->exists()) {
                abort(403, 'You do not have access to this workspace');
            }
            
            return $workspaceId;
        }
        
        // Fallback to user's current workspace
        $user = Auth::user();
        $currentWorkspace = $user->workspaces()->first();
        
        if (!$currentWorkspace) {
            abort(400, 'No workspace selected. Please select a workspace first.');
        }
        
        return $currentWorkspace->id;
    }
}
