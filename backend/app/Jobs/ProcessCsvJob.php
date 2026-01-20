<?php

namespace App\Jobs;

use App\Models\Workspace;
use App\Models\FeedbackItem;
use App\Jobs\DeleteUploadedFile;
use App\Models\CsvUpload;
use App\Scopes\WorkspaceScope;
use App\Jobs\ProcessFeedbackBatch;
use App\Notifications\CsvProcessingFailed;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Bus;
use Exception;

class ProcessCsvJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    /**
     * The number of seconds the job can run before timing out.
     * 
     * @var int
     */
    public $timeout = 3600; // 1 hour

    /**
     * The number of times the job may be attempted.
     * 
     * @var int
     */
    public $tries = 3;

    /**
     * The number of seconds to wait before retrying the job.
     * 
     * @var array
     */
    public $backoff = [60, 300, 600]; // 1 min, 5 min, 10 min

    protected $filePath;
    protected $workspaceId;
    protected $userId;
    protected $csvUploadId;

    /**
     * Create a new job instance.
     * 
     * @param string $filePath
     * @param int $workspaceId
     * @param int $userId
     * @param int|null $csvUploadId
     */
    public function __construct($filePath, $workspaceId, $userId, $csvUploadId = null)
    {
        $this->filePath = $filePath;
        $this->workspaceId = $workspaceId;
        $this->userId = $userId;
        $this->csvUploadId = $csvUploadId;
    }

    /**
     * Execute the job.
     */
    public function handle(): void
    {
        Log::info('Starting CSV processing job', [
            'file_path' => $this->filePath,
            'workspace_id' => $this->workspaceId,
            'user_id' => $this->userId,
        ]);

        // Check if file exists
        if (!Storage::exists($this->filePath)) {
            Log::error('CSV file not found', ['file_path' => $this->filePath]);
            $this->fail(new Exception("CSV file not found: {$this->filePath}"));
            return;
        }

        $workspace = Workspace::withoutGlobalScope(WorkspaceScope::class)->find($this->workspaceId);
        if (!$workspace) {
            Log::error('Workspace not found', ['workspace_id' => $this->workspaceId]);
            $this->fail(new Exception("Workspace not found: {$this->workspaceId}"));
            return;
        }

        // Check quota before processing using AIQuotaGuard
        $quotaGuard = app(\App\Services\AIQuotaGuard::class);
        
        // Estimate rows by reading file first
        $estimatedRows = $this->estimateCsvRows();
        
        if (!$quotaGuard->checkQuota($workspace, 'csv_processing', $estimatedRows)) {
            Log::warning('Workspace AI quota exceeded', [
                'workspace_id' => $this->workspaceId,
                'current_calls' => $workspace->ai_calls_today,
                'current_monthly' => $workspace->ai_credits_used_this_month,
                'plan' => $workspace->plan_type,
                'estimated_rows' => $estimatedRows,
            ]);

            // Send notification
            $this->sendQuotaExceededNotification($workspace);
            
            $this->fail(new Exception("Workspace AI quota exceeded"));
            return;
        }

        try {
            // Get or create CSV Upload Record
            if ($this->csvUploadId) {
                $csvUpload = CsvUpload::findOrFail($this->csvUploadId);
                $csvUpload->update([
                    'status' => 'processing',
                    'metadata' => array_merge($csvUpload->metadata ?? [], [
                        'stage' => 'parsing',
                        'processing_started_at' => now()->toISOString(),
                    ]),
                ]);
            } else {
                // Fallback: create if not provided (for backwards compatibility)
                $csvUpload = CsvUpload::create([
                    'workspace_id' => $workspace->id,
                    'user_id' => $this->userId,
                    'file_name' => basename($this->filePath),
                    'file_path' => $this->filePath,
                    'original_name' => basename($this->filePath),
                    'status' => 'processing',
                    'metadata' => [
                        'uploaded_at' => now()->toISOString(),
                        'stage' => 'parsing',
                        'processing_started_at' => now()->toISOString(),
                    ],
                ]);
            }
            
            // Log that processing has started
            Log::info('CSV processing job started', [
                'csv_upload_id' => $csvUpload->id,
                'workspace_id' => $this->workspaceId,
                'file_path' => $this->filePath,
            ]);

            $feedbackData = [];

            // Open CSV file
            $file = Storage::readStream($this->filePath);

            // Parse headers
            $headers = fgetcsv($file);
            if ($headers === false) {
                throw new Exception('Empty CSV file');
            }

            // Clean headers
            $headers = array_map(function ($header) {
                $header = preg_replace('/^\xEF\xBB\xBF/', '', $header);
                return trim($header);
            }, $headers);

            // Find text column index
            $textColumnIndex = $this->findTextColumnIndex($headers);

            if ($textColumnIndex === null) {
                throw new Exception('No text column found in CSV');
            }

            $rowCount = 0;
            $processedCount = 0;
            $failedCount = 0;

            // Fix: Track usage locally to avoid DB Qeueries
            $currentUsage = $workspace->ai_calls_today;

            // Process CSV in chunks
            while (($row = fgetcsv($file)) !== false) {          
                $rowCount++;

                // Stop if quota exceeded
                if ($workspace->hasExceededAiQuota()) {
                    Log::warning('Quota exceeded during CSV processing', [
                        'workspace_id' => $workspace->id,
                        'processed_rows' => $rowCount - 1,
                    ]);
                    break;
                }

                try {
                    $data = $this->processCsvRow($row, $headers, $textColumnIndex, $workspace, $csvUpload);
                    if ($data) {
                        $feedbackItem = FeedbackItem::create($data);
                        $feedbackData[] = [
                            'id' => $feedbackItem->id,
                            'text' => $feedbackItem->text,
                        ];
                        // Fix: Increment local counter
                        $currentUsage++;
                        $processedCount++;
                    }
                } catch (Exception $e) {
                    Log::warning('Failed to process CSV row', [
                        'row_number' => $rowCount,
                        'error' => $e->getMessage(),
                        'workspace_id' => $this->workspaceId,
                    ]);
                    $failedCount++;
                    $csvUpload->increment('failed_rows');
                }
            }

            fclose($file);

            // Update CSV Upload with total rows and parsing completion
            $csvUpload->update([
                'total_rows' => $rowCount,
                'metadata' => array_merge($csvUpload->metadata ?? [], [
                    'stage' => 'parsing_complete',
                    'parsing_completed_at' => now()->toISOString(),
                ]),
            ]);

            if (!empty($feedbackData)) {
                // Update status to indicate sentiment analysis is starting
                $csvUpload->update([
                    'metadata' => array_merge($csvUpload->metadata ?? [], [
                        'stage' => 'analyzing_sentiment',
                        'sentiment_analysis_started_at' => now()->toISOString(),
                    ]),
                ]);

                // Dispatch unified batch processing job for sentiment and theme analysis
                Log::info('Dispatching ProcessFeedbackBatch job', [
                    'csv_upload_id' => $csvUpload->id,
                    'feedback_count' => count($feedbackData),
                ]);
                
                // Execute ProcessFeedbackBatch IMMEDIATELY by calling handle() directly
                // This ensures sentiment and theme analysis runs right away
                try {
                    $batchJob = new ProcessFeedbackBatch($csvUpload->id, $feedbackData);
                    
                    // Resolve dependencies manually for direct execution
                    $aiService = app(\App\Services\AiService::class);
                    $themeService = app(\App\Services\ThemeExtractionService::class);
                    
                    // Execute job immediately
                    $batchJob->handle($aiService, $themeService);
                    
                    Log::info('ProcessFeedbackBatch job executed successfully', [
                        'csv_upload_id' => $csvUpload->id,
                    ]);
                } catch (\Exception $e) {
                    Log::error('Failed to process feedback batch', [
                        'csv_upload_id' => $csvUpload->id,
                        'error' => $e->getMessage(),
                        'trace' => $e->getTraceAsString(),
                    ]);
                    
                    // Update CSV upload status
                    $csvUpload->update([
                        'status' => 'failed',
                        'metadata' => array_merge($csvUpload->metadata ?? [], [
                            'batch_error' => $e->getMessage(),
                            'failed_at' => now()->toISOString(),
                        ]),
                    ]);
                    
                    // Re-throw to propagate error
                    throw $e;
                }
            } else {
                Log::warning('No feedback data to process', [
                    'csv_upload_id' => $csvUpload->id,
                    'total_rows' => $rowCount,
                ]);
                $csvUpload->update([
                    'status' => 'completed',
                    'metadata' => array_merge($csvUpload->metadata ?? [], [
                        'stage' => 'completed',
                        'completed_at' => now()->toISOString(),
                    ]),
                ]);
            }

            // Log processing results
            Log::info('CSV processing completed', [
                'file_path' => $this->filePath,
                'workspace_id' => $this->workspaceId,
                'total_rows' => $rowCount,
                'processed_rows' => $processedCount,
                'failed_rows' => $failedCount,
                'ai_calls_used' => $processedCount,
                'remaining_quota' => 100 - $workspace->ai_calls_today,
            ]);

            // Schedule file cleanup
            $this->scheduleFileCleanup();
        } catch (Exception $e) {
            Log::error('CSV processing failed', [
                'file_path' => $this->filePath,
                'workspace_id' => $this->workspaceId,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);

            if (isset($csvUpload)) {
                $csvUpload->update([
                    'status' => 'failed',
                    'metadata' => array_merge($csvUpload->metadata ?? [], [
                        'stage' => 'failed',
                        'error' => $e->getMessage(),
                        'failed_at' => now()->toISOString(),
                    ]),
                ]);
            }
            $this->fail($e);
        }
    }

    /**
     * Find the index of the text column in CSV Headers.
     */
    private function findTextColumnIndex(array $headers): ?int
    {
        $textColumnNames = ['text', 'feedback', 'comment', 'review', 'message', 'response'];

        foreach ($headers as $index => $header) {
            $lowerHeader = strtolower(trim($header));

            if (in_array($lowerHeader, $textColumnNames)) {
                return $index;
            }
        }

        return null;
    }

    /**
     * Process a single CSV row.
     */
    private function processCsvRow(array $row, array $headers, int $textColumnIndex, Workspace $workspace, CsvUpload $csvUpload): ?array
    {
        // Skip empty rows
        if (empty($row[$textColumnIndex])) {
            return null;
        }

        // Prepare metadata from other columns
        $metadata = [];
        $source = 'csv_upload';
        foreach ($headers as $index => $header) {
            if ($index === $textColumnIndex) {
                continue;
            }

            if (!isset($row[$index]) || $row[$index] === '') {
                continue;
            }

            $lowerHeader = strtolower(trim($header));
            if ($lowerHeader === 'source') {
                $source = $row[$index];
            } else {
                $metadata[$header] = $row[$index];
            }
        }

        // Create feedback item (initially with pending status)
        return [
            'workspace_id' => $workspace->id,
            'csv_upload_id' => $csvUpload->id,
            'text' => trim($row[$textColumnIndex]),
            'source' => $source,
            'metadata' => $metadata,
            'status' => 'pending',
        ];
    }

    /**
     * Send quota exceeded notification.
     */
    private function sendQuotaExceededNotification(Workspace $workspace): void
    {
        // TODO: Implement email/slack notification
        Log::warning('AI quota exceeded notification should be send', [
            'workspace_id' => $workspace->id,
            'workspace_name' => $workspace->name,
        ]);
    }

    /**
     * Schedule file cleanup.
     */
    private function scheduleFileCleanup(): void
    {
        // Schedul file deletion in 1 hour
        $deleteJob = new DeleteUploadedFile($this->filePath);
        $deleteJob->delay(now()->addHour());
        dispatch($deleteJob);
    }

    /**
     * Handle a job failure.
     */
    /**
     * Estimate number of rows in CSV file for quota checking.
     * 
     * @return int Estimated number of data rows
     */
    private function estimateCsvRows(): int
    {
        try {
            if (!Storage::exists($this->filePath)) {
                return 0;
            }

            $file = Storage::readStream($this->filePath);
            $rowCount = 0;

            // Count rows (skip header)
            if ($file) {
                fgetcsv($file); // Skip header
                while (fgetcsv($file) !== false) {
                    $rowCount++;
                    // Limit counting to first 1000 rows for performance
                    if ($rowCount >= 1000) {
                        break;
                    }
                }
                fclose($file);
            }

            return max(1, $rowCount); // At least 1 for quota estimation
        } catch (\Exception $e) {
            Log::warning('Failed to estimate CSV rows, using default', [
                'file_path' => $this->filePath,
                'error' => $e->getMessage(),
            ]);
            return 1; // Default to 1 row if estimation fails
        }
    }

    public function failed(\Throwable $exception): void
    {
        Log::error('ProcessCsvJob failed', [
            'file_path' => $this->filePath,
            'workspace_id' => $this->workspaceId,
            'error' => $exception->getMessage(),
            'trace' => $exception->getTraceAsString(),
        ]);

        // Notify uploader (in-app + email) when the job fails, if enabled
        try {
            if ($this->csvUploadId) {
                $csvUpload = CsvUpload::find($this->csvUploadId);
                if ($csvUpload) {
                    $workspace = Workspace::withoutGlobalScope(WorkspaceScope::class)->find($this->workspaceId);
                    $notifyEnabled = (bool) (($workspace?->settings['notifications'] ?? true));
                    if ($notifyEnabled && $csvUpload->user) {
                        $csvUpload->user->notify(new CsvProcessingFailed($csvUpload, $exception->getMessage()));
                    }
                }
            }
        } catch (\Throwable $notifyEx) {
            Log::warning('Failed to send CSV failure notification', [
                'csv_upload_id' => $this->csvUploadId,
                'error' => $notifyEx->getMessage(),
            ]);
        }

        // Cleanup file on failure
        if (Storage::exists($this->filePath)) {
            Storage::delete($this->filePath);
        }

        // Send failure notification (TODO: implement)
        Log::warning('CSV processing failed notification should be sent', [
            'file_path' => $this->filePath,
            'workspace_id' => $this->workspaceId,
        ]);
    }
}
