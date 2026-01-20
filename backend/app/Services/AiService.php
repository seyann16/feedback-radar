<?php 

namespace App\Services;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Carbon;

class AiService
{
    private $huggingFaceToken;
    private $openRouterToken;
    private $circuitBreakerOpen = false;
    private $circuitBreakerOpenedAt = null;
    private $consecutiveFailures = 0;

    // Circuit Breaker Constants
    const CIRCUIT_BREAKER_FAILURE_THRESHOLD = 3;
    const CIRCUIT_BREAKER_COOLDOWN_MINUTES = 5;
    const MAX_TOKENS_PER_CALL = 100;

    // Sentiment Models
    const HUGGINGFACE_MODEL = "distilbert/distilbert-base-uncased-finetuned-sst-2-english";
    const OPENROUTER_MODEL = "openai/gpt-5.2-pro";

    // Embedding Model
    const EMBEDDING_MODEL = "sentence-transformers/all-MiniLM-L6-v2";
    const EMBEDDING_BATCH_SIZE = 20;

    // Sentiment keywords for fallback
    const POSITIVE_KEYWORDS = [
        'great', 'good', 'excellent', 'awesome', 'love', 'best', 'perfect', 'happy',
        'thanks', 'helpful', 'amazing', 'fantastic', 'wonderful', 'superb', 'outstanding',
        'brilliant', 'impressive', 'satisfied', 'pleased', 'delighted', 'enjoyable',
        'easy', 'simple', 'intuitive', 'smooth', 'fast', 'reliable', 'stable',
        'recommend', 'would buy', 'worth it', 'value', 'quality', 'exceeded',
        'surprised', 'better than expected', 'life changing', 'game changer'
    ];

    const NEGATIVE_KEYWORDS = [
        'bad', 'terrible', 'awful', 'hate', 'worst', 'sad', 'angry', 'problem',
        'issue', 'crash', 'bug', 'broken', 'slow', 'lag', 'freeze', 'unusable',
        'disappointed', 'frustrated', 'annoying', 'difficult', 'complicated',
        'confusing', 'expensive', 'overpriced', 'waste', 'regret', 'avoid',
        'never again', 'poor', 'horrible', 'rubbish', 'garbage', 'trash',
        'unreliable', 'unstable', 'crashes', 'buggy', 'glitchy', 'malware',
        'virus', 'scam', 'fraud', 'deceptive', 'misleading', 'broken',
        'doesn\'t work', 'not working', 'failed', 'failure', 'error'
    ];

    public function __construct()
    {
        if (app()->environment('testing')) {
            $this->huggingFaceToken = null;
            $this->openRouterToken = null;
            return;
        }

        $this->huggingFaceToken = config('services.huggingface.token');
        $this->openRouterToken = config('services.openrouter.token');
    
        if (empty($this->huggingFaceToken) && empty($this->openRouterToken)) {
            Log::warning('No AI tokens configured, will use keyword fallback only');
        }
    }   

