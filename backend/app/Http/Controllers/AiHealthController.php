<?php

namespace App\Http\Controllers;

use App\Services\AiService;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Cache;

class AiHealthController extends Controller
{
    protected $aiService;

    public function __construct(AiService $aiService)
    {
        $this->aiService = $aiService;
    }

    /**
     * Check AI service health.
     */
    public function health(): JsonResponse
    {
        $health = $this->aiService->getHealthStatus();

        $testResult = null;
        try {
            $testResult = $this->aiService->analyzeSentiment('Test feedback for health check');
            $health['api_test_successful'] = true;
            $health['test_sentiment'] = $testResult['sentiment'];
            $health['test_provider'] = $testResult['provider'];
        } catch (\Exception $e) {
            $health['api_test_successful'] = false;
            $health['test_error'] = $e->getMessage();
        }

        return response()->json([
            'status' => 'operational',
            'timestamp' => now()->toISOString(),
            'services' => $health,
            'test_result' => $testResult,
        ]);
    }

    /**
     * Reset circuit breaker (admin only).
     */
    public function resetCircuitBreaker(): JsonResponse
    {
        Cache::forget('ai_service_failures');
        Cache::forget('ai_circuit_breaker_open');
        Cache::forget('ai_circuit_breaker_opened_at');

        return response()->json([
            'message' => 'Circuit breaker reset success',
            'timestamp' => now()->toISOString(),
        ]);
    }

    /**
     * Get AI Usage Statistics.
     */
    public function usage(): JsonResponse
    {
        $usage = 
        [
            'huggingface' => 
            [
                'calls_today' => Cache::get('ai_calls_huggingface_today', 0),
                'calls_this_hour' => Cache::get('ai_calls_huggingface_hour', 0),
                'failures_today' => Cache::get('ai_failures_huggingface_today', 0),
            ],
            'openrouter' =>
            [
                'calls_today' => Cache::get('ai_calls_openrouter_today', 0),
                'calls_this_hour' => Cache::get('ai_calls_openrouter_hour', 0),
                'failures_today' => Cache::get('ai_failures_openrouter_today', 0),
            ],
            'fallback' => [
                'calls_today' => Cache::get('ai_calls_feedback_today', 0),
                'percentage_today' => 0,
            ],
        ];

        $totalCalls = $usage['huggingface']['calls_today']
                    + $usage['openrouter']['calls_today']
                    + $usage['fallback']['calls_today'];
        
        if ($totalCalls > 0) {
            $usage['fallback']['percentage_today'] = ($usage['fallback']['calls_today'] / $totalCalls) * 100;
        }

        return response()->json([
            'timestamp' => now()->toISOString(),
            'total_calls_today' => $totalCalls,
            'services' => $usage,
        ]);
    }  
}
