<?php

namespace App\Console\Commands;

use App\Models\Workspace;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\Log;

class ResetWorkspaceQuotas extends Command
{
    /**
     * The name and signature of the console command.
     * 
     * @var string
     */
    protected $signature = 'quotas:reset';

    /**
     * The console command description.
     * 
     * @var string
     */
    protected $description = 'Reset daily AI quotas for all workspaces';

    /**
     * Execute the console command.
     */
    public function handle(): void
    {
        $this->info('Starting quota reset...');

        $count = Workspace::count();
        $this->line("Found {$count} workspaces");

        $resetCount = Workspace::where('ai_calls_today', '>', 0)
            ->update(['ai_calls_today' => 0]);

        $this->info("Reset quotas for {$resetCount} workspaces");
        
        Log::info('Daily quota reset completed', [
            'total_workspaces' => $count,
            'reset_workspaces' => $resetCount,
            'timestamp' => now()->toISOString(),
        ]);
    }
}