    /**
     * Analyze sentiment of text using AI with circuit breaker and fallbacks.
     */
    public function analyzeSentiment(string $text): array
    {
        // Check rate limiting
        if (!$this->canMakeAiCall()) {
            Log::warning('AI rate limit exceeded, using fallback');
            return $this->keywordSentimentAnalysis($text);
        }

        // Check circuit breaker
        if ($this->isCircuitBreakerOpen()) {
            Log::warning('Circuit breaker open, using fallback sentiment analysis');
            return $this->keywordSentimentAnalysis($text);
        }

        // Try Hugging Face First
        try {
            $result = $this->callHuggingFace($text);
            $this->resetFailures();

            Log::info('Hugging Face Sentiment Analysis Successful', [
                'text_length' => strlen($text),
                'sentiment' => $result['sentiment'],
                'confidence' => $result['confidence'],
                'provider' => 'huggingface',
                'method' => 'ai_api',
            ]);

            return $result;
        } catch (\Exception $huggingFaceException) {
            Log::warning('Hugging Face Failed, Trying OpenRouter', [
                'error' => $huggingFaceException->getMessage(),
            ]);

            // Record failure for circuit breaker
            $this->recordFailure();

            // Tru OpenRouter as Secondary
            try {
                $result = $this->callOpenRouter($text);
                $this->resetFailures();

                Log::info('OpenRouter sentiment analysis successful', [
                    'text_length' => strlen($text),
                    'sentiment' => $result['sentiment'],
                    'confidence' => $result['confidence'],
                    'provider' => 'openrouter',
                    'method' => 'ai_api',
                ]);

                return $result;
            } catch (\Exception $openRouterException) {
                Log::error('All AI services failed, using keyword fallback', [
                    'huggingface_error' => $huggingFaceException->getMessage(),
                    'openrouter_error' => $openRouterException->getMessage(),
                ]);

                // Record second failure
                $this->recordFailure();

                // Final fallback to keyword analysis
                Log::info('Using keyword-based sentiment analysis fallback', [
                    'text_length' => strlen($text),
                    'method' => 'keyword_fallback',
                ]);
                $result = $this->keywordSentimentAnalysis($text);
                Log::info('Keyword sentiment analysis result', [
                    'sentiment' => $result['sentiment'],
                    'confidence' => $result['confidence'],
                    'method' => 'keyword_fallback',
                ]);
                return $result;
            }
        }
    }

    /**
     * Call Hugging Face API for Sentiment Analysis.
     */
    private function callHuggingFace(string $text): array
    {
        $response = Http::withHeaders([
            'Authorization' => 'Bearer ' . $this->huggingFaceToken,
            'Content-Type' => 'application/json',
        ])
        ->timeout(10) // 10 Second Timeout
        ->retry(2, 100) // Retry twice with 100ms delay
        ->post('https://router.huggingface.co/hf-inference/models/' . self::HUGGINGFACE_MODEL, [
            'inputs' => $text,
            'options' => [
                'wait_for_model' => true, // Wait for model is loading
            ]
        ]);

        if ($response->failed()) {
            $statusCode = $response->status();

            // Handle specific error cases
            if ($statusCode === 429) {
                throw new \Exception('Hugging Face rate limt exceeded');
            } elseif ($statusCode === 503) {
                throw new \Exception('Hugging Face API error: ' . $response->body());
            }
        }

        $data = $response->json();

        if (empty($data)) {
            throw new \Exception('Empty response from Hugging Face');
        }

        // Parse Hugging Face response format
        if (isset($data[0])) {
            $sentiments = $data[0];

            // Find the highest confidence sentiment
            $bestSentiment = null;
            $bestScore = 0;

            foreach ($sentiments as $sentiment) {
                if ($sentiment['score'] > $bestScore) {
                    $bestScore = $sentiment['score'];
                    $bestSentiment = $sentiment['label'];
                }
            }

            // Map Hugging Face labels to our system
            $sentiment = $this->mapSentiment($bestSentiment);

            return [
                'sentiment' => $sentiment,
                'confidence' => $bestScore,
                'provider' => 'huggingface',
                'model' => self::HUGGINGFACE_MODEL,
                'raw_response' => $data,
            ];
        }

         throw new \Exception('Invalid response format from Hugging Face');
    }

