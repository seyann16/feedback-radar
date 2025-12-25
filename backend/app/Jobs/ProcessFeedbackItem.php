<?php

namespace App\Jobs;

use App\Models\FeedbackItem;
use App\Models\Workspace;
use App\Models\UsageRecord;
use App\Services\AiService;
use App\Scopes\WorkspaceScope;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class ProcessFeedbackItem implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public $tries = 3;
    public $backoff = [60, 300];
    public $timeout = 30;

    protected $feedbackItemId;
    protected $workspaceId;

    /**
     * Create a new job instance.
     */
    public function __construct(int $feedbackItemId, int $workspaceId)
    {
        $this->feedbackItemId = $feedbackItemId;
        $this->workspaceId = $workspaceId;
    }

    /**
     * Execute the job.
     */
    public function handle(): void
    {
        Log::info('Processing feedback item', [
            'feedback_item_id' => $this->feedbackItemId,
            'workspace_id' => $this->workspaceId,
        ]);

        // Find the feedback item
        $feedbackItem = FeedbackItem::find($this->feedbackItemId);

        if (!$feedbackItem) {
            Log::error('Feedback item not found', ['id' => $this->feedbackItemId]);
            $this->fail(new \Exception("Feedback item not found: {$this->feedbackItemId}"));
            return;
        }

        // Get workspace with lock for quota check
        $workspace = Workspace::withoutGlobalScope(WorkspaceScope::class)->find($this->workspaceId);
        if (!$workspace) {
            Log::error('Workspace not found', ['workspace_id' => $this->workspaceId]);
            $this->fail(exception: new \Exception("Workspace not found: {$this->workspaceId}"));
            return;
        }

        // Check quota before procesing
        if ($workspace->ai_calls_today >= 100) {
            Log::warning('AI quota exceeded, aborting job', [
                'workspace_id' => $this->workspaceId,
                'ai_calls_today' => $workspace->ai_calls_today,
                'feedback_item_id' => $this->feedbackItemId,
            ]);

            // Update feedback item status
            $feedbackItem->update([
                'status' => 'failed',
                'error_message' => 'Daily AI quota exceeded (100 calls)',
            ]);

            return;
        }

        $charged = false; // Track for successful charged

        try {
            // Atomic quota decrement with row lock
            DB::transaction(function () use ($workspace, $feedbackItem) {
                // Lock workspace row for update
                $lockedWorkspace = Workspace::withoutGlobalScope(WorkspaceScope::class)
                    ->where('id', $workspace->id)
                    ->lockForUpdate()
                    ->first();

                // Double-check quota after lock
                if ($lockedWorkspace->ai_calls_today >= 100) {
                    throw new \Exception('AI quota exceeded');
                }

                // Decrement quota
                $lockedWorkspace->increment('ai_calls_today');
                $charged = true;
            });
        } catch (\Exception $e) {
            if ($e->getMessage() === 'QUOTA_EXCEEDED') {
                $feedbackItem->update([
                    'status' => 'failed',
                    'error_message' => 'Daily AI quota exceeded',
                ]);
            }
            throw $e;
        }

        // Process feedback item
        try {
            $this->processWithAi($feedbackItem);

            // Record usage
            UsageRecord::recordAiCall(
                $workspace->id,
                $feedbackItem->text,
                'huggingface'
            );

            // Update status to processed
            $feedbackItem->update([
                'status' => 'processed',
            ]);

            Log::info('Feedback item processed successfully', [
                'feedback_item_id' => $this->feedbackItemId,
                'workspace_id' => $this->workspaceId,
                'remaining_quota' => $workspace->getRemainingAiCalls(),
            ]);
        } catch (\Exception $e) {
            Log::error('Failed to process feedback item with AI', [
                'feedback_item_id' => $this->feedbackItemId,
                'error' => $e->getMessage(),
            ]);

            if ($charged) {
                Workspace::where('id', $this->workspaceId)->decrement('ai_calls_today');
                Log::info('Quota refunded due to failure', ['workspace_id' => $this->workspaceId]);
            }

            // Update status to failed
            $feedbackItem->update([
                'status' => 'failed',
                'error_message' => $e->getMessage(),
            ]);

            throw $e;
        }
    }

    /**
     * Process feedback item using AI service.
     */
    private function processWithAi(FeedbackItem $feedbackItem): void
    {
        // Initialize AI service
        $aiService = app(AiService::class);

        // Get sentiment from AI
        $sentimentResult = $aiService->analyzeSentiment($feedbackItem->text);

        // Extract themes from AI
        $themes = $aiService->extractThemes($feedbackItem->text);

        // Update feedback item with AI Results
        $feedbackItem->update([
            'sentiment' => $sentimentResult['sentiment'],
            'sentiment_confidence' => $sentimentResult['confidence'],
            'themes' => $themes,
        ]);
    }

    /**
     * Handle job failure.
     */
    public function failed(\Throwable $exception): void
    {
        Log::error('ProcessFeedbackItem job failed', [
            'feedback_item_id' => $this->feedbackItemId,
            'workspace_id' => $this->workspaceId,
            'error' => $exception->getMessage(),
            'trace' => $exception->getTraceAsString(),
        ]);

        // Update feedback item status if it exists
        $feedbackItem = FeedbackItem::find($this->feedbackItemId);
        
        if ($feedbackItem) {
            $feedbackItem->update([
                'status' => 'failed',
                'error_message' => 'Job failed: ' . $exception->getMessage(),
            ]);
        }

        // TODO: Send notification about failed job
    }

}