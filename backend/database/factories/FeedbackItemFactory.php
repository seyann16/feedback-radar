<?php

namespace Database\Factories;

use App\Models\FeedbackItem;
use App\Models\Workspace;
use App\Enums\FeedbackSentiment;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\FeedbackItem>
 */
class FeedbackItemFactory extends Factory
{
    protected $model = FeedbackItem::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $sentiments = array_column(FeedbackSentiment::cases(), 'value');

        return [
            'workspace_id' => Workspace::factory(),
            'source' => $this->faker->randomElement(['app_store', 'support_ticket', 'survey', 'email']),
            'text' => $this->faker->sentence(10),
            'sentiment' => $this->faker->randomElement($sentiments),
            'sentiment_confidence' => $this->faker->randomFloat(2, 0.5, 1.0),
            'theme' => json_encode($this->faker->randomElements(
                ['ui', 'performance', 'features', 'pricing', 'support', 'reliability'],
                $this->faker->numberBetween(1, 3),
            )),
            'metadata' => json_encode([
                'timestamp' => $this->faker->dateTimeThisYear()->format('Y-m-d H:i:s'),
                'rating' => $this->faker->numberBetween(1, 5),
                'user_id' => $this->faker->uuid(),
            ]),
            'status' => 'processed',
        ];
    }

    public function positive(): self
    {
        return $this->state([
            'sentiment' => 'positive',
            'sentiment_confidence' => $this->faker->randomFloat(2, 0.7, 1.0),
        ]); 
    }

    public function negative(): self
    {
        return $this->state([
            'sentiment' => 'negative',
            'sentiment_confidence' => $this->faker->randomFloat(2, 0.7, 1.0),
        ]);
    }

    public function neutral(): self
    {
        return $this->state([
            'sentiment' => 'neutral',
            'sentiment_confidence' => $this->faker->randomFloat(2, 0.5, 0.7),
        ]);
    }

    public function pending(): self
    {
        return $this->state([
            'status' => 'pending',
        ]);
    }

    public function processing(): self
    {
        return $this->state([
            'status' => 'processing',
        ]);
    }

    public function failed(): self
    {
        return $this->state([
            'status' => 'failed',
            'error_message' => 'Processing failed due to AI quota exceeded',
        ]);
    }
}
