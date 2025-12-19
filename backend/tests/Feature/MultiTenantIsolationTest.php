<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Workspace;
use App\Models\TestItem;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Schema;
use Illuminate\Database\Schema\Blueprint;

uses(RefreshDatabase::class);

beforeEach(function () {
    Schema::create('test_items', function (Blueprint $table) {
        $table->id();
        $table->string('name');
        $table->foreignId('workspace_id');
        $table->timestamps();
    });
});

test('data is isolated between workspaces', function () {
    // Arrange: Create two users with their own workspaces
    $user1 = User::factory()->create();
    $user2 = User::factory()->create();

    $workspace1 = Workspace::factory()->create(['owner_id' => $user1->id]);
    $workspace2 = Workspace::factory()->create(['owner_id' => $user2->id]);

    // Attach users to their own workspaces
    $workspace1->users()->attach($user1->id, ['role' => 'owner']);
    $workspace2->users()->attach($user2->id, ['role' => 'owner']);

    // Create test items in each workspace
    $item1 = TestItem::factory()->create(['workspace_id' => $workspace1->id]);
    $item2 = TestItem::factory()->create(['workspace_id' => $workspace2->id]);

    // Act & Assert: User 1 can only see their workspace items
    /** @var \Tests\TestCase $this */
    $this->actingAs($user1);
    app()->instance('currentWorkspaceId', $workspace1->id);

    $items = TestItem::all();
    expect($items)->toHaveCount(1)
        ->and($items->first()->id)->toBe($item1->id);

    $this->actingAs($user2);
    app()->instance('currentWorkspaceId', $workspace2->id);

    $items = TestItem::all();
    expect($items)->toHaveCount(1)
        ->and($items->first()->id)->toBe($item2->id);
});

test('users cannot access other workspace data via API', function () {
    // Arrange: Create two users with workspaces
    $user1 = User::factory()->create();
    $user2 = User::factory()->create();

    $workspace1 = Workspace::factory()->create(['owner_id' => $user1->id]);
    $workspace2 = Workspace::factory()->create(['owner_id' => $user2->id]);

    $workspace1->users()->attach($user1->id, ['role' => 'owner']);
    $workspace2->users()->attach($user2->id, ['role' => 'owner']);

    // Create items
    TestItem::factory()->create(['workspace_id' => $workspace1->id, 'name' => 'User1 Item']);
    TestItem::factory()->create(['workspace_id' => $workspace2->id, 'name' => 'User2 Item']);

    // User1 tries to access User2's workspace data
    $token = $user1->createToken('auth_token')->plainTextToken;

    /** @var \Tests\TestCase $this */
    $response = $this->withHeaders([
        'Authorization' => "Bearer {$token}",
        'X-Workspace-Id' => $workspace2->id, // Trying to access other workspace
    ])->getJson('/api/test-items');

    // Should fail because user1 doesn't have access to workspace2
    $response->assertStatus(403);
});

test('workspace switching maintains isolation', function () {
    $user = User::factory()->create();

    $workspace1 = Workspace::factory()->create(['owner_id' => $user->id]);
    $workspace2 = Workspace::factory()->create(['owner_id' => $user->id]);

    // Attach
    $workspace1->users()->attach($user->id, ['role' => 'owner']);
    $workspace2->users()->attach($user->id, ['role' => 'member']);

    // Ensure the DB actually has it before we hit the API
    /** @var \Tests\TestCase $this */
    $this->assertDatabaseHas('workspace_user', [
        'user_id' => $user->id,
        'workspace_id' => $workspace1->id
    ]);

    // Test Workspace 1
    /** @var \Tests\TestCase $this */
    $response = $this->actingAs($user)
        ->withHeader('X-Workspace-Id', $workspace1->id)
        ->getJson('/api/test-items');

    $response->assertStatus(200);

    // Test Workspace 2
    /** @var \Tests\TestCase $this */ 
    $response = $this->actingAs($user)
        ->withHeader('X-Workspace-Id', $workspace2->id)
        ->getJson('/api/test-items');

    $response->assertStatus(200);
});

test('workspace context is required for workspace-scoped models', function () {
    // Arrange: Create Items
    TestItem::factory()->count(3)->create();

    // No workspace context yet
    app()->instance('currentWorkspaceId', null);

    // Act: Try to query without workspace context
    $items = TestItem::all();

    // Assert: No data returned (safety mechanism)
    expect($items)->toHaveCount(0);
});

test('admin can bypass workspace scope with withoutWorkspace', function () {
    // Arrange: Create items in multiple workspaces
    $workspace1 = Workspace::factory()->create();
    $workspace2 = Workspace::factory()->create();

    TestItem::factory()->create(['workspace_id' => $workspace1->id]);
    TestItem::factory()->create(['workspace_id' => $workspace2->id]);

    // Set workspace context to one workspace
    app()->instance('currentWorkspaceId', $workspace1->id);

    // Normal query returns only workspace1 items
    $normalItems = TestItem::all();
    expect($normalItems)->toHaveCount(1);

    // Admin bypass returns all items
    $allItems = TestItem::withoutWorkspace()->get();
    expect($allItems)->toHaveCount(2);
});
