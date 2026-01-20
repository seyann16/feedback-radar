<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Laravel\Paddle\Billable;

class Workspace extends Model
{
    use HasFactory, SoftDeletes, Billable;

    protected $fillable = [
        "name",
        "settings",
        "owner_id",
        "ai_calls_today",
        "ai_credits_used_this_month",
        "plan_type" // Added for tier system
    ];

    protected $casts = [
        "settings" => "array",
        "ai_calls_today" => "integer",
        "ai_credits_used_this_month" => "integer",
        "plan_type" => "string",
    ];

    /**
     * Cashier Paddle: email used to create / identify customer.
     * If paddle_email is missing, fall back to owner email.
     */
    public function paddleEmail(): ?string
    {
        return $this->paddle_email ?? $this->owner?->email;
    }

    /**
     * Get the owner of the workspace
     */
    public function owner(): BelongsTo
    {
        return $this->belongsTo(User::class, "owner_id");
    }

    /**
     * Get all users belonging to this workspace with their roles.
     */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class, "workspace_user")
            ->withPivot("role")
            ->withTimestamps();
    }

    public function themes(): BelongsToMany
    {
        return $this->belongsToMany(Theme::class);
    }

    public function aiQuotaLogs(): HasMany
    {
        return $this->hasMany(AIQuotaLog::class);
    }

    /**
     * Check if user has a specific role in this workspace
     */
    public function userHasRole(User $user, string $role): bool
    {
        $pivot = $this->users()->where("user_id", $user->id)->first()?->pivot;
        return $pivot && $pivot->role === $role;
    }

    /**
     * Increment AI calls counter atomically.
     */
    public function incrementAiCalls(): void
    {
        $this->newQuery()
            ->where("id", $this->id)
            ->lockForUpdate()
            ->increment("ai_calls_today");

        $this->refresh();
    }

    /**
     * Check if workspace has exceeded daily AI quota.
     */
    public function hasExceededAiQuota(): bool
    {
        return $this->ai_calls_today >= $this->daily_limit;
    }

    /**
     * Decrement AI calls with atomic lock to prevent race conditions.
     */
    public function decrementAiCalls(): bool
    {
        return DB::transaction(function () {
            $workspace = self::where("id", $this->id)->lockForUpdate()->first();
            $dailyLimit = $this->daily_limit;

            if ($workspace->ai_calls_today >= $dailyLimit) {
                return false;
            }

            $workspace->increment("ai_calls_today");
            $workspace->increment("ai_credits_used_this_month");

            return true;
        });
    }

    /**
     * Reset daily ai quota.
     * Called by schedules command at midnight.
     */
    public function resetAiQuota(): void
    {
        $this->update(["ai_calls_today" => 0]);

        Log::info("AI quota reset", [
            "workspace_id" => $this->id,
            "name" => $this->name,
            "plan" => $this->plan_type,
        ]);
    }

    /**
     * Get remaining AI calls for today.
     */
    public function getRemainingAiCalls(): int
    {
        return max(0, $this->daily_limit - $this->ai_calls_today);
    }

    /**
     * Check if workspace can make AI call.
     */
    public function canMakeAiCall(): bool
    {
        return $this->getRemainingAiCalls() > 0;
    }

    /**
     * Get plan limits for this workspace.
     */
    public function getPlanLimits(): array
    {
        $plan = $this->plan_type ?? 'free';
        return config("billing.plans.{$plan}.limits.ai_calls");
    }

    /**
     * Get daily limit based on plan.
     */
    public function getDailyLimitAttribute(): int
    {
        $limits = $this->getPlanLimits();
        return $limits['daily'] ?? 10; // Default to 10 if not configured
    }

    /**
     * Get monthly limit based on plan.
     */
    public function getMonthlyLimitAttribute(): int
    {
        $limits = $this->getPlanLimits();
        return $limits['monthly'] ?? 100; // Default to 100 if not configured
    }

    /**
     * Check if workspace is on Pro plan.
     */
    public function isPro(): bool
    {
        return $this->plan_type === 'pro';
    }

    /**
     * Check if workspace is on Demo plan.
     */
    public function isDemo(): bool
    {
        return $this->plan_type === 'demo';
    }

    /**
     * Get all available plans.
     */
    public static function getAvailablePlans(): array
    {
        return array_keys(config('billing.plans'));
    }

    /**
     * Upgrade workspace to a specific plan.
     * Syncs with Paddle subscription if workspace has one.
     * Note: Actual subscription changes should come from Paddle webhooks.
     * This method is for internal plan management.
     */
    public function upgradeToPlan(string $plan): bool
    {
        if (!in_array($plan, self::getAvailablePlans())) {
            Log::error("Attempted to upgrade to invalid plan", [
                "workspace_id" => $this->id,
                "plan" => $plan,
            ]);
            return false;
        }

        $this->update([
            'plan_type' => $plan,
            'ai_calls_today' => 0, // Reset daily counter on plan change
        ]);

        Log::info("Workspace upgraded to plan", [
            "workspace_id" => $this->id,
            "plan" => $plan,
            "has_paddle_subscription" => $this->subscription() !== null,
        ]);

        return true;
    }

    /**
     * Downgrade workspace to free plan.
     */
    public function downgradeToFree(): bool
    {
        return $this->upgradeToPlan('free');
    }

    /**
     * Get quota summary for display.
     */
    public function getQuotaSummary(): array
    {
        // Ensure plan_type is set (default to 'free' if null)
        $planType = $this->plan_type ?? 'free';
        
        // If plan_type was null, update it in the database
        if ($this->plan_type === null) {
            $this->update(['plan_type' => 'free']);
            $this->refresh();
        }
        
        $limits = $this->getPlanLimits();

        return [
            "plan_name" => config("billing.plans.{$planType}.name", ucfirst($planType)),
            "plan_type" => $planType,
            "monthly" => [
                "used" => $this->ai_credits_used_this_month ?? 0,
                "limit" => $this->monthly_limit,
                "remaining" => max(0, $this->monthly_limit - ($this->ai_credits_used_this_month ?? 0)),
                "percentage" => $this->monthly_limit > 0 ?
                    min(100, round((($this->ai_credits_used_this_month ?? 0) / $this->monthly_limit) * 100, 1)) : 0,
            ],
            "daily" => [
                "used" => $this->ai_calls_today ?? 0,
                "limit" => $this->daily_limit,
                "remaining" => $this->getRemainingAiCalls(),
                "percentage" => $this->daily_limit > 0 ?
                    min(100, round((($this->ai_calls_today ?? 0) / $this->daily_limit) * 100, 1)) : 0,
            ],
        ];
    }
}
