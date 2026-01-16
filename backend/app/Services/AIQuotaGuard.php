<?php

namespace App\Services;

use App\Models\Workspace;
use App\Models\AIQuotaLog;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;

class AIQuotaGuard
{
    /**
     * Records usage after a successful operation.
     */
    public function recordUsage(
        Workspace $workspace,
        string $operation,
        int $cost,
        array $metadata = [],
    ): void {
        DB::transaction(function () use (
            $workspace,
            $operation,
            $cost,
            $metadata,
        ) {
            // Increment cached counters
            $cacheKeyPrefix = "ai_quota:workspace:{$workspace->id}";
            Cache::increment("{$cacheKeyPrefix}:daily", $cost);
            Cache::increment("{$cacheKeyPrefix}:monthly", $cost);

            // Log to database for auditing and reporting
            AIQuotaLog::create([
                "workspace_id" => $workspace->id,
                "operation" => $operation,
                "cost_units" => $cost,
                "metadata" => $metadata,
            ]);

            // Update workspace counters
            $workspace->increment("ai_calls_today", $cost);
            $workspace->increment("ai_credits_used_this_month", $cost);
        });
    }

    /**
     * Check if workspace has quota for an operation.
     */
    public function checkQuota(
        Workspace $workspace,
        string $operation = 'ai_calls',
        int $estimatedCost = 1,
    ): bool {
        $limits = $workspace->getPlanLimits();
        $workspaceId = $workspace->id;

        // 1. Check Monthly Quota
        $monthlyLimit = $limits['monthly'] ?? 100;
        $monthlyUsed = $workspace->ai_credits_used_this_month;

        if ($monthlyUsed + $estimatedCost > $monthlyLimit) {
            Log::warning("AI monthly quota exceeded", [
                'workspace_id' => $workspaceId,
                'plan' => $workspace->plan_type,
                'monthly_used' => $monthlyUsed,
                'monthly_limit' => $monthlyLimit,
            ]);
            return false;
        }

        // 2. Check Daily Quota
        $dailyLimit = $limits['daily'] ?? 10;
        $dailyUsed = $workspace->ai_calls_today;

        if ($dailyUsed + $estimatedCost > $dailyLimit) {
            Log::warning("AI daily quota exceeded", [
                'workspace_id' => $workspaceId,
                'plan' => $workspace->plan_type,
                'daily_used' => $dailyUsed,
                'daily_limit' => $dailyLimit,
            ]);
            return false;
        }

        return true;
    }

    /**
     * Get quota summary for dashboard display.
     */
    public function getQuotaSummary(Workspace $workspace): array
    {
        return $workspace->getQuotaSummary();
    }

    /**
     * Check if workspace can make a specific number of AI calls.
     */
    public function canMakeAICalls(Workspace $workspace, int $count = 1): bool
    {
        $limits = $workspace->getPlanLimits();

        $monthlyAvailable = max(0, $limits['monthly'] - $workspace->ai_credits_used_this_month);
        $dailyAvailable = max(0, $limits['daily'] - $workspace->ai_calls_today);

        return $monthlyAvailable >= $count && $dailyAvailable >= $count;
    }

    /**
     * Get remaining quota for workspace.
     */
    public function getRemainingQuota(Workspace $workspace): array
    {
        $limits = $workspace->getPlanLimits();

        return [
            'daily' => max(0, $limits['daily'] - $workspace->ai_calls_today),
            'monthly' => max(0, $limits['monthly'] - $workspace->ai_credits_used_this_month),
        ];
    }

    /**
     * Reset workspace quota (for admin/testing purposes).
     */
    public function resetWorkspaceQuota(Workspace $workspace): bool
    {
        $workspace->update([
            'ai_calls_today' => 0,
            'ai_credits_used_this_month' => 0,
        ]);

        // Clear cache
        $cacheKeyPrefix = "ai_quota:workspace:{$workspace->id}";
        Cache::forget("{$cacheKeyPrefix}:daily");
        Cache::forget("{$cacheKeyPrefix}:monthly");

        Log::info("Workspace quota manually reset", [
            'workspace_id' => $workspace->id,
            'plan' => $workspace->plan_type,
        ]);

        return true;
    }
}
