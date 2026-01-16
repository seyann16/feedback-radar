<?php

namespace App\Jobs;

use App\Models\FeedbackItem;
use App\Models\Theme;
use App\Models\Workspace;
use App\Services\ThemeExtractionService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

class BatchThemeExtraction implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;
    
    public $timeout = 3600; // 1 hour
    public $tries = 3;
    public $backoff = [300, 900]; // 5 min, 15 min
    
    protected int $workspaceId;
    protected bool $forceRecluster;
    protected int $maxThemes;
    
    public function __construct(
        int $workspaceId,
        bool $forceRecluster = false,
        int $maxThemes = 15
    ) {
        $this->workspaceId = $workspaceId;
        $this->forceRecluster = $forceRecluster;
        $this->maxThemes = $maxThemes;
    }
    
    public function handle(ThemeExtractionService $themeService): void
    {
        Log::info('Starting batch theme extraction', [
            'workspace_id' => $this->workspaceId,
            'force_recluster' => $this->forceRecluster
        ]);
        
        $workspace = Workspace::find($this->workspaceId);
        
        if (!$workspace) {
            Log::error('Workspace not found for theme extraction', [
                'workspace_id' => $this->workspaceId,
            ]);
            return;
        }
        
        try {
            // Get all feedback items that need themes
            $query = FeedbackItem::where('workspace_id', $this->workspaceId)
                ->where('status', 'processed')
                ->where(function ($q) {
                    $q->doesntHave('themes')
                      ->orWhereHas('themes', null, '=', 0);
                });
                
            if (!$this->forceRecluster) {
                // Only get items from the last 30 days by default
                $query->where('created_at', '>=', now()->subDays(30));
            }
            
            $feedbackItems = $query->get();
            
            if ($feedbackItems->isEmpty()) {
                Log::info('No feedback items need theme extraction', [
                    'workspace_id' => $this->workspaceId,
                ]);
                return;
            }
            
            // Check if we should recluster existing themes
            $shouldRecluster = $this->shouldRecluster($workspace, $feedbackItems->count());
            
            if ($shouldRecluster || $this->forceRecluster) {
                $this->performFullReclustering($themeService, $workspace, $feedbackItems);
            } else {
                $this->assignToExistingThemes($workspace, $feedbackItems);
            }
            
            Log::info('Batch theme extraction completed', [
                'workspace_id' => $this->workspaceId,
                'items_processed' => $feedbackItems->count(),
                'full_reclustering' => $shouldRecluster || $this->forceRecluster,
            ]);
        } catch (\Exception $e) {
            Log::error('Batch theme extraction failed', [
                'workspace_id' => $this->workspaceId,
                'error' => $e->getMessage(),
            ]);
            throw $e;
        }
    }
    
    private function shouldRecluster(Workspace $workspace, int $newItemCount): bool
    {
        // If we have no themes yet, definitely recluster
        $themeCount = Theme::where('workspace_id', $workspace->id)->count();
        if ($themeCount === 0) {
            return true;
        }
        
        // Get the most recent theme update
        $latestThemeUpdate = Theme::where('workspace_id', $workspace->id)
            ->max('last_processed_at');
            
        // If never updated or older than 7 days, recluster
        if (!$latestThemeUpdate || $latestThemeUpdate->diffInDays(now()) > 7) {
            return true;
        }
        
        // If we have many new items (more than 20% of the existing), recluster
        $totalItems = FeedbackItem::where('workspace_id', $workspace->id)
            ->where('status', 'processed')
            ->count();
            
        $existingThemedItems = DB::table('feedback_item_theme')
            ->join('themes', 'themes.id', '=', 'feedback_item_theme.theme_id')
            ->where('themes.workspace_id', $workspace->id)
            ->count();
            
        $unthemedItems = $totalItems - $existingThemedItems;
        
        return ($unthemedItems / max(1, $totalItems)) > 0.2; // 20% threshold
    }
 
    private function performFullReclustering(ThemeExtractionService $themeService, Workspace $workspace, $feedbackItems): void
    {
        DB::transaction(function () use ($themeService, $workspace, $feedbackItems) {
            // Clear all existing theme associations
            foreach ($feedbackItems as $item) {
                $item->themes()->detach();
            }
            
            // Delete old themes
            Theme::where('workspace_id', $workspace->id)->delete();
            
            // Extract new themes
            $themes = $themeService->extractThemes($feedbackItems, $this->maxThemes);
            
            // Create themes and associations
            foreach ($themes as $themeData) {
                $theme = Theme::create([
                    'workspace_id' => $workspace->id,
                    'name' => $themeData['name'],
                    'keywords' => $themeData['keywords'],
                    'sentiment_distribution' => $themeData['sentiment_distribution'],
                    'item_count' => $themeData['item_count'],
                    'last_processed_at' => now(),
                ]);
                
                foreach ($themeData['item_indices'] as $itemIndex) {
                    if (isset($feedbackItems[$itemIndex])) {
                        $theme->feedbackItems()->attach($feedbackItems[$itemIndex]->id, [
                            'relevance_score' => 1.0,
                        ]);
                    }
                }
            }
        });
    }
    
    private function assignToExistingThemes(Workspace $workspace, $feedbackItems): void
    {
        $existingThemes = Theme::where('workspace_id', $workspace->id)->get();
        
        if ($existingThemes->isEmpty()) {
            return;
        }
        
        $assignedCount = 0;
        
        foreach ($feedbackItems as $item) {
            // Skip if already has themes
            if ($item->themes()->count() > 0) {
                continue;
            }
            
            $bestTheme = null;
            $bestScore = 0;
            
            // Find the most similar theme
            foreach ($existingThemes as $theme) {
                $keywords = $theme->keywords ?? [];
                if (empty($keywords)) continue;
                
                // Simple keyword matching
                $itemWords = array_map('strtolower', str_word_count($item->text, 1));
                $matchingKeywords = array_intersect($keywords, $itemWords);
                
                $score = count($matchingKeywords) / max(1, count($keywords));
                
                if ($score > $bestScore && $score > 0.3) {
                    $bestScore = $score;
                    $bestTheme = $theme;
                }
            }
            
            if ($bestTheme) {
                $bestTheme->feedbackItems()->attach($item->id, [
                    'relevance_score' => $bestScore,
                ]);
                $bestTheme->increment('item_count');
                $assignedCount++;
            }
        }
        
        Log::info('Assigned items to existing themes', [
            'workspace_id' => $workspace->id,
            'assigned_count' => $assignedCount,
        ]);
    }
    
    public function failed(\Throwable $exception): void
    {
        Log::critical('BatchThemeExtraction job failed', [
            'workspace_id' => $this->workspaceId,
            'error' => $exception->getMessage(),
        ]);
    }
}
