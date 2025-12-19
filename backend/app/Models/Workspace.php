<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use App\Scopes\WorkspaceScope;

class Workspace extends Model
{
    use HasFactory, SoftDeletes;

    // Fix: Apply scope for this model
    protected static function booted()
    {
        static::addGlobalScope(new WorkspaceScope);
    }
    /**
     * The attributes that are mass assignable.
     * 
     * @var array<int, string>
     */
    protected $fillable = [
        'name',
        'settings',
        'owner_id',
    ];

    /**
     * The attributes that should be cast.
     * 
     * @var array<string, string>
     */
    protected $casts = [
        'settings' => 'array', // Automatically cast JSON to array
        'ai_calls_today' => 'integer',
    ];

    /**
     * Get the owner of the workspace
     * 
     * This is a one-to-many relationship: one workspace
     * has one owner (user)
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, 'owner_id');
    }

    /**
     * Get all users belonging to this workspace with their roles.
     * 
     * This is a many-to-many relationship through the pivot table
     */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, 'workspace_user')
            ->withPivot('role') // Include the role from pivot table
            ->withTimestamps(); // Include pivot timestamps
    }

    /**
     * Check if user has a specific role in this workspace
     * 
     * This is a helper method for role-based checks
     */
    public function userHasRole(User $user, string $role): bool 
    {
        $pivot = $this->users()->where('user_id', $user->id)->first()?->pivot;
        return $pivot && $pivot->role === $role;
    }

    /**
     * Increment AI calls counter atomically.
     * 
     * Uses database locking to prevent race conditions
     * Critical for quota enforcement
     */
    public function incrementAiCalls(): void
    {
        // Use lockForUpdate to prevent concurrent increments from exceeding quota
        $this->newQuery()
            ->where('id', $this->id)
            ->lockForUpdate()
            ->increment('ai_calls_today');
        
        // Refresh the model to get updated value
        $this->refresh();
    }

    /**
     * Check if workspace has exceeded daily AI quota.
     * 
     * @param int $dailyLimit The daily limit (default 100)
     */
    public function hasExceededAiQuota(int $dailyLimit = 100): bool
    {
        return $this->ai_calls_today >= $dailyLimit;
    }
}
