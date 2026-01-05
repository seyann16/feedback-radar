<?php

namespace App\Jobs;

use App\Models\FeedbackItem;
use App\Models\Theme;
use App\Models\Workspace;
use App\Services\ThemeExtractionService;
use Illuminate\Bus\Batchable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

/**
 * Job to extract themes from feedback items in batches
 * 
 * Key Design Decisions:
 * 1. Batchable job for large datasets (10k+ items)
 * 2. Progressive theme updating (avoids recalculating everything)
 * 3. Memory-efficient chunk processing
 * 4. Graceful failure handling with retry logic
 */
class ExtractFeedbackThemesJob implements ShouldQueue
{
    use Batchable, Dispatchable, InteractsWithQueue, SerializesModels;

    public $timeout = 1200; // 20 minutes for large batches
    public $tries = 3;
    public $backoff = [60, 300]; // 1 minute, then 5 minutes

    private int $workspaceId;
    private ?int $csvUploadId;
    private array $feedbackItemIds;
    private bool $forceRecalculation;

    /**
     * Create a new job instance
     * 
     * @param int $workspaceId The workspace to process
     * @param array $feedbackItemIds Specific items to process (empty for all)
     * @param int|null $csvUploadId Process only items from a specific CSV upload
     * @param bool $forceRecalculation Force theme recalculation even if already processed
     */
    public function __construct(
        int $workspaceId,
        array $feedbackItemIds = [],
        ?int $csvUploadId = null,
        bool $forceRecalculation = false
    ) {
        $this->workspaceId = $workspaceId;
        $this->feedbackItemIds = $feedbackItemIds;
        $this->csvUploadId = $csvUploadId;
        $this->forceRecalculation = $forceRecalculation;
    }

    /**
     * Execute the job with proper error handling
     */
    public function handle(ThemeExtractionService $themeService): void
    {
        // If this job is part of a batch and the batch was cancelled, return
        if ($this->batch() && $this->batch()->cancelled()) {
            return;
        }

        try {
            $workspace = Workspace::findOrFail($this->workspaceId);
            
            // Apply quota check before processing
            if (!$this->checkWorkspaceQuota($workspace)) {
                Log::warning('Workspace quota exceeded for theme extraction', [
                    'workspace_id' => $this->workspaceId
                ]);
                return;
            }

            // Get feedback items to process
            $feedbackItems = $this->getFeedbackItemsToProcess($workspace);
            
            if ($feedbackItems->isEmpty()) {
                Log::info('No feedback items to process for theme extraction', [
                    'workspace_id' => $this->workspaceId,
                    'item_count' => 0
                ]);
                return;
            }

            Log::info('Starting theme extraction job', [
                'workspace_id' => $this->workspaceId,
                'item_count' => $feedbackItems->count(),
                'force_recalculation' => $this->forceRecalculation
            ]);

            // Process in chunks to avoid memory issues
            $chunkSize = 500; // Adjust based on your AI service limits
            $allThemes = [];
            $processedCount = 0;

            $feedbackItems->chunk($chunkSize, function ($chunk) use ($themeService, &$allThemes, &$processedCount) {
                // Extract themes from this chunk
                $chunkThemes = $themeService->extractThemes($chunk);
                
                // Merge themes intelligently (avoid duplicates)
                $allThemes = $this->mergeThemes($allThemes, $chunkThemes);
                
                $processedCount += $chunk->count();
                
                // Update batch progress if in a batch
                if ($this->batch()) {
                    $this->batch()->progress([
                        'processed' => $processedCount,
                        'themes_found' => count($allThemes)
                    ]);
                }
                
                // Free up memory
                unset($chunkThemes);
                gc_collect_cycles();
            });

            // Store themes in database
            $this->storeThemes($allThemes, $feedbackItems);

            // Decrement workspace quota
            $this->decrementWorkspaceQuota($workspace, $feedbackItems->count());

            Log::info('Theme extraction job completed successfully', [
                'workspace_id' => $this->workspaceId,
                'items_processed' => $processedCount,
                'themes_created' => count($allThemes)
            ]);

        } catch (\Exception $e) {
            Log::error('Theme extraction job failed', [
                'workspace_id' => $this->workspaceId,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString()
            ]);
            
            // Re-throw to allow job retry
            throw $e;
        }
    }

