<?php

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Cache;

class AiService
{
    private $huggingFaceToken;

    public function __construct()
    {
        $this->huggingFaceToken = config('services.huggingface.token');
    }
    
    /**
     * Analyze sentiment of text using hugging face api
     */
    public function analyzeSentiment(string $text): array
    {
        // Check circuit breaker
        if ($this->isCircuitBreakerOpen()) {
            Log::warning('Circuit breaker open, using fallback sentiment analysis');
            return $this->fallbackSentimentAnalysis($text);
        }

        try {
            // TODO: Real HuggingFace API
            return $this->mockSentimentAnalysis($text);
        } catch (\Exception $e) {
            Log::error('AI sentiment analysis failed', [
                'error' => $e->getMessage(),
                'text_length' => strlen($text),
            ]);
            
            // Record failure for circuit breaker
            $this->recordFailure();

            // Fallback to keyword analysis
            return $this->fallbackSentimentAnalysis($text);
        }
    }

    /**
     * Extract themes/keywords from text.
     */
    public function extractThemes(string $text): array
    {
        // Simple keyword extraction for MVP
        $text = strtolower($text);

        // Common feedback themes
        $themeKeywords = [
            'login' => 'authentication',
            'password' => 'authentication',
            'sign in' => 'authentication',
            'crash' => 'stability',
            'bug' => 'stability',
            'freeze' => 'stability',
            'slow' => 'performance',
            'lag' => 'performance',
            'feature' => 'features',
            'update' => 'features',
            'design' => 'ui_ux',
            'interface' => 'ui_ux',
            'price' => 'pricing',
            'cost' => 'pricing',
            'expensive' => 'pricing',
            'support' => 'customer_service',
            'help' => 'customer_service',
            'service' => 'customer_service',
        ];

        $themes = [];
        foreach ($themeKeywords as $keyword => $theme) {
            if (str_contains($text, $keyword)) {
                $themes[] = $theme;
            }
        }

        // Remove duplicates and limit to top 5
        $themes = array_unique($themes);
        $themes = array_slice($themes, 0, 5);

        return $themes;
    }

    /**
     * Mock sentiment analysis for development.
     */
    private function mockSentimentAnalysis(string $text): array
    {
        $positiveWords = ['great', 'good', 'excellent', 'awesome', 'love', 'best', 'perfect', 'happy', 'thanks', 'helpful'];
        $negativeWords = ['bad', 'terrible', 'awful', 'hate', 'worst', 'sad', 'angry', 'problem', 'issue', 'crash', 'bug', 'broken'];

        $text = strtolower($text);
        $positiveCount = 0;
        $negativeCount = 0;

        foreach ($positiveWords as $word) {
            $positiveCount += substr_count($text, $word);
        }

        foreach ($negativeWords as $word) {
            $negativeCount += substr_count($text, $word);
        }

        if ($positiveCount > $negativeCount) {
            $sentiment = 'positive';
            $confidence = min(0.9, 0.5 + ($positiveCount / 10));
        } elseif ($negativeCount > $positiveCount) {
            $sentiment = 'negative';
            $confidence = min(0.9, 0.5 + ($negativeCount / 10));
        } else {
            $sentiment = 'neutral';
            $confidence = 0.5;
        }

        return [
            'sentiment' => $sentiment,
            'confidence' => $confidence,
            'method' => 'mock_analysis'
        ];
    }

    /**
     * Fallback sentiment analysis when AI fails.
     */
    private function fallbackSentimentAnalysis(string $text): array
    {
        // Simple keyword-based fallback
        $result = $this->mockSentimentAnalysis($text);
        $result['method'] = 'fallback_keyword';
        $result['confidence'] = max(0.3, $result['confidence'] - 0.2); // Lower confidence

        Log::info('Using fallback sentiment analysis', [
            'text_length' => strlen($text),
            'sentiment' => $result['sentiment'],
        ]);

        return $result;
    }

    /**
     * Check if circuit breaker is open.
     */
    private function isCircuitBreakerOpen(): bool
    {
        return Cache::has('ai_service_circuit_open');
    }

    /**
     * Record failure for circuit breaker.
     */
    private function recordFailure(): void
    {
        Cache::add('ai_service_failures', 0, 600); // 5 minutes
        $failures = Cache::increment('ai_service_failures');
        
        if ($failures >= 3) {
            // Trip the breaker
            Cache::put('ai_service_circuit_open', true, 300);
            Cache::forget('ai_service_failures');

            Log::warning('Circuit breaker opened after 3 consecutive failures', [
                'opened_at' => now()->toISOString(),
            ]);
        }
    }
}
