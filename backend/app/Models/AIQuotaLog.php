<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class AIQuotaLog extends Model
{
    protected $fillable = [
        'workspace_id',
        'operation',
        'cost_units',
        'metadata',
    ];

    protected $casts = [
        'metadata' => 'array',
        'cost_units' => 'integer',
    ];

    /**
     * Get the workspace that generated this log.
     */
    public function workspace(): BelongsTo
    {
        return $this->belongsTo(Workspace::class);
    }
}
