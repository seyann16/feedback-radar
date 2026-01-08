<?php

namespace App\Jobs;

use App\Models\CsvUpload;
use App\Models\FeedbackItem;
use App\Models\Workspace;
use App\Services\AiService;
use App\Services\ThemeExtractionService;
use Illuminate\Bus\Batchable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ProcessFeedbackBatch implements ShouldQueue
{
    use Batchable, Dispatchable, InteractsWithQueue, SerializesModels;

    public $tries = 3;
    public $backoff = [60, 300];
    public $timeout = 300;

    protected int $csvUploadId;
    protected array $feedbackTexts;
    protected array $feedbackIds;

    public function __construct(int $csvUploadId, array $feedbackData)
    {
        $this->csvUploadId = $csvUploadId;
        $this->feedbackTexts = array_column($feedbackData, 'text');
        $this->feedbackIds = array_column($feedbackData, 'id');
    }

    public function handle(AiService $aiService, ThemeExtractionService $themeService): void
    {
        if ($this->batch() && $this->batch()->cancelled()) {
            return;
        }

        $csvUpload = CsvUpload::findOrFail($this->csvUploadId);
        $workspace = Workspace::findOrFail($csvUpload->workspace_id);

        Log::info('Processing feedback batch', [
            'csv_upload_id' => $this->csvUploadId,
            'item_count' => count($this->feedbackIds),
        ]);

        try {
            // STEP 1: Process sentiment for all items in batch
            $this->processSentiments($aiService, $workspace, $csvUpload);

            // STEP 2: Extract themes using clustering (batch processing)
            $this->extractAndAssignThemes($themeService, $csvUpload, $workspace);

            // Update CSV upload status
            $csvUpload->update([
                'status' => 'completed',
                'processed_at' => now(),
            ]);

            Log::info('Feedback batch processing completed', [
                'csv_upload_id' => $this->csvUploadId,
                'processed_items' => count($this->feedbackIds),
            ]);
        } catch (\Exception $e) {
            $csvUpload->update([
                'status' => 'failed',
                'metadata' => array_merge($csvUpload->metadata ?? [], [
                    'error' => $e->getMessage(),
                    'failed_at' => now()->toISOString(),
                ]),
            ]);

            Log::error('Feedback batch processing failed', [
                'csv_upload_id' => $this->csvUploadId,
                'error' => $e->getMessage(),
            ]);

            throw $e;
        }
    }

    private function processSentiments(AiService $aiService, Workspace $workspace, CsvUpload $csvUpload): int
    {
        // Fix: Avoid Race Conditions
        $processedCount = 0;
        $quotaUsed = 0;
        
        DB::transaction(function () use ($aiService, $workspace, $csvUpload, &$processedCount, &$quotaUsed) {
            // Lock workspace for the entire batch
            $lockedWorkspace = Workspace::where('id', $workspace->id)
                ->lockForUpdate()
                ->first();
                
            // Check quota once for the entire batch
            $itemsToProcess = count($this->feedbackIds);
            $availableQuota = $lockedWorkspace->getRemainingAiCalls();
            
            if ($availableQuota < $itemsToProcess) {
                throw new \Exception("Insufficient AI quota. Available: {$availableQuota}, Needed: {$itemsToProcess}");
            }
            
            foreach ($this->feedbackIds as $index => $feedbackId) {
                $feedbackItem = FeedbackItem::find($feedbackId);

                if (!$feedbackItem) continue;

                try {
                    // Get sentiment
                    $sentimentResult = $aiService->analyzeSentiment($this->feedbackTexts[$index]);

                    // Update feedback item
                    $feedbackItem->update([
                        'sentiment' => $sentimentResult['sentiment'],
                        'sentiment_confidence' => $sentimentResult['confidence'],
                        'status' => 'processed',
                        'metadata' => array_merge(
                            $feedbackItem->metadata ?? [],
                            [
                                'ai_provider' => $sentimentResult['provider'] ?? 'unknown',
                                'processed_at' => now()->toISOString(),
                            ]
                        ),
                    ]);
                    
                    $processedCount++;
                    $quotaUsed++;
                } catch (\Exception $e) {
                    $feedbackItem->update([
                        'status' => 'failed',
                        'error_message' => $e->getMessage(),
                    ]);

                    $csvUpload->increment('failed_rows');

                    Log::warning('Failed to process feedback item sentiment', [
                        'feedback_id' => $feedbackId,
                        'error' => $e->getMessage(),
                    ]);
                }
            }
            
            // Update quota once for the entire batch
            if ($quotaUsed > 0) {
                $lockedWorkspace->increment('ai_calls_today', $quotaUsed);
            }
        });
        
        // Update CSV Upload Progress
        if ($processedCount > 0) {
            $csvUpload->increment('processed_rows', $processedCount);
        }
        
        return $processedCount;
    }

    private function extractAndAssignThemes(ThemeExtractionService $themeService, CsvUpload $csvUpload, Workspace $workspace): void
    {
        // Get all processed feedback items from this CSV
        $feedbackItems = FeedbackItem::where('csv_upload_id', $this->csvUploadId)
            ->where('status', 'processed')
            ->get();

        if ($feedbackItems->isEmpty()) {
            Log::warning('No processed feedback items found for theme extraction', [
                'csv_upload_id' => $this->csvUploadId,
            ]);
            return;
        }

        // Check quota for theme extraction (embeddings)
        $requiredCalls = ceil($feedbackItems->count() / 20); // Estimate based on batch size
        if ($workspace->getRemainingAiCalls() < $requiredCalls) {
            Log::warning('Insufficient quota for theme extraction', [
                'required' => $requiredCalls,
                'available' => $workspace->getRemainingAiCalls(),
            ]);
            return;
        }

        try {
            // Extract themes using batch clustering
            $themes = $themeService->extractThemes($feedbackItems);

            // Assign themes to feedback items
            foreach ($themes as $themeData) {
                // Store theme in database
                $theme = $workspace->themes()->create([
                    'name' => $themeData['name'],
                    'keywords' => $themeData['keywords'],
                    'sentiment_distribution' => $themeData['sentiment_distribution'],
                    'item_count' => $themeData['item_count'],
                    'last_processed_at' => now(),
                ]);

                // Associate feedback items with theme
                foreach ($themeData['item_indices'] as $itemIndex) {
                    if (isset($feedbackItems[$itemIndex])) {
                        $theme->feedbackItems()->attach($feedbackItems[$itemIndex]->id, [
                            'relevance_score' => 1.0,
                        ]);
                    }
                }
            }

            // Deduct quota for embeddings
            for ($i = 0; $i < $requiredCalls; $i++) {
                $workspace->incrementAiCalls();
            }

            Log::info('Theme extraction completed', [
                'csv_upload_id' => $this->csvUploadId,
                'themes_created' => count($themes),
                'ai_calls_used' => $requiredCalls
            ]);
        } catch (\Exception $e) {
            Log::error('Theme extraction failed', [
                'csv_upload_id' => $this->csvUploadId,
                'error' => $e->getMessage(),
            ]);
        }
    }

    public function failed(\Throwable $exception): void
    {
        $csvUpload = CsvUpload::find($this->csvUploadId);

        if ($csvUpload) {
            $csvUpload->update([
                'status' => 'failed',
                'metadata' => array_merge($csvUpload->metadata ?? [],[
                    'job_error' => $exception->getMessage(),
                ])
            ]);
        }

        Log::critical('ProcessFeedbackBatch Job Failed', [
            'csv_upload_id' => $this->csvUploadId,
            'error' => $exception->getMessage(),
        ]);
    }
}
