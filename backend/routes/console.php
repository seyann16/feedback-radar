<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;
use Illuminate\Support\Facades\Storage;
use App\Jobs\BatchThemeExtraction;
use App\Models\Workspace;

Artisan::command('inspire', function () {
    $this->comment(Inspiring::quote());
})->purpose('Display an inspiring quote');

// Reset AI quotas daily at midnight
Schedule::command('quotas:reset')->dailyAt('00:00');

// Clean up old temp files every hour
Schedule::call(function (): void {
    // Clean up files older than 24 hours
    $files = Storage::files('tmp');

    foreach ($files as $file) {
        if (Storage::lastModified($file) < now()->subDay()->timestamp) {
            Storage::delete($file);
        }
    }
})->hourly();

// Run nightly theme extraction for all workspaces
Schedule::call(function () {
    $workspaces = Workspace::all();
    foreach ($workspaces as $workspace) {
        BatchThemeExtraction::dispatch($workspace->id)
            ->onQueue('theme-extraction');
    }
})->dailyAt('02:00')->name('nightly-theme-extraction');
