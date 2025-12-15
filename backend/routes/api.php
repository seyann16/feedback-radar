<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\WorkspaceController;

// Public auth routes (no authentication required)
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

// Protected Routes (authentication required)
Route::middleware(['auth:sanctum'])->group(function (){
    Route::post('/logout', [AuthController::class, 'logout']);

    // Test route to verify authentication
    Route::get('/user', function (Request $request) {
        $newToken = AuthController::refreshTokenIfNeeded($request->user());

        $response = response()->json([
            'user' => $request->user(),
            'token_expires_at' => $request->user()->currentAccessToken()->expires_at,
            'workspaces' => $request->user()->workspaces()->withPivot('role')->get(),
        ]);

        if ($newToken) {
            $response->header('X-Refreshed-Token', $newToken);
        }

        return $response;
    });

    // New: workspace routes
    // List user's workspaces
    Route::get('/workspaces', [WorkspaceController::class, 'index']);

    // Create new workspace
    Route::post('/workspaces', [WorkspaceController::class, 'store']);

    // Switch workspace context
    Route::post('/workspaces/{id}/switch', [WorkspaceController::class, 'switch']);

    // Get workspace details
    Route::get('/workspaces/{id}', [WorkspaceController::class, 'show']);

    // Update workspace
    Route::put('/workspaces/{id}', [WorkspaceController::class, 'update']);
});