<?php

namespace App\Jobs;

use App\Models\Workspace;
use App\Services\DashboardService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class WarmDashboardCache implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;
    
    public function __construct(private int $workspaceId) {}
    
    public function handle(DashboardService $dashboardService): void 
    {
        $lockKey = "cache_warming:{$this->workspaceId}";
        
        // Skip if already warming
        if (Cache::has($lockKey)) {
            return;
        }
        
        Cache::put($lockKey, true, 60); // Lock for 60 seconds
        
        try {
            $workspace = Workspace::find($this->workspaceId);
            
            if ($workspace) {
                $dashboardService->getSummaryStats($workspace);
                $dashboardService->getTopThemes($workspace, 10);
            }
        } catch (\Exception $e) {
            // Log but don't fail
            Log::debug('Cache warming failed', [
                'workspace_id' => $this->workspaceId,
                'error' => $e->getMessage()
            ]);
        } finally {
            Cache::forget($lockKey);
        }
    }
}
