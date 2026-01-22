<?php

namespace App\Jobs;

use App\Models\CsvUpload;
use App\Models\FeedbackItem;
use App\Models\Workspace;
use App\Models\Theme;
use App\Services\AiService;
use App\Services\ThemeExtractionService;
use App\Services\DashboardService;
use App\Notifications\CsvProcessingCompleted;
use App\Notifications\CsvProcessingFailed;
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
            $csvUpload->update([
                'metadata' => array_merge($csvUpload->metadata ?? [], [
                    'stage' => 'analyzing_sentiment',
                    'sentiment_analysis_started_at' => now()->toISOString(),
                ]),
            ]);
            
            $this->processSentiments($aiService, $workspace, $csvUpload);

            // STEP 2: Extract themes using clustering (batch processing)
            $csvUpload->update([
                'metadata' => array_merge($csvUpload->metadata ?? [], [
                    'stage' => 'extracting_themes',
                    'theme_extraction_started_at' => now()->toISOString(),
                ]),
            ]);
            
            $this->extractAndAssignThemes($themeService, $csvUpload, $workspace);

            // Update CSV upload status to completed
            $csvUpload->update([
                'status' => 'completed',
                'processed_at' => now(),
                'metadata' => array_merge($csvUpload->metadata ?? [], [
                    'stage' => 'completed',
                    'completed_at' => now()->toISOString(),
                ]),
            ]);

            // Invalidate dashboard cache so frontend gets fresh data
            $dashboardService = app(DashboardService::class);
            $dashboardService->invalidateCache($workspace->id);

            // Notify uploader (in-app + email), if enabled in workspace settings
            $notifyEnabled = (bool) (($workspace->settings['notifications'] ?? true));
            if ($notifyEnabled && $csvUpload->user) {
                $csvUpload->user->notify(new CsvProcessingCompleted($csvUpload));
            }

            Log::info('Feedback batch processing completed', [
                'csv_upload_id' => $this->csvUploadId,
                'processed_items' => count($this->feedbackIds),
                'cache_invalidated' => true,
            ]);
        } catch (\Exception $e) {
            $csvUpload->update([
                'status' => 'failed',
                'metadata' => array_merge($csvUpload->metadata ?? [], [
                    'error' => $e->getMessage(),
                    'failed_at' => now()->toISOString(),
                ]),
            ]);

            // Notify uploader (in-app + email), if enabled
            $notifyEnabled = (bool) (($workspace->settings['notifications'] ?? true));
            if ($notifyEnabled && $csvUpload->user) {
                $csvUpload->user->notify(new CsvProcessingFailed($csvUpload, $e->getMessage()));
            }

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
            // Use pessimistic locking to prevent race conditions
            $lockedWorkspace = Workspace::withoutGlobalScope(\App\Scopes\WorkspaceScope::class)
                ->where('id', $workspace->id)
                ->lockForUpdate()
                ->first();
                
            if (!$lockedWorkspace) {
                Log::error('Workspace not found during quota check', [
                    'workspace_id' => $workspace->id,
                    'csv_upload_id' => $csvUpload->id,
                ]);
                throw new \Exception("Workspace not found");
            }
                
            // Refresh to get latest quota values (double-check after lock)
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
                // Monthly usage must also be incremented for quota display / enforcement
                $lockedWorkspace->increment('ai_credits_used_this_month', $quotaUsed);
            }
        });
        
        // Update CSV Upload Progress
        if ($processedCount > 0) {
            $csvUpload->increment('processed_rows', $processedCount);
        }
        
        // Update metadata with sentiment completion
        $csvUpload->update([
            'metadata' => array_merge($csvUpload->metadata ?? [], [
                'sentiment_analysis_completed_at' => now()->toISOString(),
                'sentiment_processed_count' => $processedCount,
            ]),
        ]);
        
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
                // Store theme in database - explicitly set workspace_id
                $theme = \App\Models\Theme::create([
                    'workspace_id' => $workspace->id,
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

            // Deduct quota for embeddings (daily + monthly) atomically
            DB::transaction(function () use ($workspace, $requiredCalls) {
                $lockedWorkspace = Workspace::where('id', $workspace->id)
                    ->lockForUpdate()
                    ->first();

                $lockedWorkspace->increment('ai_calls_today', $requiredCalls);
                $lockedWorkspace->increment('ai_credits_used_this_month', $requiredCalls);
            });

            // Update metadata with theme extraction completion
            $csvUpload->update([
                'metadata' => array_merge($csvUpload->metadata ?? [], [
                    'theme_extraction_completed_at' => now()->toISOString(),
                    'themes_created' => count($themes),
                ]),
            ]);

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
