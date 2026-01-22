<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;

class TestItem extends WorkspaceModel
{   
    use HasFactory;

    protected $fillable = ['name', 'data', 'workspace_id'];

    // This model automatically gets:
    // 1. workspace_id filter on all queries
    // 2. Workspace relationship
    // 3. Current workspace context
}
