<?php

namespace App\Http\Controllers;

use App\Models\Workspace;
use App\Http\Controllers\Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;

class MockBillingController extends Controller
{
    /**
     * Upgrade workspace to Pro plan (mock endpoint)
     */
    public function upgradeToPro(Request $request, Workspace $workspace)
    {
        // Check if user is workspace owner
        if (Auth::id() !== $workspace->owner_id) {
            return response()->json([
                'message' => 'Unauthorized: Only workspace owner can upgrade',
            ], 403);
        }

        // Perform mock upgrade
        $success = $workspace->upgradeToPlan('pro');
        
        if (!$success) {
            return response()->json([
                'message' => 'Failed to upgrade workspace',
            ], 500);
        }

        Log::info('Mock upgrade to Pro completed', [
            'user_id' => Auth::id(),
            'workspace_id' => $workspace->id,
        ]);

        return response()->json([
            'message' => 'Workspace successfully upgraded to Pro!',
            'workspace' => $workspace->fresh(),
            'quota' => $workspace->getQuotaSummary(),
        ]);
    }

    /**
     * Upgrade workspace to Demo plan
     */
    public function upgradeToDemo(Request $request, Workspace $workspace)
    {
        if (Auth::id() !== $workspace->owner_id) {
            return response()->json([
                'message' => 'Unauthorized: Only workspace owner can upgrade',
            ], 403);
        }

        $success = $workspace->upgradeToPlan('demo');
        
        if (!$success) {
            return response()->json([
                'message' => 'Failed to upgrade to Demo',
            ], 500);
        }

        return response()->json([
            'message' => 'Workspace set to Demo plan!',
            'workspace' => $workspace->fresh(),
            'quota' => $workspace->getQuotaSummary(),
        ]);
    }

    /**
     * Downgrade workspace to Free plan
     */
    public function downgradeToFree(Request $request, Workspace $workspace)
    {
        if (Auth::id() !== $workspace->owner_id) {
            return response()->json([
                'message' => 'Unauthorized: Only workspace owner can downgrade',
            ], 403);
        }

        $success = $workspace->downgradeToFree();
        
        if (!$success) {
            return response()->json([
                'message' => 'Failed to downgrade',
            ], 500);
        }

        return response()->json([
            'message' => 'Workspace downgraded to Free plan',
            'workspace' => $workspace->fresh(),
            'quota' => $workspace->getQuotaSummary(),
        ]);
    }

    /**
     * Get billing info for workspace
     */
    public function getBillingInfo(Request $request, Workspace $workspace)
    {
        $currentPlan = $workspace->plan_type;
        $allPlans = config('billing.plans');
        $availablePlans = Workspace::getAvailablePlans();

        $planDetails = [];
        foreach ($availablePlans as $plan) {
            $planDetails[$plan] = [
                'name' => $allPlans[$plan]['name'] ?? ucfirst($plan),
                'description' => $allPlans[$plan]['description'] ?? '',
                'limits' => $allPlans[$plan]['limits'] ?? [],
                'features' => $allPlans[$plan]['features'] ?? [],
                'is_current' => $plan === $currentPlan,
            ];
        }

        return response()->json([
            'current_plan' => $currentPlan,
            'quota_summary' => $workspace->getQuotaSummary(),
            'available_plans' => $planDetails,
        ]);
    }

    /**
     * Reset workspace quota (for demo/testing)
     */
    public function resetQuota(Request $request, Workspace $workspace)
    {
        // Only allow in development or by admins
        if (!app()->environment('local', 'testing') && !Auth::user()->is_admin) {
            return response()->json([
                'message' => 'This endpoint is only available in development',
            ], 403);
        }

        $workspace->update([
            'ai_calls_today' => 0,
            'ai_credits_used_this_month' => 0,
        ]);

        return response()->json([
            'message' => 'Quota reset successfully',
            'quota' => $workspace->getQuotaSummary(),
        ]);
    }
}
