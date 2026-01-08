<?php

namespace Tests\Unit\Services;

use App\Services\AiService;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\RateLimiter;
use Tests\TestCase;

class AiServiceTest extends TestCase
{
    private AiService $aiService;

    protected function setUp(): void
    {
        parent::setUp();
        $this->aiService = new AiService();
        
        // Mock tokens for testing
        config(['services.huggingface.token' => 'test_token']);
        config(['services.openrouter.token' => 'test_token']);
        
        // Reset circuit breaker cache
        Cache::flush();
    }

    /** @test */
    public function it_can_analyze_sentiment_with_hugging_face()
    {
        // Mock successful Hugging Face response
        Http::fake([
            'router.huggingface.co/hf-inference/models/distilbert/distilbert-base-uncased-finetuned-sst-2-english' => Http::response([
                [
                    [
                        'label' => 'POSITIVE',
                        'score' => 0.95
                    ],
                    [
                        'label' => 'NEGATIVE',
                        'score' => 0.05
                    ]
                ]
            ], 200)
        ]);

        $result = $this->aiService->analyzeSentiment('This is amazing!');

        $this->assertEquals('positive', $result['sentiment']);
        $this->assertEquals(0.95, $result['confidence']);
        $this->assertEquals('huggingface', $result['provider']);
    }

    /** @test */
    public function it_falls_back_to_openrouter_when_hugging_face_fails()
    {
        // Mock Hugging Face failure
        Http::fake([
            'router.huggingface.co/hf-inference/models/distilbert/distilbert-base-uncased-finetuned-sst-2-english' => Http::response([], 503),
            'openrouter.ai/api/v1/chat/completions' => Http::response([
                'choices' => [
                    [
                        'message' => [
                            'content' => json_encode([
                                'sentiment' => 'positive',
                                'confidence' => 0.92
                            ])
                        ]
                    ]
                ]
            ], 200)
        ]);

        $result = $this->aiService->analyzeSentiment('Great product!');

        $this->assertEquals('positive', $result['sentiment']);
        $this->assertEquals(0.92, $result['confidence']);
        $this->assertEquals('openrouter', $result['provider']);
    }

    /** @test */
    public function it_uses_keyword_fallback_when_all_apis_fail()
    {
        // Mock both APIs failing
        Http::fake([
            'router.huggingface.co/*' => Http::response([], 503),
            'openrouter.ai/*' => Http::response([], 503)
        ]);

        $result = $this->aiService->analyzeSentiment('This is terrible and broken!');

        $this->assertEquals('negative', $result['sentiment']);
        $this->assertEquals('keyword_fallback', $result['provider']);
        $this->assertArrayHasKey('keywords_found', $result);
    }

    /** @test */
    public function it_triggers_circuit_breaker_after_multiple_failures()
    {
        // Mock 3 consecutive failures
        for ($i = 0; $i < 3; $i++) {
            Http::fake([
                'router.huggingface.co/*' => Http::response([], 503),
                'openrouter.ai/*' => Http::response([], 503)
            ]);

            $this->aiService->analyzeSentiment('Test');
        }

        // Now circuit breaker should be open
        Http::fake();
        
        $result = $this->aiService->analyzeSentiment('Testing circuit breaker');
        
        $this->assertEquals('keyword_fallback', $result['provider']);
    }

    /** @test */
    public function it_can_generate_embeddings()
    {
        Http::fake([
            'api-inference.huggingface.co/models/sentence-transformers/all-MiniLM-L6-v2' => Http::response([
                [0.1, 0.2, 0.3],
                [0.4, 0.5, 0.6]
            ], 200)
        ]);

        $texts = ['First text', 'Second text'];
        $embeddings = $this->aiService->getEmbeddings($texts);

        $this->assertCount(2, $embeddings);
        $this->assertEquals([0.1, 0.2, 0.3], $embeddings[0]);
        $this->assertEquals([0.4, 0.5, 0.6], $embeddings[1]);
    }

    /** @test */
    public function it_batches_large_embedding_requests()
    {
        Http::fake([
            'api-inference.huggingface.co/models/sentence-transformers/all-MiniLM-L6-v2' => function ($request) {
                $data = $request->data();
                $this->assertLessThanOrEqual(20, count($data['inputs']));
                
                // Return dummy embeddings
                $embeddings = [];
                foreach ($data['inputs'] as $text) {
                    $embeddings[] = [0.1, 0.2, 0.3];
                }
                return Http::response($embeddings, 200);
            }
        ]);

        // Create 45 texts (will be split into 3 batches)
        $texts = array_fill(0, 45, 'Sample text');
        
        $embeddings = $this->aiService->getEmbeddings($texts);
        
        $this->assertCount(45, $embeddings);
    }

    /** @test */
    public function it_respects_rate_limits()
    {
        RateLimiter::shouldReceive('tooManyAttempts')
            ->once()
            ->andReturn(true);

        $result = $this->aiService->analyzeSentiment('Test rate limit');
        
        $this->assertEquals('keyword_fallback', $result['provider']);
    }

    /** @test */
    public function it_normalizes_sentiment_labels()
    {
        $this->assertEquals('positive', $this->aiService->normalizeSentiment('POSITIVE'));
        $this->assertEquals('positive', $this->aiService->normalizeSentiment('pos'));
        $this->assertEquals('positive', $this->aiService->normalizeSentiment('good'));
        $this->assertEquals('negative', $this->aiService->normalizeSentiment('NEGATIVE'));
        $this->assertEquals('negative', $this->aiService->normalizeSentiment('bad'));
        $this->assertEquals('neutral', $this->aiService->normalizeSentiment('unknown'));
    }
}