    /**
     * Get feedback items that need theme extraction
     */
    private function getFeedbackItemsToProcess(Workspace $workspace)
    {
        $query = FeedbackItem::where('workspace_id', $workspace->id)
            ->whereNotNull('sentiment') // Only process items with sentiment analysis
            ->orderBy('created_at', 'desc');

        // Filter by specific items if provided
        if (!empty($this->feedbackItemIds)) {
            $query->whereIn('id', $this->feedbackItemIds);
        }

        // Filter by CSV upload if specified
        if ($this->csvUploadId) {
            $query->where('csv_upload_id', $this->csvUploadId);
        }

        // Skip already processed items unless forced
        if (!$this->forceRecalculation) {
            $query->whereDoesntHave('themes');
        }

        return $query->get(['id', 'text', 'sentiment', 'created_at']);
    }

    /**
     * Merge themes from different chunks, grouping similar ones
     */
    private function mergeThemes(array $existingThemes, array $newThemes): array
    {
        if (empty($existingThemes)) {
            return $newThemes;
        }

        foreach ($newThemes as $newTheme) {
            $merged = false;
            
            // Try to find similar existing theme
            foreach ($existingThemes as &$existingTheme) {
                $similarity = $this->calculateThemeSimilarity($existingTheme, $newTheme);
                
                // Merge if themes are similar enough
                if ($similarity > 0.6) { // 60% similarity threshold
                    $existingTheme = $this->combineThemes($existingTheme, $newTheme);
                    $merged = true;
                    break;
                }
            }
            
            // If no similar theme found, add as new
            if (!$merged) {
                $existingThemes[] = $newTheme;
            }
        }

        return $existingThemes;
    }

    /**
     * Calculate similarity between two themes based on keywords
     */
    private function calculateThemeSimilarity(array $theme1, array $theme2): float
    {
        $keywords1 = $theme1['keywords'] ?? [];
        $keywords2 = $theme2['keywords'] ?? [];
        
        if (empty($keywords1) || empty($keywords2)) {
            return 0;
        }
        
        $intersection = array_intersect($keywords1, $keywords2);
        $union = array_unique(array_merge($keywords1, $keywords2));
        
        if (empty($union)) {
            return 0;
        }
        
        return count($intersection) / count($union);
    }

    /**
     * Combine two similar themes
     */
    private function combineThemes(array $theme1, array $theme2): array
    {
        // Combine keywords (unique, sorted by frequency)
        $allKeywords = array_merge($theme1['keywords'] ?? [], $theme2['keywords'] ?? []);
        $keywordCounts = array_count_values($allKeywords);
        arsort($keywordCounts);
        $combinedKeywords = array_slice(array_keys($keywordCounts), 0, 8);
        
        // Combine item counts
        $combinedItemCount = ($theme1['item_count'] ?? 0) + ($theme2['item_count'] ?? 0);
        
        // Combine sentiment distributions
        $combinedSentiment = [
            'positive' => ($theme1['sentiment_distribution']['positive'] ?? 0) + 
                         ($theme2['sentiment_distribution']['positive'] ?? 0),
            'neutral' => ($theme1['sentiment_distribution']['neutral'] ?? 0) + 
                        ($theme2['sentiment_distribution']['neutral'] ?? 0),
            'negative' => ($theme1['sentiment_distribution']['negative'] ?? 0) + 
                         ($theme2['sentiment_distribution']['negative'] ?? 0),
        ];
        
        // Generate new theme name based on combined keywords
        $newName = $this->generateCombinedThemeName($combinedKeywords);
        
        return [
            'name' => $newName,
            'keywords' => $combinedKeywords,
            'item_count' => $combinedItemCount,
            'sentiment_distribution' => $combinedSentiment,
            'item_indices' => array_merge($theme1['item_indices'] ?? [], $theme2['item_indices'] ?? [])
        ];
    }

