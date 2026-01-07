<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;

class CsvUpload extends Model
{
    use HasFactory;

    protected $fillable = [
        'workspace_id',
        'user_id',
        'file_name',
        'file_path',
        'original_name',
        'total_rows',
        'processed_rows',
        'failed_rows',
        'status',
        'metadata',
    ];

    protected $casts = [
        'metadata' => 'array',
    ];

    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function feedbackItems(): HasMany
    {
        return $this->hasMany(FeedbackItem::class);
    }
}
