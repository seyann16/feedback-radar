<?php

namespace App\Console\Commands;

use App\Models\Workspace;
use Illuminate\Console\Command;

class FixWorkspacePlanTypes extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'workspaces:fix-plan-types';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Fix workspaces with null plan_type by setting them to free';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $this->info('Fixing workspaces with null plan_type...');

        $workspaces = Workspace::whereNull('plan_type')->get();
        
        if ($workspaces->isEmpty()) {
            $this->info('No workspaces found with null plan_type.');
            return 0;
        }

        $count = 0;
        foreach ($workspaces as $workspace) {
            $workspace->update(['plan_type' => 'free']);
            $count++;
            $this->line("Fixed workspace ID {$workspace->id}: {$workspace->name}");
        }

        $this->info("Successfully fixed {$count} workspace(s).");
        return 0;
    }
}
