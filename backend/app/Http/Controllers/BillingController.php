<?php

namespace App\Http\Controllers;

use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Log;
use Laravel\Paddle\Cashier;

class BillingController extends Controller
{
    /**
     * Get billing information for workspace.
     * Returns current plan, subscription status, and available plans.
     */
    public function getBillingInfo(Request $request, Workspace $workspace)
    {
        // Check if user is workspace owner
        if (Auth::id() !== $workspace->owner_id) {
            return response()->json([
                'message' => 'Unauthorized: Only workspace owner can view billing',
            ], 403);
        }

        $currentPlan = $workspace->plan_type;
        $allPlans = config('billing.plans');
        $availablePlans = Workspace::getAvailablePlans();

        // Get subscription status from Paddle
        $subscription = $workspace->subscription();
        $subscriptionStatus = null;
        $subscriptionEndsAt = null;
        $isOnTrial = false;

        if ($subscription) {
            $subscriptionStatus = $subscription->status();
            $subscriptionEndsAt = $subscription->ends_at?->toIso8601String();
            $isOnTrial = $workspace->onTrial();
        }

        $planDetails = [];
        foreach ($availablePlans as $plan) {
            $planDetails[$plan] = [
                'name' => $allPlans[$plan]['name'] ?? ucfirst($plan),
                'description' => $allPlans[$plan]['description'] ?? '',
                'limits' => $allPlans[$plan]['limits'] ?? [],
                'features' => $allPlans[$plan]['features'] ?? [],
                'is_current' => $plan === $currentPlan,
                'paddle_plan_id' => $this->getPaddlePlanId($plan),
            ];
        }

        return response()->json([
            'current_plan' => $currentPlan,
            'quota_summary' => $workspace->getQuotaSummary(),
            'available_plans' => $planDetails,
            'subscription' => [
                'status' => $subscriptionStatus,
                'ends_at' => $subscriptionEndsAt,
                'on_trial' => $isOnTrial,
                'has_subscription' => $subscription !== null,
            ],
        ]);
    }

    /**
     * Initiate checkout for a plan upgrade.
     * Returns Paddle checkout URL.
     */
    public function checkout(Request $request, Workspace $workspace)
    {
        // Check if user is workspace owner
        if (Auth::id() !== $workspace->owner_id) {
            return response()->json([
                'message' => 'Unauthorized: Only workspace owner can upgrade',
            ], 403);
        }

        $request->validate([
            'plan' => 'required|string|in:pro,demo',
        ]);

        $plan = $request->input('plan');
        $paddlePlanId = $this->getPaddlePlanId($plan);

        if (!$paddlePlanId) {
            return response()->json([
                'message' => 'Plan not configured. Please contact support.',
            ], 400);
        }

        try {
            // Get user email for checkout
            $user = Auth::user();

            if (!$user || empty($user->email)) {
                return response()->json([
                    'message' => 'Cannot initiate checkout: your account has no email address.',
                ], 400);
            }

            // Cashier Paddle needs an email on the Billable model (Workspace) to create a customer
            if (empty($workspace->paddle_email)) {
                $workspace->forceFill([
                    'paddle_email' => $user->email,
                ])->save();
            }
            
            // Use subscribe() method which accepts price ID (plan ID)
            // subscribe() returns a checkout session object
            $checkout = $workspace->subscribe($paddlePlanId, 'default')
                ->returnTo(env('FRONTEND_URL', 'http://localhost:5173') . '/settings?checkout=success');

            // The checkout object should have a way to get the URL
            // Let's inspect it and try different approaches
            $checkoutUrl = null;
            
            if (is_object($checkout)) {
                // Try to get URL using reflection to see all available methods/properties
                $reflection = new \ReflectionObject($checkout);
                
                // Check for URL-related methods
                foreach ($reflection->getMethods() as $method) {
                    $methodName = strtolower($method->getName());
                    if (strpos($methodName, 'url') !== false && $method->getNumberOfParameters() === 0) {
                        try {
                            $checkoutUrl = $checkout->{$method->getName()}();
                            if (!empty($checkoutUrl) && is_string($checkoutUrl)) {
                                break;
                            }
                        } catch (\Exception $e) {
                            // Continue trying other methods
                        }
                    }
                }
                
                // If no method worked, check properties
                if (empty($checkoutUrl)) {
                    foreach ($reflection->getProperties() as $property) {
                        $property->setAccessible(true);
                        $propName = strtolower($property->getName());
                        if (strpos($propName, 'url') !== false) {
                            try {
                                $value = $property->getValue($checkout);
                                if (!empty($value) && is_string($value)) {
                                    $checkoutUrl = $value;
                                    break;
                                }
                            } catch (\Exception $e) {
                                // Continue
                            }
                        }
                    }
                }
                
                // Last resort: try to convert to array and look for URL
                if (empty($checkoutUrl)) {
                    try {
                        $array = json_decode(json_encode($checkout), true);
                        $checkoutUrl = $array['url'] ?? $array['checkout']['url'] ?? $array['data']['url'] ?? null;
                    } catch (\Exception $e) {
                        // Ignore
                    }
                }
            }

            if (empty($checkoutUrl) || !is_string($checkoutUrl)) {
                Log::error('Could not extract URL from checkout object', [
                    'checkout_type' => get_class($checkout ?? 'null'),
                    'checkout_data' => is_object($checkout) ? json_encode($checkout) : $checkout,
                ]);
                throw new \Exception('Checkout session created but could not extract URL. Checkout object type: ' . get_class($checkout ?? new \stdClass()));
            }

            Log::info('Paddle checkout initiated', [
                'workspace_id' => $workspace->id,
                'user_id' => $user->id,
                'plan' => $plan,
                'paddle_plan_id' => $paddlePlanId,
                'checkout_url' => $checkoutUrl,
            ]);

            return response()->json([
                'checkout_url' => $checkoutUrl,
                'message' => 'Redirecting to checkout...',
            ]);
        } catch (\Exception $e) {
            Log::error('Paddle checkout failed', [
                'workspace_id' => $workspace->id,
                'user_id' => Auth::id(),
                'plan' => $plan,
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                // Bubble a more useful error in local/testing; keep generic otherwise
                'message' => app()->environment('local', 'testing')
                    ? ('Failed to initiate checkout: ' . $e->getMessage())
                    : 'Failed to initiate checkout. Please try again.',
            ], 500);
        }
    }

