<?php

namespace App\Jobs;

use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Laravel\Sanctum\PersonalAccessToken;

class DeleteOldToken implements ShouldQueue
{
    use Queueable, Dispatchable, InteractsWithQueue, SerializesModels;

    protected $tokenId;

    /**
     * Create a new job instance.
     */
    public function __construct($tokenId)
    {
        $this->tokenId = $tokenId;
    }

    /**
     * Execute the job.
     */
    public function handle(): void
    {
        PersonalAccessToken::find($this->tokenId)?->delete();
    }
}
