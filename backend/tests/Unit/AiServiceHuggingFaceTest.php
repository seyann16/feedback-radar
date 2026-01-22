<?php

namespace Tests\Unit;

use App\Services\AiService;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

class AiServiceHuggingFaceTest extends TestCase
{
    #[Test]
    public function it_calls_huggingface_api(): void
    {
        Http::fake([
            'https://router.huggingface.co/hf-inference/models/*' =>
                Http::response([
                    [
                        ['label' => 'POSITIVE', 'score' => 0.98],
                        ['label' => 'NEGATIVE', 'score' => 0.2],
                    ]
                ], 200)
        ]);

        $aiService = new AiService();

        $method = new \ReflectionMethod(AiService::class, 'callHuggingFace');
        $result = $method->invoke($aiService, 'Great product!');

        $this->assertEquals('positive', $result['sentiment']);
        $this->assertEquals(0.98, $result['confidence']);
        $this->assertEquals('huggingface', $result['provider']);
    }
}
