<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Log;

class ProcessPendingJobs extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'jobs:process {--queue= : Specific queue to process} {--once : Process only one job}';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Process pending queue jobs immediately';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $queue = $this->option('queue') ?: 'csv-processing,feedback-processing';
        $once = $this->option('once');

        $this->info("Processing jobs from queue: {$queue}");

        try {
            $exitCode = Artisan::call('queue:work', [
                '--queue' => $queue,
                '--once' => $once,
                '--timeout' => 300,
            ]);

            if ($exitCode === 0) {
                $this->info('Jobs processed successfully');
            } else {
                $this->warn('Some jobs may have failed. Check logs for details.');
            }

            return $exitCode;
        } catch (\Exception $e) {
            $this->error('Failed to process jobs: ' . $e->getMessage());
            Log::error('Failed to process pending jobs', [
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            return 1;
        }
    }
}
