<?php

namespace App\Jobs;

use App\Models\Workspace;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;

class CheckQuotaUsage implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    /**
     * Execute the job.
     */
    public function handle(): void
    {
        // Check workspaces approaching quota limit (80% or more)
        $workspaces = Workspace::where('ai_calls_today', '>=', 80)->get();

        foreach ($workspaces as $workspace) {
            $percentage = ($workspace->ai_calls_today / 100) * 100;

            Log::warning('Workspace approaching AI quota limit', [
                'workspace_id' => $workspace->id,
                'name' => $workspace->name,
                'ai_calls_today' => $workspace->ai_calls_today,
                'percentage' => $percentage . '%',
            ]);

            // TODO: Send notification to workspace owners
        }

        Log::info('Quota usage check completed', [
            'workspaces_checked' => Workspace::count(),
            'workspaces_near_limit' => $workspaces->count(),
        ]);
    }

    /**
     * Send quota warning notification.
     */
    private function sendQuotaWarning(Workspace $workspace, float $percentage): void
    {
        // TODO: Implement email/slack notification
        // To be done in day 27
    }
}