    /**
     * Generate a theme name from combined keywords
     */
    private function generateCombinedThemeName(array $keywords): string
    {
        if (empty($keywords)) {
            return 'General Feedback';
        }
        
        // Take top 2-3 keywords for the name
        $topKeywords = array_slice($keywords, 0, min(3, count($keywords)));
        
        // Capitalize first letter of each keyword
        $capitalized = array_map('ucfirst', $topKeywords);
        
        // Join with " & " for a natural sounding name
        return implode(' & ', $capitalized);
    }

    /**
     * Store themes in database and create associations
     */
    private function storeThemes(array $themesData, $feedbackItems): void
    {
        DB::transaction(function () use ($themesData, $feedbackItems) {
            foreach ($themesData as $themeData) {
                // Create or update theme
                $theme = Theme::updateOrCreate(
                    [
                        'workspace_id' => $this->workspaceId,
                        'name' => $themeData['name']
                    ],
                    [
                        'keywords' => json_encode($themeData['keywords']),
                        'sentiment_distribution' => json_encode($themeData['sentiment_distribution']),
                        'item_count' => $themeData['item_count'],
                        'last_processed_at' => now(),
                    ]
                );
                
                // Attach feedback items to this theme
                if (!empty($themeData['item_indices'])) {
                    $itemIds = [];
                    foreach ($themeData['item_indices'] as $index) {
                        if (isset($feedbackItems[$index])) {
                            $itemIds[] = $feedbackItems[$index]->id;
                        }
                    }
                    
                    if (!empty($itemIds)) {
                        // Use sync to update associations (detach old, attach new)
                        $theme->feedbackItems()->syncWithoutDetaching($itemIds);
                    }
                }
            }
            
            // Clean up old themes that haven't been updated recently
            $this->cleanupOldThemes();
        });
    }

    /**
     * Remove themes that are no longer relevant
     */
    private function cleanupOldThemes(): void
    {
        // Delete themes that haven't been updated in 30 days and have no items
        Theme::where('workspace_id', $this->workspaceId)
            ->where('last_processed_at', '<', now()->subDays(30))
            ->where('item_count', 0)
            ->delete();
    }

    /**
     * Check if workspace has quota for AI processing
     */
    private function checkWorkspaceQuota(Workspace $workspace): bool
    {
        // This would check against workspace's AI processing quota
        // For now, we'll return true. Implement based on your billing plan.
        return true;
    }

    /**
     * Decrement workspace quota after processing
     */
    private function decrementWorkspaceQuota(Workspace $workspace, int $itemsProcessed): void
    {
        // This would decrement the workspace's AI processing quota
        // Implement based on your billing system
        // Example: $workspace->decrement('ai_credits', $itemsProcessed);
    }

    /**
     * Handle job failure with cleanup
     */
    public function failed(\Throwable $exception): void
    {
        Log::critical('ExtractFeedbackThemesJob failed after all retries', [
            'workspace_id' => $this->workspaceId,
            'error' => $exception->getMessage(),
            'exception' => get_class($exception)
        ]);
        
        // Could send notification to workspace admin here
        // Notification::send($workspace->owner, new ThemeExtractionFailed($this->workspaceId));
    }

    /**
     * Get the job's display name
     */
    public function displayName(): string
    {
        return 'Extract Feedback Themes';
    }

    /**
     * Get the job's tags for monitoring
     */
    public function tags(): array
    {
        return ['theme-extraction', 'workspace:' . $this->workspaceId, 'ai-processing'];
    }
}