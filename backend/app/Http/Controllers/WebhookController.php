<?php

namespace App\Http\Controllers;

use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Laravel\Paddle\Events\WebhookReceived;
use Laravel\Paddle\Http\Controllers\WebhookController as CashierWebhookController;

class WebhookController extends CashierWebhookController
{
    /**
     * Handle a Paddle webhook call.
     *
     * @param  \Illuminate\Http\Request  $request
     * @return \Illuminate\Http\Response
     */
    public function __invoke(Request $request)
    {
        $payload = $request->all();
        $eventType = $payload['event_type'] ?? null;

        Log::info('Paddle webhook received', [
            'event_type' => $eventType,
            'payload' => $this->sanitizePayload($payload),
        ]);

        // Handle subscription events
        switch ($eventType) {
            case 'subscription.created':
                $this->handleSubscriptionCreated($payload);
                break;
            
            case 'subscription.updated':
                $this->handleSubscriptionUpdated($payload);
                break;
            
            case 'subscription.cancelled':
                $this->handleSubscriptionCancelled($payload);
                break;
            
            case 'subscription.payment_succeeded':
                $this->handlePaymentSucceeded($payload);
                break;
            
            case 'subscription.payment_failed':
                $this->handlePaymentFailed($payload);
                break;
        }

        // Call parent handler for default Cashier behavior
        return parent::__invoke($request);
    }

    /**
     * Handle subscription created event.
     */
    protected function handleSubscriptionCreated(array $payload): void
    {
        $subscriptionId = $payload['data']['id'] ?? null;
        $customerId = $payload['data']['customer_id'] ?? null;
        $planId = $payload['data']['items'][0]['price_id'] ?? null;

        if (!$customerId || !$planId) {
            Log::warning('Invalid subscription.created payload', ['payload' => $payload]);
            return;
        }

        // Find workspace by Paddle customer ID
        $workspace = Workspace::where('paddle_id', $customerId)->first();

        if (!$workspace) {
            Log::warning('Workspace not found for Paddle customer', [
                'customer_id' => $customerId,
            ]);
            return;
        }

        // Determine plan type from Paddle plan ID
        $planType = $this->getPlanTypeFromPaddleId($planId);
        
        if ($planType) {
            $workspace->upgradeToPlan($planType);
            
            Log::info('Workspace upgraded via webhook', [
                'workspace_id' => $workspace->id,
                'plan_type' => $planType,
                'subscription_id' => $subscriptionId,
            ]);
        }
    }

    /**
     * Handle subscription updated event.
     */
    protected function handleSubscriptionUpdated(array $payload): void
    {
        $customerId = $payload['data']['customer_id'] ?? null;
        $planId = $payload['data']['items'][0]['price_id'] ?? null;
        $status = $payload['data']['status'] ?? null;

        if (!$customerId || !$planId) {
            return;
        }

        $workspace = Workspace::where('paddle_id', $customerId)->first();

        if (!$workspace) {
            return;
        }

        // Update plan if changed
        $planType = $this->getPlanTypeFromPaddleId($planId);
        if ($planType && $workspace->plan_type !== $planType) {
            $workspace->upgradeToPlan($planType);
        }

        // If subscription is cancelled, downgrade to free at period end
        if ($status === 'cancelled' || $status === 'past_due') {
            // Don't downgrade immediately - let it expire naturally
            // The subscription.cancelled event will handle downgrade
        }
    }

    /**
     * Handle subscription cancelled event.
     */
    protected function handleSubscriptionCancelled(array $payload): void
    {
        $customerId = $payload['data']['customer_id'] ?? null;

        if (!$customerId) {
            return;
        }

        $workspace = Workspace::where('paddle_id', $customerId)->first();

        if (!$workspace) {
            return;
        }

        // Downgrade to free plan
        $workspace->downgradeToFree();

        Log::info('Workspace downgraded via webhook', [
            'workspace_id' => $workspace->id,
            'reason' => 'subscription_cancelled',
        ]);
    }

    /**
     * Handle successful payment event.
     */
    protected function handlePaymentSucceeded(array $payload): void
    {
        $customerId = $payload['data']['customer_id'] ?? null;

        if (!$customerId) {
            return;
        }

        $workspace = Workspace::where('paddle_id', $customerId)->first();

        if (!$workspace) {
            return;
        }

        Log::info('Payment succeeded for workspace', [
            'workspace_id' => $workspace->id,
            'amount' => $payload['data']['amount'] ?? null,
        ]);

        // Reset quota on successful payment (optional - depends on business logic)
        // $workspace->update(['ai_calls_today' => 0]);
    }

    /**
     * Handle failed payment event.
     */
    protected function handlePaymentFailed(array $payload): void
    {
        $customerId = $payload['data']['customer_id'] ?? null;

        if (!$customerId) {
            return;
        }

        $workspace = Workspace::where('paddle_id', $customerId)->first();

        if (!$workspace) {
            return;
        }

        Log::warning('Payment failed for workspace', [
            'workspace_id' => $workspace->id,
            'amount' => $payload['data']['amount'] ?? null,
        ]);

        // Optionally send notification or restrict access
    }

    /**
     * Get plan type from Paddle plan ID.
     */
    protected function getPlanTypeFromPaddleId(string $paddlePlanId): ?string
    {
        $proPlanId = env('PADDLE_PLAN_PRO_ID');
        $demoPlanId = env('PADDLE_PLAN_DEMO_ID');

        if ($paddlePlanId === $proPlanId) {
            return 'pro';
        }

        if ($paddlePlanId === $demoPlanId) {
            return 'demo';
        }

        return null;
    }

    /**
     * Sanitize payload for logging (remove sensitive data).
     */
    protected function sanitizePayload(array $payload): array
    {
        $sanitized = $payload;
        
        // Remove sensitive fields if present
        unset($sanitized['data']['card']['last4']);
        unset($sanitized['data']['card']['type']);
        
        return $sanitized;
    }
}
