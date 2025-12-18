<?php

namespace Database\Factories;

use App\Models\TestItem;
use App\Models\Workspace;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\TestItem>
 */
class TestItemFactory extends Factory
{
    /**
     * @var string
     */
    protected $model = TestItem::class;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => $this->faker->sentence(3),
            'workspace_id' => function () {
                $currentId = app()->bound('currentWorkspaceId') 
                    ? app('currentWorkspaceId')
                    :null;
                return $currentId ?? Workspace::factory();
            },
        ];
    }
}
