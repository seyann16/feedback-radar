<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use App\Scopes\WorkspaceScope;

abstract class WorkspaceModel extends Model
{
    /**
     * The "booting" method of the model.
     * 
     * This automatically applies the WorkspaceScope to ALL queries
     * for any model that extends WorkspaceModel
     */
    public static function booted(): void
    {
        static::addGlobalScope(new WorkspaceScope);
    }

    /**
     * Get the workspace this model belongs to.
     * 
     * All workspace-scoped models must have a workspace_id column
     */
    public function workspace()
    {
        return $this->belongsTo(Workspace::class);
    }

    /**
     * Helper method to get the current workspace ID.
     * 
     * This is useful for setting workspace_id when creating
     * new records
     */
    protected function getCurrentWorkspaceId()
    {
        return app('currentWorkspaceId');
    }

    /**
     * Override the default save method to auto-set workspace_id
     */
    public function save(array $options = [])
    {
        // Only auto-set if creating not updating
        if (!$this->exists) {
            $workspaceId = $this->getCurrentWorkspaceId();

            if ($workspaceId && !$this->workspace_id) {
                $this->workspace_id = $workspaceId;
            }
        }

        return parent::save($options);
    }

    /**
     * Override create method for mass assignment
     */
    public static function create(array $attributes = [])
    {
        // Get workspace_id from context if not provided
        if (!isset($attributes['workspace_id'])) {
            $workspaceId = app('currentWorkspaceId');
            if ($workspaceId) {
                $attributes['workspace_id'] = $workspaceId;
            }
        }

        return static::query()->create($attributes);
    }
}
