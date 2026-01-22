<?php

namespace App\Jobs;

use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;

class DeleteUploadedFile implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    protected $filePath;

    /**
     * Create a new job instance.
     */
    public function __construct(string $filePath)
    {
        $this->filePath = $filePath;
    }

    /**
     * Execute the job.
     */
    public function handle(): void
    {
        if (Storage::exists($this->filePath)) {
            Storage::delete($this->filePath);
            Log::info('Temporary CSV file deleted', [
                'file_path' => $this->filePath,
            ]);
        } else {
            Log::warning('Temporary CSV file not found for deletion', [
                'file_path' => $this->filePath,
            ]);
        }
    }

    /**
     * Handle a job failure
     */
    public function failed(\Throwable $exception): void
    {
        Log::error('Failed to delete uploaded file', [
            'file_path' => $this->filePath,
            'error' => $exception->getMessage(),
        ]);
    }
}