   /**
    * Call OpenRouter API for sentiment analysis.
    */
   private function callOpenRouter(string $text): array
   {
        // Truncate text to avoid token limits
        $truncatedText = $this->truncateText($text, self::MAX_TOKENS_PER_CALL);
   
        $response = Http::withHeaders([
            'Authorization' => 'Bearer ' . $this->openRouterToken,
            'Content-Type' => 'application/json',
            'HTTP-Referer' => config('app.url'), // Required by OpenRouter
            'X-Title' => 'Feedback Radar',
        ])
        ->timeout(15) // Longer timeout for GPT
        ->retry(1, 500) // One retry with 500ms delay
        ->post('https://openrouter.ai/api/v1/chat/completions', [
            'model' => self::OPENROUTER_MODEL,
            'messages' => [
                [
                    'role' => 'system',
                    'content' => 'Analyze the sentiment of the user feedback. Return ONLY a JSON object with "sentiment" (positive, negative, or neutral) and "confidence" (0-1).'
                ],
                [
                    'role' => 'user',
                    'content' => $truncatedText
                ]
            ],
            'temperature' => 0.1, // Low temperature for consistent results
            'max_tokens' => 50,
        ]);

        if ($response->failed()) {
            $statusCode = $response->status();
            
            if ($statusCode === 429) {
                throw new \Exception('OpenRouter rate limit exceeded');
            } else {
                throw new \Exception('OpenRouter API error: ' . $response->body());
            }
        }

        $data = $response->json();

        // Parse OpenRouter response
        if (isset($data['choices'][0]['message']['content'])) {
            $content = $data['choices'][0]['message']['content'];

            // Try to parse JSON response
            $parsed = json_decode($content, true);

            if (json_last_error() === JSON_ERROR_NONE && isset($parsed['sentiment']) && isset($parsed['confidence'])) {
                $sentiment = $this->normalizeSentiment($parsed['sentiment']);
                $confidence = min(1.0, max(0.0, floatval($parsed['confidence'])));

                return [
                    'sentiment' => $sentiment,
                    'confidence' => $confidence,
                    'provider' => 'openrouter',
                    'model' => self::OPENROUTER_MODEL,
                    'raw_response' => $data,
                ];
            }
        }

        throw new \Exception('Invalid response format from OpenRouter');
   }

   /**
    * Keyword-based sentiment analysis fallback.
    */
   public function keywordSentimentAnalysis(string $text): array
   {
        $text = strtolower($text);

        $positiveCount = 0;
        $negativeCount = 0;

        // Count positive keywords
        foreach (self::POSITIVE_KEYWORDS as $keyword) {
            $positiveCount += substr_count($text, $keyword);
        }

        // Count negative keywords
        foreach (self::NEGATIVE_KEYWORDS as $keyword) {
            $negativeCount += substr_count($text, $keyword);
        }

        // Determine sentiment
        if ($positiveCount > $negativeCount) {
            $sentiment = 'positive';
            $confidence = min(0.8, 0.5 + ($positiveCount / 20));
        } elseif ($negativeCount > $positiveCount) {
            $sentiment = 'negative';
            $confidence = min(0.8, 0.5 + ($negativeCount / 20));
        } else {
            $sentiment = 'neutral';
            $confidence = 0.5;
        }

        Log::info('Keyword sentiment analysis used (FALLBACK METHOD)', [
            'text_length' => strlen($text),
            'positive_count' => $positiveCount,
            'negative_count' => $negativeCount,
            'sentiment' => $sentiment,
            'confidence' => $confidence,
            'method' => 'keyword_fallback',
            'provider' => 'keyword_fallback',
        ]);

        return [
            'sentiment' => $sentiment,
            'confidence' => $confidence,
            'provider' => 'keyword_fallback',
            'keywords_found' => [
                'positive' => $positiveCount,
                'negative' => $negativeCount,
            ],
        ];
   }

   /**
    * Extract themes/keywords from text.
    */
   public function extractThemes(string $text): array
   {
        $text = strtolower(trim($text));
        $words = array_filter(preg_split('/\s+/', $text));
        $wordCounts = array_count_values($words);
        arsort($wordCounts);

        return array_slice(array_keys($wordCounts), 0, 5);
   }

