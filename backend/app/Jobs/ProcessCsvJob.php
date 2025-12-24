<?php

namespace App\Jobs;

use App\Models\Workspace;
use App\Models\FeedbackItem;
use App\Jobs\DeleteUploadedFile;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;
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

    /**
     * Create a new job instance.
     * 
     * @param string $filePath
     * @param int $workspaceId
     * @param int $userId
     */
    public function __construct($filePath, $workspaceId, $userId)
    {
        $this->filePath = $filePath;
        $this->workspaceId = $workspaceId;
        $this->userId = $userId;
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

        // Get workspace
        $workspace = Workspace::find($this->workspaceId);
        if (!$workspace) {
            Log::error('Workspace not found', ['workspace_id' => $this->workspaceId]);
            $this->fail(new Exception("Workspace not found: {$this->workspaceId}"));
            return;
        }

        // Check quota before processing
        if ($workspace->ai_calls_today >= 100) {
            Log::warning('Workspace AI quota exceeded', [
                'workspace_id' => $this->workspaceId,
                'current_calls' => $workspace->ai_calls_today,
            ]);

            // Send notification
            $this->sendQuotaExceededNotification($workspace);
            
            $this->fail(new Exception("Workspace AI quota exceeded"));
            return;
        }

        try {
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
            $chunkSize = 50;
            $batchData = [];

            // Process CSV in chunks
            while (($row = fgetcsv($file)) !== false) {
                $rowCount++;

                try {
                    $data = $this->processCsvRow($row, $headers, $textColumnIndex, $workspace);
                    if ($data) {
                        $batchData[] = $data;
                        $processedCount++;
                    }
                } catch (Exception $e) {
                    Log::warning('Failed to process CSV row', [
                        'row_number' => $rowCount,
                        'error' => $e->getMessage(),
                        'workspace_id' => $this->workspaceId,
                    ]);
                    $failedCount++;
                }

                if (count($batchData) >= $chunkSize) {
                    FeedbackItem::insert($batchData);
                    $batchData = [];

                    // Dispatch chunk processing job every $chunkSize rows
                    if ($rowCount % $chunkSize === 0) {
                        // Update workspace AI calls (atomic operation)
                        $workspace->incrementAiCalls();
                        // Refresh to model to get the real count from db
                        $workspace->refresh();
                        // Check quota after increment
                        if ($workspace->ai_calls_today >= 100) {
                            Log::warning('Quota reached during processing', [
                                'workspace_id' => $this->workspaceId,
                                'processed_rows' => $rowCount,
                            ]);
                            break;
                        }
                    }
                }
            }
            
            if (!empty($batchData)) {
                FeedbackItem::insert($batchData);
            }

            fclose($file);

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
    private function processCsvRow(array $row, array $headers, int $textColumnIndex, Workspace $workspace): ?array
    {
        // Skip empty rows
        if (empty($row[$textColumnIndex])) {
            return null;
        }

        // Prepare metadata from other columns
        $metadata = [];
        foreach ($headers as $index => $header) {
            if ($index !== $textColumnIndex && isset($row[$index])) {
                $metadata[$header] = $row[$index];
            }
        }

        // Create feedback item (initially with pending status)
        return [
            'workspace_id' => $workspace->id,
            'text' => $row[$textColumnIndex],
            'metadata' => json_encode($metadata),
            'status' => 'pending',
            'created_at' => now(),
            'updated_at' => now(),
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
    public function failed(\Throwable $exception): void
    {
        Log::error('ProcessCsvJob failed', [
            'file_path' => $this->filePath,
            'workspace_id' => $this->workspaceId,
            'error' => $exception->getMessage(),
            'trace' => $exception->getTraceAsString(),
        ]);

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
