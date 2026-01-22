<?php

use App\Http\Controllers\AiHealthController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\WorkspaceController;
use App\Http\Controllers\UploadController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\FeedbackController;
use App\Http\Controllers\MockBillingController;
use App\Http\Controllers\UserSettingsController;
use App\Http\Controllers\ExportController;
use App\Http\Controllers\NotificationController;

// Public auth routes (no authentication required)
Route::post('/register', [AuthController::class, 'register']);
Route::post('/login', [AuthController::class, 'login']);

// Protected Routes (authentication required)
Route::middleware(['auth:sanctum', 'workspace.context', 'throttle:60,1'])->group(function (){
    // New: Route for manual token refresh
    Route::post('/refresh-token', [AuthController::class, 'refreshToken']);
    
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

    // List user's workspaces
    Route::get('/workspaces', [WorkspaceController::class, 'index']);

    // Create new workspace
    Route::post('/workspaces/create', [WorkspaceController::class, 'store']);

    // Switch workspace context
    Route::post('/workspaces/{id}/switch', [WorkspaceController::class, 'switch']);

    // Get workspace details
    Route::get('/workspaces/{id}', [WorkspaceController::class, 'show']);

    // Update workspace
    Route::put('/workspaces/{id}', [WorkspaceController::class, 'update']);

    // Test endpoint for multi-tenant isolation testing
    Route::get('/test-items', function () {
        $items = \App\Models\TestItem::all();
        return response()->json($items);
    });

    Route::post('/test-items', function (Request $request) {
        $item = \App\Models\TestItem::create([
            'name' => $request->name,
            'data' => $request->data,
        ]);
        return response()->json($item, 201);
    });

    // Upload CSV file
    Route::post('/workspaces/{workspaceId}/upload-csv', [UploadController::class, 'uploadCsv']);

    // Get upload status
    Route::get('/workspaces/{workspaceId}/upload-status/{csvUploadId}', [UploadController::class, 'uploadStatus']);

    // Get recent uploads
    Route::get('/workspaces/{workspaceId}/recent-uploads', [UploadController::class, 'recentUploads']);

    // Exports
    Route::get('/workspaces/{workspaceId}/export/feedback.csv', [ExportController::class, 'feedbackCsv']);
    Route::get('/workspaces/{workspaceId}/export/themes.csv', [ExportController::class, 'themesCsv']);
    Route::get('/workspaces/{workspaceId}/export/analytics.csv', [ExportController::class, 'analyticsCsv']);
    Route::get('/workspaces/{workspaceId}/export/workspace.zip', [ExportController::class, 'workspaceZip']);

    // AI Health Routes
    Route::get('/ai/health', [AiHealthController::class, 'health']);
    Route::get('/ai/usage', [AiHealthController::class, 'usage']);
    Route::post('/ai/reset-circuit-breaker', [AiHealthController::class, 'resetCircuitBreaker']);
    
    // Feedback Search Endpoint
    Route::get('/feedback', [FeedbackController::class, 'index']);

    // User settings
    Route::put('/user/profile', [UserSettingsController::class, 'updateProfile']);
    Route::put('/user/password', [UserSettingsController::class, 'updatePassword']);

    // Notifications
    Route::get('/notifications', [NotificationController::class, 'index']);
    Route::get('/notifications/unread-count', [NotificationController::class, 'unreadCount']);
    Route::post('/notifications/{id}/read', [NotificationController::class, 'markRead']);
    Route::post('/notifications/read-all', [NotificationController::class, 'markAllRead']);
});

// Dashboard API Routes
Route::middleware(['auth:sanctum', 'workspace.context', 'throttle:60,1'])->prefix('dashboard')->group(function () {
    // Main dashboard endpoint (all data)
    Route::get('/', [DashboardController::class, 'index']);
    
    // Individual endpoints for specific data
    Route::get('/summary', [DashboardController::class, 'summary']);
    Route::get('/sentiment-trend', [DashboardController::class, 'sentimentTrend']);
    Route::get('/themes', [DashboardController::class, 'themes']);
    Route::get('/activity', [DashboardController::class, 'activity']);
    Route::get('/quota', [DashboardController::class, 'quota']);
    
    // Cache management (admin only)
    Route::middleware(['can:manage-cache,workspace'])->group(function () {
        Route::post('/workspace/{workspace}/refresh-cache', [DashboardController::class, 'refreshCache']);
        Route::get('/workspace/{workspace}/cache-stats', [DashboardController::class, 'cacheStats']);
        // Cache health endpoint
        Route::get('/workspace/{workspace}/cache-health', [DashboardController::class, 'cacheHealth']);
    });
});

// Analytics API Routes
Route::middleware(['auth:sanctum', 'workspace.context', 'throttle:60,1'])->prefix('analytics')->group(function () {
    // Comprehensive analytics endpoint (all data)
    Route::get('/', [\App\Http\Controllers\AnalyticsController::class, 'index']);
    
    // Individual analytics endpoints
    Route::get('/volume-trends', [\App\Http\Controllers\AnalyticsController::class, 'volumeTrends']);
    Route::get('/source-distribution', [\App\Http\Controllers\AnalyticsController::class, 'sourceDistribution']);
    Route::get('/sentiment-distribution', [\App\Http\Controllers\AnalyticsController::class, 'sentimentDistribution']);
    Route::get('/themes-trends', [\App\Http\Controllers\AnalyticsController::class, 'themesWithTrends']);
    Route::get('/hourly-distribution', [\App\Http\Controllers\AnalyticsController::class, 'hourlyDistribution']);
    Route::get('/upload-activity', [\App\Http\Controllers\AnalyticsController::class, 'uploadActivity']);
    Route::get('/performance', [\App\Http\Controllers\AnalyticsController::class, 'performanceMetrics']);
});

// Billing Routes (protected with rate limiting)
Route::prefix('workspaces/{workspace}')->middleware(['auth:sanctum', 'throttle:10,1'])->group(function () {
    Route::get('/billing', [\App\Http\Controllers\BillingController::class, 'getBillingInfo']);
    Route::post('/billing/checkout', [\App\Http\Controllers\BillingController::class, 'checkout']);
    Route::post('/billing/cancel', [\App\Http\Controllers\BillingController::class, 'cancelSubscription']);
    Route::post('/billing/resume', [\App\Http\Controllers\BillingController::class, 'resumeSubscription']);
    
    // Keep mock routes for development/testing (remove in production)
    if (app()->environment('local', 'testing')) {
        Route::post('/upgrade/pro', [\App\Http\Controllers\MockBillingController::class, 'upgradeToPro']);
        Route::post('/upgrade/demo', [\App\Http\Controllers\MockBillingController::class, 'upgradeToDemo']);
        Route::post('/downgrade/free', [\App\Http\Controllers\MockBillingController::class, 'downgradeToFree']);
        Route::post('/reset-quota', [\App\Http\Controllers\MockBillingController::class, 'resetQuota']);
    }
});
