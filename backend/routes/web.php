<?php

use Illuminate\Support\Facades\Route;

Route::get('/', function () {
    return view('welcome');
});

// Paddle Webhook Route (must be in web.php, not api.php, to bypass CSRF)
Route::post('/paddle/webhook', [\App\Http\Controllers\WebhookController::class, '__invoke'])
    ->middleware(\Laravel\Paddle\Http\Middleware\VerifyWebhookSignature::class);