   /**
    * Extract themes based on content analysis.
    */
   private function extractThemesFromContent(string $text): array
   {
        $themes = [];

        // Common feedback categories
        $categories = [
            'login' => ['login', 'password', 'signin', 'authentication', 'account'],
            'performance' => ['slow', 'fast', 'lag', 'speed', 'performance', 'responsive'],
            'ui' => ['design', 'interface', 'ui', 'ux', 'look', 'appearance', 'color'],
            'features' => ['feature', 'function', 'option', 'setting', 'customize'],
            'reliability' => ['crash', 'bug', 'error', 'stable', 'reliable', 'broken'],
            'support' => ['support', 'help', 'service', 'response', 'contact'],
            'price' => ['price', 'cost', 'expensive', 'cheap', 'subscription', 'free'],
            'usability' => ['easy', 'difficult', 'simple', 'complex', 'intuitive', 'confusing'],
        ];

        foreach ($categories as $theme => $keywords) {
            foreach ($keywords as $keyword) {
                if (str_contains($text, $keyword)) {
                    $themes[] = $theme;
                    break;
                }
            }
        }

        return array_unique($themes);
   }

   /**
    * Check if circuit breaker is open.
    */
   private function isCircuitBreakerOpen(): bool
   {
        if (Cache::get('ai_circuit_breaker_open', false)) {
            $openedAt = Cache::get('ai_circuit_breaker_opened_at');
            if ($openedAt && now()->greaterThan(Carbon::parse($openedAt)->addMinutes(self::CIRCUIT_BREAKER_COOLDOWN_MINUTES))) {
                Cache::forget('ai_circuit_breaker_open');
                Cache::forget('ai_circuit_breaker_opened_at');
                Cache::forget('ai_consecutive_failures');
                return false;
            }
            return true;
        }
        return false;
   }

   /** 
    * Record a failure for circuit breaker.
    */
   private function recordFailure(): void
   {
        $failures = Cache::get('ai_consecutive_failures', 0) + 1;
        Cache::put('ai_consecutive_failures', $failures, now()->addHour());

        Log::warning('AI service failure recorded', [
            'consecutive_failures' => $failures,
            'threshold' => self::CIRCUIT_BREAKER_FAILURE_THRESHOLD,
        ]);

        if ($failures >= self::CIRCUIT_BREAKER_FAILURE_THRESHOLD) {
            Cache::put('ai_circuit_breaker_open', true, now()->addHour());
            Cache::put('ai_circuit_breaker_opened_at', now()->toISOString(), now()->addHour());
        }
   }

   /**
    * Reset failure count.
    */
   private function resetFailures(): void
   {
        $previous = Cache::get('ai_consecutive_failures', 0);

        if ($previous > 0) {
            Log::info('Resetting AI Service failure count', [
                'previous_failures' => $this->consecutiveFailures,
            ]);
        }

        Cache::forget('ai_consecutive_failures');
        Cache::forget('ai_circuit_breaker_open');
        Cache::forget('ai_circuit_breaker_opened_at');
   }

   /**
    * Check if we can make an AI call (rate limiting)
    */
   private function canMakeAiCall(): bool
   {
        $key = 'ai_service_rate_limit:' . md5($this->huggingFaceToken);

        if (RateLimiter::tooManyAttempts($key, 100)) {
            Log::warning('AI service rate limit exceeded');
            return false;
        }

        if ($this->circuitBreakerOpen && $this->consecutiveFailures >= 3) {
            Log::warning('AI Service reached 3 consecutive failures');
            return false;
        }

        RateLimiter::hit($key, 60); // Increment count, expires in 60 seconds
        return true;
   }

   /**
    * Map Hugging Face labels to our sentiment system
    */
   private function mapSentiment(string $huggingFaceLabel): string
   {
        $mapping = [
            'POSITIVE' => 'positive',
            'NEGATIVE' => 'negative',
            'LABEL_0' => 'negative', // Some models use this
            'LABEL_1' => 'positive',
        ];

        return $mapping[strtoupper($huggingFaceLabel)] ?? 'neutral';
   }

   /**
    * Normalize sentiment from various sources
    */
   private function normalizeSentiment(string $sentiment): string
   {
        $sentiment = strtolower(trim($sentiment));

        if (in_array($sentiment, ['positive', 'pos', 'good', 'great', 'excellent'])) {
            return 'positive';
        }

        if (in_array($sentiment, ['negative', 'neg', 'bad', 'poor', 'terrible'])) {
            return 'negative';
        }

        return 'neutral';
   }

