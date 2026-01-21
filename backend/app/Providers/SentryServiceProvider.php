<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Facades\Log;

class SentryServiceProvider extends ServiceProvider
{
    /**
     * Register services.
     */
    public function register(): void
    {
        // Sentry will auto-register if package is installed
    }

    /**
     * Bootstrap services.
     */
    public function boot(): void
    {
        // Configure Sentry context if available
        if (class_exists('\Sentry\State\Scope')) {
            $this->configureSentryContext();
        }
    }

    /**
     * Configure Sentry with user and workspace context
     */
    private function configureSentryContext(): void
    {
        // Set user context when authenticated
        if (auth()->check()) {
            \Sentry\configureScope(function (\Sentry\State\Scope $scope): void {
                $user = auth()->user();
                $scope->setUser([
                    'id' => $user->id,
                    'email' => $user->email,
                    'username' => $user->name,
                ]);

                // Add workspace context if available
                if (app()->bound('currentWorkspaceId')) {
                    $scope->setTag('workspace_id', app('currentWorkspaceId'));
                }
            });
        }
    }
}
