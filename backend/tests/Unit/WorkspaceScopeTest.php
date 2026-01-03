<?php 

namespace Tests\Unit;

use App\Models\User;
use App\Models\Workspace;
use App\Models\TestItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Illuminate\Database\Schema\Blueprint;
use Tests\TestCase;

uses(TestCase::class);
uses(RefreshDatabase::class);

beforeEach(function () {
    Schema::create('test_items', function (Blueprint $table) {
        $table->id();
        $table->string('name');
        $table->foreignId('workspace_id')->nullable();
        $table->timestamps();
    });
});

test('workspace scope automatically filters queries by workspace_id', function () {
    // Arrange: Create two workspaces and test items
    $workspace1 = Workspace::factory()->create();
    $workspace2 = Workspace::factory()->create();

    $item1 = TestItem::factory()->create(['workspace_id' => $workspace1->id]);
    $item2 = TestItem::factory()->create(['workspace_id' => $workspace2->id]);

    // Act: Set workspace context to workspace 1
    app()->instance('currentWorkspaceId', $workspace1->id);

    // Assert: Only items from workspace1 are returned
    $items = TestItem::all();

    expect($items)->toHaveCount(1)
        ->and($items->first()->workspace_id)->toBe($workspace1->id)
        ->and($items->first()->id)->toBe($item1->id);
});

test('workspace scope returns empty result when no workspace context', function () {
    // Arrange: Create test items
    TestItem::factory()->count(3)->create();

    // Act: No workspace context set
    app()->instance('currentWorkspaceId', null);

    // Assert: No items returned (data isolation)
    $items = TestItem::all();

    expect($items)->toHaveCount(0);
});

test('workspace scope applies to all query types', function () {
    // Arrange: Create mixed workspace items
    $workspace1 = Workspace::factory()->create();
    $workspace2 = Workspace::factory()->create();

    TestItem::factory()->create(['workspace_id' => $workspace1->id, 'name' => 'Item A']);
    TestItem::factory()->create(['workspace_id' => $workspace1->id, 'name' => 'Item B']);
    TestItem::factory()->create(['workspace_id' => $workspace2->id, 'name' => 'Item C']);

    // Set workspace context
    app()->instance('currentWorkspaceId', $workspace1->id);

    // Test different query types
    $allItems = TestItem::all();
    $count = TestItem::count();
    $firstItem = TestItem::first();
    $whereItem = TestItem::where('name', 'Item A')->first();

    expect($allItems)->toHaveCount(2)
        ->and($count)->toBe(2)
        ->and($firstItem)->not->toBeNull()
        ->and($firstItem->workspace_id)->toBe($workspace1->id)
        ->and($whereItem)->not->toBeNull()
        ->and($whereItem->workspace_id)->toBe($workspace1->id);
});

test('workspace scope does not apply to workspace model itself', function () {
    // Arrange: Create workspace with items
    $workspace1 = Workspace::factory()->create();
    $workspace2 = Workspace::factory()->create();

    $user = User::factory()->create();
    $workspace1->users()->attach($user->id, ['role' => 'owner']);
    $workspace2->users()->attach($user->id, ['role' => 'member']);

    // Set workspace context
    app()->instance('currentWorkspaceId', $workspace1->id);

    // Act: Load user's workspaces
    $userWorkspaces = $user->workspaces()->get();

    // Assert: Only workspace1 is returned
    // Note: This tests that the pivot table query is also scoped
    expect($userWorkspaces)->toHaveCount(2)
        ->and($userWorkspaces->pluck('id')->toArray())->toContain($workspace1->id)
        ->and($userWorkspaces->pluck('id')->toArray())->toContain($workspace2->id);
});
