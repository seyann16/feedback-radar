<?php

namespace App\Jobs;

use App\Models\CsvUpload;
use App\Models\FeedbackItem;
use App\Models\Workspace;
use App\Services\AiService;
use App\Services\ThemeExtractionService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ProcessFeedbackBatch implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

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
        // Force log to file immediately to debug
        \Illuminate\Support\Facades\Log::channel('single')->info('=== ProcessFeedbackBatch STARTED ===', [
            'csv_upload_id' => $this->csvUploadId,
            'item_count' => count($this->feedbackIds),
            'feedback_ids' => $this->feedbackIds,
            'timestamp' => now()->toISOString(),
        ]);
        
        $csvUpload = CsvUpload::findOrFail($this->csvUploadId);
        $workspace = Workspace::findOrFail($csvUpload->workspace_id);

        Log::info('Processing feedback batch', [
            'csv_upload_id' => $this->csvUploadId,
            'item_count' => count($this->feedbackIds),
            'feedback_ids' => $this->feedbackIds,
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
        
        Log::info('Starting sentiment processing', [
            'csv_upload_id' => $this->csvUploadId,
            'feedback_count' => count($this->feedbackIds),
        ]);
        
        DB::transaction(function () use ($aiService, $workspace, $csvUpload, &$processedCount, &$quotaUsed) {
            // Lock workspace for the entire batch and get fresh quota
            $lockedWorkspace = Workspace::where('id', $workspace->id)
                ->lockForUpdate()
                ->first();
                
            // Refresh to get latest quota values
            $lockedWorkspace->refresh();
                
            // Check quota once for the entire batch
            $itemsToProcess = count($this->feedbackIds);
            $availableQuota = $lockedWorkspace->getRemainingAiCalls();
            
            Log::info('Checking AI quota', [
                'workspace_id' => $lockedWorkspace->id,
                'ai_calls_today' => $lockedWorkspace->ai_calls_today,
                'daily_limit' => $lockedWorkspace->daily_limit,
                'available_quota' => $availableQuota,
                'needed' => $itemsToProcess,
            ]);
            
            // If quota is insufficient, degrade gracefully: process what we can.
            $processable = min($itemsToProcess, $availableQuota);
            if ($processable < $itemsToProcess) {
                Log::warning('Insufficient AI quota for full batch; processing partial batch', [
                    'csv_upload_id' => $csvUpload->id,
                    'available' => $availableQuota,
                    'needed' => $itemsToProcess,
                    'will_process' => $processable,
                ]);
                $csvUpload->update([
                    'metadata' => array_merge($csvUpload->metadata ?? [], [
                        'quota_limited' => true,
                        'quota_available' => $availableQuota,
                        'quota_needed' => $itemsToProcess,
                        'quota_limited_at' => now()->toISOString(),
                    ]),
                ]);
            }

            if ($processable <= 0) {
                Log::warning('No AI quota available; skipping sentiment processing', [
                    'csv_upload_id' => $csvUpload->id,
                    'available' => $availableQuota,
                    'needed' => $itemsToProcess,
                ]);
                return;
            }

            // Only process the first N items we have quota for
            $idsToProcess = array_slice($this->feedbackIds, 0, $processable);
            $textsToProcess = array_slice($this->feedbackTexts, 0, $processable);

            foreach ($idsToProcess as $index => $feedbackId) {
                $feedbackItem = FeedbackItem::find($feedbackId);

                if (!$feedbackItem) continue;

                try {
                    // Get sentiment
                    Log::debug('Processing sentiment for feedback item', [
                        'feedback_id' => $feedbackId,
                        'text_preview' => substr($textsToProcess[$index], 0, 50),
                    ]);
                    
                    $sentimentResult = $aiService->analyzeSentiment($textsToProcess[$index]);

                    Log::info('Sentiment analysis completed', [
                        'feedback_id' => $feedbackId,
                        'sentiment' => $sentimentResult['sentiment'],
                        'confidence' => $sentimentResult['confidence'],
                        'provider' => $sentimentResult['provider'] ?? 'unknown',
                    ]);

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

            // Mark remaining items as pending due to quota (so UI can explain why)
            if ($processable < $itemsToProcess) {
                $skippedIds = array_slice($this->feedbackIds, $processable);
                foreach ($skippedIds as $skippedId) {
                    $item = FeedbackItem::find($skippedId);
                    if (!$item) continue;
                    $item->update([
                        'status' => 'pending',
                        'error_message' => 'Insufficient AI quota to process this item yet.',
                    ]);
                    $csvUpload->increment('failed_rows');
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
        
        Log::info('Sentiment processing completed', [
            'csv_upload_id' => $this->csvUploadId,
            'processed_count' => $processedCount,
            'quota_used' => $quotaUsed,
        ]);
        
        return $processedCount;
    }

    private function extractAndAssignThemes(ThemeExtractionService $themeService, CsvUpload $csvUpload, Workspace $workspace): void
    {
        Log::info('Starting theme extraction', [
            'csv_upload_id' => $this->csvUploadId,
        ]);
        
        // Get all processed feedback items from this CSV
        $feedbackItems = FeedbackItem::where('csv_upload_id', $this->csvUploadId)
            ->where('status', 'processed')
            ->get();

        if ($feedbackItems->isEmpty()) {
            Log::warning('No processed feedback items found for theme extraction', [
                'csv_upload_id' => $this->csvUploadId,
                'total_feedback_items' => FeedbackItem::where('csv_upload_id', $this->csvUploadId)->count(),
                'pending_feedback_items' => FeedbackItem::where('csv_upload_id', $this->csvUploadId)->where('status', 'pending')->count(),
            ]);
            return;
        }
        
        Log::info('Found processed feedback items for theme extraction', [
            'csv_upload_id' => $this->csvUploadId,
            'item_count' => $feedbackItems->count(),
        ]);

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
