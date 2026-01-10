<?php

namespace App\Models;

use App\Enums\FeedbackSentiment;
use App\Enums\FeedbackStatus;
use App\Services\DashboardService;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\SoftDeletes;

class FeedbackItem extends Model
{
    use HasFactory, SoftDeletes;
    
    // Cache invalidation
    protected static function booted()
    {
        static::created(function ($feedbackItem) {
            // Invalidate dashboard cache when new feedback arrives
            app(DashboardService::class)->invalidateCache($feedbackItem->workspace_id);
        });
        
        static::updated(function ($feedbackItem) {
            if ($feedbackItem->isDirty('sentiment')) {
                app(DashboardService::class)->invalidateCache($feedbackItem->workspace_id);
            }
        });
    }

    /**
     * The attributes that are mass assignable.
     * 
     * @var array<int, string>
     */
    protected $fillable = [
        'workspace_id',
        'csv_upload_id',
        'source',
        'text',
        'sentiment',
        'sentiment_confidence',
        'themes',
        'metadata',
        'status',
        'error_message',
    ];

    /**
     * The attributes that should be cast.
     * 
     * @var array<string, string>
     */
    protected $casts = [
        'themes' => 'array',
        'metadata' => 'array',
        'sentiment_confidence' => 'float',
        'sentiment' => FeedbackSentiment::class,
        'status' => FeedbackStatus::class,
    ];

    /**
     * Get the workspace that owns the feedback item
     */
    public function workspace()
    {
        return $this->belongsTo(Workspace::class);
    }

    /**
     * Get the thems associate with the feedback item.
     */
    public function themes(): BelongsToMany
    {
        return $this->belongsToMany(Theme::class, 'feedback_item_theme')
            ->withTimestamps()
            ->withPivot('relevance_score')
            ->using(FeedbackItemTheme::class);
    }

    public function csvUpload()
    {
        return $this->belongsTo(CsvUpload::class);
    }

    /**
     * Scope: Get only positive feedback.
     */
    public function scopePositive($query)
    {
        return $query->where('sentiment', 'positive');
    }

    /**
     * Scope: Get only negative feedback.
     */
    public function scopeNegative($query)
    {
        return $query->where('sentiment', 'negative');
    }

    /**
     * Scope: Get only neutral feedback
     */
    public function scopeNeutral($query)
    {
        return $query->where('sentiment', 'neutral');
    }

    /**
     * Scope: Get processed feedback.
     */
    public function scopeProcessed($query)
    {
        return $query->where('status', 'processed');
    }

    /**
     * Scope: Search in feedback text.
     */
    public function scopeSearch($query, $searchTerm)
    {
        return $query->where('text', 'like', "{$searchTerm}%");
    }

    /**
     * Get themes as array.
     */
    public function getThemesArray(): array
    {
        return $this->themes ?? [];
    }

    /**
     * Add a theme to the themes array.
     */
    public function addTheme(string $theme): void
    {
        $themes = $this->themes ?? [];

        if (!in_array($theme, $themes)) {
            $themes[] = $theme;
            $this->themes = $themes;
        }
    }
}
