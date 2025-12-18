<?php

namespace Database\Factories;

use App\Models\User;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Workspace>
 */
class WorkspaceFactory extends Factory
{
    /**
     * The name of the factory's corresponding model.
     * 
     * @var string
     */
    protected $model = Workspace::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => $this->faker->company() . ' Workspace', 
            'settings' => [
                'theme' => $this->faker->randomElement(['light', 'dark']),
                'notifications_enabled' => $this->faker->boolean(),
                'beta_features' => $this->faker->boolean(20),
                'timezone' => $this->faker->timezone(),
            ],
            'owner_id' => User::factory(),
            'ai_calls_today' => $this->faker->numberBetween(0, 50),
        ];
    }
}
