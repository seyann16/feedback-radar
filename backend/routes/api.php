<?php

use Illuminate\Support\Facades\Route;
use App\Http\Controllers\HealthController;

// Health check endpoints (no auth required)
Route::get('/health', [HealthController::class, 'check']);
Route::get('/health/live', [HealthController::class, 'liveness']);
Route::get('/health/ready', [HealthController::class, 'readiness']);

// API Version 1 (current)
Route::prefix('v1')->group(function () {
    require __DIR__.'/api/v1.php';
});

// Legacy routes (backward compatibility - redirect to v1)
Route::prefix('')->group(function () {
    require __DIR__.'/api/v1.php';
});
