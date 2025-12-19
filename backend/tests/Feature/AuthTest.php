<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Hash;

uses(RefreshDatabase::class);

test('user can register with valid data', function () {
    // Act: Register a new user
    /** @var \Tests\TestCase $this */
    $response = $this->postJson('/api/register', [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'password' => 'password123',
        'password_confirmation' => 'password123',
    ]);

    // Assert: Registration Succeeds
    $response->assertStatus(201)
      ->assertJsonStructure([
          'token',
          'user' => ['id', 'name', 'email'],
          'workspace' => ['id', 'name'],
      ])
      ->assertHeader('X-Refreshed-Token');

    // Assert: User and workspace are created
    $this->assertDatabaseHas('users', [
        'email' => 'test@example.com',
        'name' => 'Test User',
    ]);

    $this->assertDatabaseHas('workspaces', [
        'name' => "Test User's Workspace",
        'owner_id' => $response->json('user.id'),
    ]);
});

test('registration fails with invalid data', function () {
    // Test various invalid scenarios
    $testCases = [
        [
            'data' => [
                'name' => 'Test User',
                'email' => 'invalid-email',
                'password' => 'short',
                'password_confirmation' => 'short',
            ],
            'errors' => ['email', 'password'],
        ],
        [
            'data' => [
                'name' => 'Test User',
                'email' => 'test@example.com',
                'password' => 'password123',
                'password_confirmation' => 'different',
            ],
            'errors' => ['password'],
        ],
        [
            'data' => [
                'email' => 'test@example.com',
                'password' => 'password123',
                'password_confirmation' => 'password123',
            ],
            'errors' => ['name'],
        ],
    ];

    foreach ($testCases as $case) {
      /** @var \Tests\TestCase $this */
        $response = $this->postJson('/api/register', $case['data']);
        $response->assertStatus(422);

        foreach ($case['errors'] as $field) {
            $response->assertJsonValidationErrors($field);
        }
    }
});

test('user can login with correct credentials', function () {
    // Arrange: Create a user
    $user = User::factory()->create([
        'email' => 'test@example.com',
        'password' => Hash::make('password123'),
    ]);

    // Act: Login
    /** @var \Tests\TestCase $this */
    $response = $this->postJson('/api/login', [
        'email' => 'test@example.com',
        'password' => 'password123',
    ]);

    // Assert: Login Succeeds
    $response->assertStatus(200)
        ->assertJsonStructure([
            'token',
            'user' => ['id', 'name', 'email'],
            'workspaces',
            'current_workspace',
        ])
        ->assertHeader('X-Refreshed-Token');
});

test('login fails with incorrect credentials', function () {
    $user = User::factory()->create([
        'email' => 'test@example.com',
        'password' => Hash::make('password123'),
    ]);

    /** @var \Tests\TestCase $this */
    $response = $this->postJson('/api/login', [
        'email' => 'test@example.com',
        'password' => 'wrongpassword',
    ]);

    $response->assertStatus(422)
        ->assertJsonValidationErrors(['email']);
});

test('authenticate user can logout', function () {
    // Arrange: Create and authenticate user
    $user = User::factory()->create();
    $token = $user->createToken('auth_token')->plainTextToken;

    // Act: logout
    /** @var \Tests\TestCase $this */
    $response = $this->withHeaders([
        'Authorization' => "Bearer {$token}",
    ])->postJson('/api/logout');
    
    // Assert: Logout succeeds
    $response->assertStatus(200)
        ->assertJson(['message' => 'Successfully logged out']);
    
    // Assert: Token is deleted
    $this->assertDatabaseMissing('personal_access_tokens', [
        'tokenable_id' => $user->id,
        'tokenable_type' => User::class,
    ]);
});

test('token refresh works on authenticated requests', function () {
    // Arrange: Create user and short-lived token
    $user = User::factory()->create();
    $token = $user->createToken('auth_token', ['*'], now()->addMinutes(5))->plainTextToken;

    // Act: Make authenticated request
    /** @var \Tests\TestCase $this */
    $response = $this->withHeaders([
        'Authorization' => "Bearer {$token}",
    ])->getJson('/api/user');

    // Assert: New token is provided in header
    $response->assertStatus(200)
        ->assertHeader('X-Refreshed-Token');

    $newToken = $response->headers->get('X-Refreshed-Token');
    $this->assertNotNull($newToken);
    $this->assertNotEquals($token, $newToken);
});

test('protected routes require authentication', function () {
    // Test various protected endpoints
    $endpoints = [
        ['method' => 'GET', 'url' => '/api/user'],
        ['method' => 'GET', 'url' => '/api/workspaces'],
        ['method' => 'POST', 'url' => '/api/logout'],
    ];

    /** @var \Tests\TestCase $this */
    foreach ($endpoints as $endpoint) {
        $response = $this->json($endpoint['method'], $endpoint['url']);
        $response->assertStatus(401);
    }
});
