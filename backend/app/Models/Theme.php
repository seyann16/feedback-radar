<?php

namespace App\Models;

use App\Services\DashboardService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Carbon;

class Theme extends Model
{
    use HasFactory, SoftDeletes;
    
    protected static function booted()
    {
        static::updated(function ($theme) {
            app(DashboardService::class)->invalidateCache($theme->workspace_id);
        });
    }

    protected $fillable =
    [
        'workspace_id',
        'name',
        'keywords',
        'sentiment_distribution',
        'item_count',
        'last_processed_at',
    ];

    protected $casts = 
    [
        'keywords' => 'array',
        'sentiment_distribution' => 'array',
        'last_processed_at' => 'datetime',
        'item_count' => 'integer',
    ];

    /**
     * Get the workspace that owns the theme
     */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    /**
     * Get the feedback items associated with the theme.
     */
    public function feedbackItems(): BelongsToMany
    {
        return $this->belongsToMany(FeedbackItem::class, 'feedback_item_theme')
            ->withTimestamps()
            ->withPivot('relevance_score')
            ->using(FeedbackItemTheme::class);
    }

    /**
     * Scope: Get themes with specific sentiment.
     */
    public function scopeWithSentiment($query, string $sentiment)
    {
        return $query->whereJsonContains('sentiment_distribution->' . $sentiment, '>', 0);
    }

    /**
     * Scope: Get themes updated recently.
     */
    public function scopeRecent($query, int $days = 7)
    {
        return $query->where('last_processed_at', '>=', Carbon::now()->subDays($days));
    }

    /**
     * Scope: Get themes with minimum item count.
     */
    public function scopePopular($query, int $minItems= 5)
    {
        return $query->where('item_count', '>=', $minItems);
    }

    /**
     * Scope: Search themes by name or keywords.
     */
    public function scopeSearch($query, string $searchTerm)
    {
        return $query->where('name', 'like', "%{$searchTerm}%")
            ->orWhereJsonContains('keywords', $searchTerm);
    }

    /**
     * Get the dominant sentiment for this theme.
     */
    public function getDominantSentimentAttribute(): string
    {
        $distribution = $this->sentiment_distribution ?? 
            [
                'positive' => 0,
                'neutral' => 0,
                'negative' => 0
            ];

        arsort($distribution);
        return array_key_first($distribution) ?? 'neutral';
    }

    /**
     * Get sentiment percentage for a specific sentiment.
     */
    public function getSentimentPercentage(string $sentiment): float
    {
        $distribution = $this->sentiment_distribution ?? 
            [
                'positive' => 0,
                'neutral' => 0,
                'negative' => 0
            ];

        $total = array_sum($distribution);

        if ($total === 0) {
            return 0;
        }

        return ($distribution[$sentiment] ?? 0) / $total * 100;
    }

    /**
     * Add feedback item to this theme.
     */
    public function addFeedbackItem(FeedbackItem $feedbackItem, float $relevanceScore = 1.0): void
    {
        $this->feedbackItems()->syncWithoutDetaching([
            $feedbackItem->id => ['relevance_score' => $relevanceScore]
        ]);

        $this->increment('item_count');
        $this->updateSentimentDistribution();
    }

    /**
     * Remove feedback item from this theme.
     */
    public function removeFeedbackItem(FeedbackItem $feedbackItem): void
    {
        $this->feedbackItems()->detach($feedbackItem->id);

        if ($this->item_count > 0) {
            $this->decrement('item_count');
        }

        $this->updateSentimentDistribution();
    }

    /**
     * Update sentiment distribution based on associated feedback items.
     */
    public function updateSentimentDistribution(): void
    {
        $sentimentCounts = 
        [
            'positive' => 0,
            'neutral' => 0,
            'negative' => 0
        ];

        foreach ($this->feedbackItems() as $feedbackItem)
        {
            $sentiment = $feedbackItem->sentiment->value ?? 'neutral';
            $sentimentCounts[$sentiment]++;
        }

        $this->update([
            'sentiment_distribution' => $sentimentCounts,
            'last_processed_at' => now(),
        ]);
    }

    /**
     * Check if theme is stale.
     */
    public function isStale(int $days = 30): bool
    {
        if (!$this->last_processed_at) {
            return true;
        }

        return $this->last_processed_at->lt(Carbon::now()->subDays($days));
    }

    /**
     * Merge another theme into this one.
     */
    public function mergeWith(Theme $otherTheme): void
    {
        // Merge keywords
        $currentKeywords = $this->keywords ?? [];
        $otherKeywords = $otherTheme->keyWords ?? [];
        $mergedKeywords = array_unique(array_merge($currentKeywords, $otherKeywords));

        // Keep only top 8 keywords by sorting them appropriately.
        $mergedKeywords = array_slice($mergedKeywords, 0, 8);

        // Merge sentiment distribution
        $currentSentiment = $this->sentiment_distribution ?? [ 'positive' => 0, 'neutral' => 0, 'negative' => 0 ];
        $otherSentiment = $otherTheme->sentiment_distribution ?? [ 'positive' => 0, 'neutral' => 0, 'negative' => 0 ];

        $mergedSentiment = 
        [
            'positive' => $currentSentiment['positive'] + $otherSentiment['positive'],
            'neutral' => $currentSentiment['neutral'] + $otherSentiment['neutral'],
            'negative' => $currentSentiment['negative'] + $otherSentiment['negative']
        ];

        // Update this theme
        $this->update([
            'keywords' => $mergedKeywords,
            'sentiment_distribution' => $mergedSentiment,
            'item_count' => $this->item_count + $otherTheme->item_count,
            'last_processed_at' => now(),
        ]);

        // Move all feedback items
        foreach ($otherTheme->feedbackItems as $feedbackItem) {
            $this->addFeedbackItem($feedbackItem);
        }

        // Delete the other theme
        $otherTheme->delete();
    }
}
