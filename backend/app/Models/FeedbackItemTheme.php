<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Relations\Pivot;

class FeedbackItemTheme extends Pivot
{
    protected $table = 'feedback_item_theme';

    protected $casts = [
        'relevance_score' => 'float',
        'created_at' => 'datetime',
        'updated_at' => 'datetime'
    ];
}
