<?php

namespace App\Models;

use App\Scopes\WorkspaceScope;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;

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

    /**
     * Decrement AI calls with atomic lock to prevent race conditions.
     * 
     * @param int $amount Amount to decrement (default: 1)
     * @return bool True if successful, false if quota would be exceeded
     */
    public function decrementAiCalls(int $dailyLimit = 100): bool
    {
        // Use database transaction with row lock
        return DB::transaction(function () use ($dailyLimit) {
            // Lock the row for update
            $workspace = self::where('id', $this->id)
                ->lockForUpdate()
                ->first();

            // Check if decrement would go below 0
            if ($workspace->ai_calls_today >= $dailyLimit) {
                return false;
            }

            // Perform increment usage
            $workspace->increment('ai_calls_today');

            return true;
        });
    }

    /**
     * Reset daily ai quota.
     * Called by schedules command at midnight.
     */
    public function resetAiQuota(): void
    {
        $this->update(['ai_calls_today' => 0]);

        Log::info('AI quota reset', [
            'workspace_id' => $this->id,
            'name' => $this->name,
        ]);
    }

    /**
     * Get remaining AI calls for today.
     */
    public function getRemainingAiCalls(): int
    {
        $dailyLimit = 100;
        return max(0, $dailyLimit - $this->ai_calls_today);
    }

    /**
     * Check if workspace can make AI call.
     */
    public function canMakeAiCall(): bool
    {
        return $this->getRemainingAiCalls() > 0;
    }

    /**
     * Make AI call with quota check.
     * 
     * @param callable $aiCall Function that makes the actual AI call
     * @return mixed Result of AI call or null if quota exceeded
     */
    public function makeAiCall(callable $aiCall) 
    {
        if (!$this->canMakeAiCall()) {
            Log::warning('AI quota exceeded', [
                'workspace_id' => $this->id,
                'ai_calls_today' => $this->ai_calls_today,
            ]);
            return null;
        }

        // Decrement quota atomically
        if (! $this->decrementAiCalls()) {
            return null;
        }

        // Record usage
        UsageRecord::recordAiCall($this->id, 'ai_call_made');

        // Make the AI call
        try {
            $result = $aiCall();

            Log::info('AI call successful', [
                'workspace_id' => $this->id,
                'remaining_calls' => $this->getRemainingAiCalls(),
            ]);

            return $result;
        } catch (\Exception $e) {
            // If ai call fails, refund the quota
            // $this->incrementAiCalls();
            Log::error('AI call failed', [
                'workspace_id' => $this->id,
                'error' => $e->getMessage(),
            ]);

            DB::transaction(function () {
                $workspace = self::where('id', $this->id)
                    ->lockForUpdate()
                    ->first();

                if ($workspace->ai_calls_today > 0) {
                    $workspace->decrement('ai_calls_today');
                }
            });
            
            throw $e;
        }
    }
}
