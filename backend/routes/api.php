<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;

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
});