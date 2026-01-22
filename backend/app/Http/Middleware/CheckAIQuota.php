<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use App\Models\Workspace;
use App\Services\AIQuotaGuard;
use Illuminate\Support\Facades\Log;

class CheckAIQuota
{
    protected $quotaGuard;

    public function __construct(AIQuotaGuard $quotaGuard)
    {
        $this->quotaGuard = $quotaGuard;
    }

    public function handle(Request $request, Closure $next)
    {
        $workspace = $request->route('workspace') ?? $request->user()->currentWorkspace;
        
        if (!$workspace instanceof Workspace) {
            $workspace = Workspace::find($workspace);
        }

        if (!$workspace) {
            return response()->json(['message' => 'Workspace not found'], 404);
        }

        // Check quota for AI operations
        $estimatedCost = $request->input('estimated_cost', 1);
        
        if (!$this->quotaGuard->checkQuota($workspace, 'ai_call', $estimatedCost)) {
            return response()->json([
                'message' => 'AI quota exceeded',
                'quota_info' => $workspace->getQuotaSummary(),
                'remaining' => $this->quotaGuard->getRemainingQuota($workspace),
            ], 429); // Too Many Requests
        }

        return $next($request);
    }
}
