<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class WorkspaceContextMiddleware
{
    /**
     * Handle an incoming request
     * 
     * @param \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response) $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Get workspace id from route parameter or request header
        $workspaceId = $request->route('workspaceId')
            ?: $request->header('X-Workspace-Id')
            ?: $request->input('workspace_id');

        // Set workspace context for the request
        if ($workspaceId) {
            app()->instance('currentWorkspaceId', $workspaceId);
        }

        return $next($request);
    }
}