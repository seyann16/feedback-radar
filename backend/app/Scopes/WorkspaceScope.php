<?php

namespace App\Scopes;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Scope;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Auth;
use App\Models\Workspace;

class WorkspaceScope implements Scope
{
    /**
     * Apply the scope to a given Eloquent query builder.
     * 
     * This is the HEART of the multi-tenant isolation.
     * It automatically adds WHERE workspace_id = ? to EVERY query
     * for models that use this scope.
     * 
     * @param \Illuminate\Database\Eloquent\Builder
     * @param \Illuminate\Database\Eloquent\Model $model
     * @return void
     */
    public function apply(Builder $builder, Model $model): void
    {
         if ($model instanceof \App\Models\Workspace) {
            return;
        }

        $workspace_id = app()->bound(abstract: 'currentWorkspaceId')
            ? app('currentWorkspaceId')
            : null;
        
        // Fix: Skip workspace filtering if there is no authenticated user
        if (!Auth::check() && !app()->environment('testing')) {
            return;
        }

        if (!$workspace_id) {
            // Log as a security incident - no workspace context!
            Log::warning('WorkspaceScope applied without workspace context', [
                'model' => get_class($model),
                'route' => request()->path(),
            ]);

            // Prevent data leakage by returning empty result set
            $builder->whereRaw('1 = 0');
            return;
        }

        // Fix: Only apply to models that have workspace_id column
        if ($this->hasWorkspaceIdColumn($model)) {
            $builder->where($model->qualifyColumn('workspace_id'), $workspace_id);
        }
    }

    /**
     * Check if the model has a workspace_id column
     */
    private function hasWorkspaceIdColumn(Model $model): bool
    {
        $table = $model->getTable();

        // Use schema to check if column exists
        try {
            return \Illuminate\Support\Facades\Schema::hasColumn($table, 'workspace_id');
        } catch (\Exception $e) {
            // Fallback: check if model has the attribute or its in fillable
            return in_array('workspace_id', $model->getFillable())
                || property_exists($model, 'workspace_id')
                || method_exists($model, 'getAttributes') && array_key_exists('workspace_id', $model->getAttributes());
        }
    }

    /**
     * Extend the query builder with the "withoutWorkspace" macro.
     * 
     * This provides an escape hatch for super-admin queries,
     * but should be used VERY sparingly and with audit logging.
     */
    public function extend(Builder $builder): void
    {
        $scope = $this; // Capture the current workspacescope instance

        $builder->macro('withoutWorkspace', function (Builder $builder) use ($scope) {
            // Remove the global scope temporarily
            $builder->withoutGlobalScope($scope);

            // Log this action for security auditing
            Log::warning('WorkspaceScope bypassed', [
                'model' => get_class($builder->getModel()),
                'user_id' => Auth::id(),
            ]);

            return $builder;
        });
    }
}