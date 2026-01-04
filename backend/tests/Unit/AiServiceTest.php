<?php

namespace Tests\Unit;

use App\Services\AiService;
use Tests\TestCase;
use PHPUnit\Framework\Attributes\Test;

class AiServiceTest extends TestCase
{
    protected AiService $aiService;

    protected function setUp(): void
    {
        parent::setUp();
        $this->aiService = new AiService();
    }

    #[Test]
    public function it_analyzes_sentiment_with_keyword_fallback(): void
    {
        $positiveText = 'This is a great product! I love it.';
        $negativeText = 'This is terrible and awful. Worst experience ever.';
        $neutralText = 'The item was delivered on Tuesday.';

        // Test positive sentiment
        $result1 = $this->aiService->analyzeSentiment($positiveText);
        $this->assertEquals('positive', $result1['sentiment']);
        $this->assertGreaterThan(0.5, $result1['confidence']);

        // Test negative sentiment
        $result2 = $this->aiService->analyzeSentiment($negativeText);
        $this->assertEquals('negative', $result2['sentiment']);
        $this->assertGreaterThan(0.5, $result2['confidence']);
        
        // Test neutral sentiment
        $result3 = $this->aiService->analyzeSentiment($neutralText);
        $this->assertEquals('neutral', $result3['sentiment']);
    }

    #[Test]
    public function it_extracts_themes_from_text(): void
    {
        $text = 'The login page is very slow and keeps crashing. Also the design could be better.';

        $themes = $this->aiService->extractThemes($text);

        $this->assertIsArray($themes);
        $this->assertNotEmpty($themes);

        // Should contain relevant themes
        $this->assertContains('login', $themes);
        $this->assertContains('performance', $themes);
        $this->assertContains('ui', $themes);
    }

    #[Test]
    public function it_handles_empty_text(): void
    {
        $result = $this->aiService->analyzeSentiment('');

        $this->assertEquals('neutral', $result['sentiment']);
        $this->assertEquals(0.5, $result['confidence']);

        $themes = $this->aiService->extractThemes('');
        $this->assertEmpty($themes);
    }

    #[Test]
    public function it_normalizes_sentiment_correctly(): void
    {
        $method = new \ReflectionMethod(AiService::class, 'normalizeSentiment');
        
        $this->assertEquals('positive', $method->invoke($this->aiService, 'positive'));
        $this->assertEquals('positive', $method->invoke($this->aiService, 'POSITIVE'));
        $this->assertEquals('positive', $method->invoke($this->aiService, 'good'));
        $this->assertEquals('positive', $method->invoke($this->aiService, 'Great'));
        
        $this->assertEquals('negative', $method->invoke($this->aiService, 'negative'));
        $this->assertEquals('negative', $method->invoke($this->aiService, 'NEGATIVE'));
        $this->assertEquals('negative', $method->invoke($this->aiService, 'bad'));
        $this->assertEquals('negative', $method->invoke($this->aiService, 'Terrible'));
        
        $this->assertEquals('neutral', $method->invoke($this->aiService, 'neutral'));
        $this->assertEquals('neutral', $method->invoke($this->aiService, 'unknown'));
        $this->assertEquals('neutral', $method->invoke($this->aiService, ''));
    }

    #[Test]
    public function it_truncates_long_text(): void
    {
        $method = new \ReflectionMethod(AiService::class, 'truncateText');

        $longText = str_repeat('word ', 200); // 200 words

        $truncated = $method->invoke($this->aiService, $longText, 100);

        $wordCount = count(explode(' ', $truncated));
        $this->assertLessThanOrEqual(101, $wordCount);
        $this->assertStringEndsWith('...', $truncated);

        // Short text should not be truncated
        $shortText = 'Short text';
        $result = $method->invoke($this->aiService, $shortText, 100);
        $this->assertEquals($shortText, $result);
    }

    #[Test]
    public function it_maps_huggingface_sentiment_correctly(): void
    {
        $method = new \ReflectionMethod(AiService::class, 'mapSentiment');

        $this->assertEquals('positive', $method->invoke($this->aiService, 'POSITIVE'));
        $this->assertEquals('negative', $method->invoke($this->aiService, 'NEGATIVE'));
        $this->assertEquals('positive', $method->invoke($this->aiService, 'LABEL_1'));
        $this->assertEquals('negative', $method->invoke($this->aiService, 'LABEL_0'));
        $this->assertEquals('neutral', $method->invoke($this->aiService, 'UNKNOWN'));
    }
}
