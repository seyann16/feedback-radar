<?php

namespace App\Providers;

use Illuminate\Support\ServiceProvider;
use Illuminate\Support\Facades\Gate;
use App\Models\User;
use App\Models\Workspace;
use Illuminate\Support\Facades\URL;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        //
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        Gate::define('manage-cache', function (User $user, Workspace $workspace) {
            // Allow if user is a global admin
            if ($user->hasRole('admin')) {
                return true;
            }

            // Allow if user belongs to this specific workspace and is the owner
            $member = $user->workspaces()
                           ->where('id', $workspace->id)
                           ->first();

            return $member && $member->pivot->role === 'owner';
        });

        if($this->app->environment('production')) {
            URL::forceScheme('https');
        }
    }
}