   /**
    * Truncate text to fit within token limits.
    */
   private function truncateText(string $text, int $maxTokens): string
   {    
        // Simple token estimation: split by spaces
        $tokens = preg_split('/\s+/', $text);

        if (count($tokens) <= $maxTokens) {
            return $text;
        }

        $truncated = array_slice($tokens, 0, $maxTokens);

        return implode(' ', $truncated) . '...';
   }

   /**
    * Get service health status.
    */
   public function getHealthStatus(): array
   {
        return [
            'circuit_breaker_open' => $this->circuitBreakerOpen,
            'circuit_breaker_opened_at' => $this->circuitBreakerOpenedAt?->toISOString(),
            'consecutive_failures' => $this->consecutiveFailures,
            'huggingface_configured' => !empty($this->huggingFaceToken),
            'openrouter_configured' => !empty($this->openRouterToken),
            'can_make_calls' => $this->canMakeAiCall(),
        ];
   }

   /**
    * Generate vector embeddings for a list of text using Hugging Face.
    */
   public function getEmbeddings(array $texts): array
   {
        // 1. Validation and Health Checks
        if (empty($texts)) {
            return [];
        }

        if (!$this->huggingFaceToken) {
            throw new \Exception('Hugging Face token is not configured.');
        }

        if (!$this->canMakeAiCall() || $this->isCircuitBreakerOpen()) {
            throw new \Exception('AI Service is currently unavailable unavailable (Rate Limit or Circuit Breaker).');
        }

        // 2. Prepare batches to respect API payload
        $batches = array_chunk($texts, self::EMBEDDING_BATCH_SIZE);
        $allEmbeddings = [];

        foreach ($batches as $batchIndex => $batch) {
            try {
                // Use the correct endpoint for sentence-transformers models
                // For feature-extraction, we send inputs as array of strings
                $response = Http::withHeaders([
                    'Authorization' => 'Bearer ' . $this->huggingFaceToken,
                    'Content-Type' => 'application/json'
                ])
                ->timeout(30)
                ->retry(2, 200)
                ->post('https://router.huggingface.co/hf-inference/models/' . self::EMBEDDING_MODEL . '/pipeline/feature-extraction', [
                    'inputs' => $batch,
                    'options' => [
                        'wait_for_model' => true
                    ]
                ]);

                if ($response->failed()) {
                    $errorBody = $response->json();
                    $errorMsg = isset($errorBody['error']) ? $errorBody['error'] : 'HTTP ' . $response->status();
                    throw new \Exception('Hugging Face API Error: ' . $errorMsg);
                }

                $data = $response->json();

                // 3. Validate Response Structure
                if (!is_array($data) || empty($data)) {
                    throw new \Exception('Received empty or invalid response from Embedding API');
                }

                // Check for specific HF error format
                if (isset($data['error'])) {
                    throw new \Exception('Hugging Face Model Error: ' . ($data['error'] ?? 'Unknown'));
                }

                // Handle response format - could be array of arrays or single array
                if (isset($data[0]) && is_array($data[0])) {
                    // Response is array of embeddings: [[0.1, 0.2, ...], [0.3, 0.4, ...]]
                    $allEmbeddings = array_merge($allEmbeddings, $data);
                } else {
                    // Response might be single embedding or different format
                    $allEmbeddings[] = $data;
                }

                if (count($batches) > 1) {
                    usleep(200000);
                }
            } catch (\Exception $e) {
                $this->recordFailure();

                Log::error('Embedding generation failed for batch ' . $batchIndex, [
                    'error' => $e->getMessage(),
                    'batch_size' => count($batch)
                ]);

                throw $e;
            }
        }

        $this->resetFailures();

        return $allEmbeddings;
   }
}
