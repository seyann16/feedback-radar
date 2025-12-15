<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class TestItem extends WorkspaceModel
{
    protected $fillable = ['name', 'data'];

    // This model automatically gets:
    // 1. workspace_id filter on all queries
    // 2. Workspace relationship
    // 3. Current workspace context
}