    /**
     * Cancel subscription and downgrade to free plan.
     */
    public function cancelSubscription(Request $request, Workspace $workspace)
    {
        // Check if user is workspace owner
        if (Auth::id() !== $workspace->owner_id) {
            return response()->json([
                'message' => 'Unauthorized: Only workspace owner can cancel subscription',
            ], 403);
        }

        $subscription = $workspace->subscription();

        if (!$subscription) {
            return response()->json([
                'message' => 'No active subscription found',
            ], 404);
        }

        try {
            // Cancel subscription at period end
            $subscription->cancel();

            Log::info('Subscription cancelled', [
                'workspace_id' => $workspace->id,
                'user_id' => Auth::id(),
            ]);

            return response()->json([
                'message' => 'Subscription cancelled. You will retain access until the end of your billing period.',
                'subscription' => [
                    'status' => $subscription->status(),
                    'ends_at' => $subscription->ends_at?->toIso8601String(),
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Failed to cancel subscription', [
                'workspace_id' => $workspace->id,
                'user_id' => Auth::id(),
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'Failed to cancel subscription. Please contact support.',
            ], 500);
        }
    }

    /**
     * Resume a cancelled subscription.
     */
    public function resumeSubscription(Request $request, Workspace $workspace)
    {
        // Check if user is workspace owner
        if (Auth::id() !== $workspace->owner_id) {
            return response()->json([
                'message' => 'Unauthorized: Only workspace owner can resume subscription',
            ], 403);
        }

        $subscription = $workspace->subscription();

        if (!$subscription) {
            return response()->json([
                'message' => 'No subscription found',
            ], 404);
        }

        try {
            // Resume subscription
            $subscription->resume();

            Log::info('Subscription resumed', [
                'workspace_id' => $workspace->id,
                'user_id' => Auth::id(),
            ]);

            return response()->json([
                'message' => 'Subscription resumed successfully',
                'subscription' => [
                    'status' => $subscription->status(),
                ],
            ]);
        } catch (\Exception $e) {
            Log::error('Failed to resume subscription', [
                'workspace_id' => $workspace->id,
                'user_id' => Auth::id(),
                'error' => $e->getMessage(),
            ]);

            return response()->json([
                'message' => 'Failed to resume subscription. Please contact support.',
            ], 500);
        }
    }

    /**
     * Get Paddle plan ID for a given plan type.
     * 
     * @param string $planType
     * @return string|null
     */
    private function getPaddlePlanId(string $planType): ?string
    {
        return match($planType) {
            'pro' => env('PADDLE_PLAN_PRO_ID'),
            'demo' => env('PADDLE_PLAN_DEMO_ID'),
            default => null,
        };
    }
}
