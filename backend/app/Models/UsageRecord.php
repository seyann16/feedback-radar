<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;

class UsageRecord extends WorkspaceModel
{
    use HasFactory;

    public $timestamps = false;

    protected $fillable = [
        'workspace_id',
        'metric',
        'count',
        'context',
    ];

    protected $casts = [
        'context' => 'array',
        'count' => 'integer',
        'recorded_at' => 'datetime',
    ];

    // Auto-fill the time when creating
    protected static function boot()
    {
        parent::boot();

        static::creating(function ($model) {
            if (is_null($model->recorded_at)) {
                $model->recorded_at = now();
            }
        });
    }

    /**
     * Record an AI call usage.
     */
    public static function recordAiCall(int $workspaceId, string $feedbackText, string $provider = 'huggingface'): self
    {
        return self::create([
            'workspace_id' => $workspaceId,
            'metric' => 'ai_calls',
            'count' => 1,
            'context' => [
                'provider' => $provider,
                'text_length' => strlen($feedbackText),
                'estimated_cost' => 0, // Free tier
            ],
        ]);
    }

    /**
     * Record a CSV upload.
     */
    public static function recordCsvUpload(int $workspaceId, string $fileName, int $rowCount): self
    {
        return self::create([
            'workspace_id' => $workspaceId,
            'metric' => 'csv_uploads',
            'count' => 1,
            'context' => [
                'file_name' => $fileName,
                'row_count' => $rowCount,
            ],
        ]);
    }

    /**
     * Get total AI calls for a worksapce today.
     */
    public static function getTodayAiCalls(int $workspaceId): int
    {
        return self::where('workspace_id', $workspaceId)
            ->where('metric', 'ai_calls')
            ->whereDate('recorded_at', today())
            ->sum('count');
    }

    /**
     * Get workspace usage summary.
     */
    public static function getWorkspaceUsage(int $workspaceId, string $period = 'today'): array
    {
        $query = self::where('workspace_id', $workspaceId);

        if ($period === 'today') {
            $query->whereDate('recorded_date', today());
        } elseif ($period === 'this_week') {
            $query->whereBetween('recorded_at', [now()->startOfWeek(), now()->endOfWeek()]);
        } elseif ($period === 'this_month') {
            $query->whereBetween('recorded_at', [now()->startOfMonth(), now()->endOfMonth()]);
        }

        $results = $query->get();

        return [
            'ai_calls' => $results->where('metric', 'ai_calls')->sum('count'),
            'csv_uploads' => $results->where('metric', 'csv_uploads')->count(),
            'total_records' => $results->count(),
        ];
    }
}
