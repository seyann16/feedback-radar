<?php

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::get('/user', function (Request $request) {
    return $request->user();
})->middleware('auth:sanctum');

// Test route to verify if the auth is working
Route::middleware('auth:sanctum')->get('/test-auth', function (Request $request) {
    return response()->json([
        'message' => 'Authentication Successful!',
        'user' => $request->user(),
        'token_expires_at' => $request->user()->currentAccesstoken()->expires_at,
    ]);
});
