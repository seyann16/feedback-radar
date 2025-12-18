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
        $workspaceId = $request->route(param: 'workspaceId')
            ?: $request->header('X-Workspace-Id')
            ?: $request->input('workspace_id');

        // Set workspace context for the request
        if ($workspaceId) {
            $user = $request->user();
           // Bypass relationship cache and query the DB directly
            $hasAccess = \Illuminate\Support\Facades\DB::table('workspace_user')
                ->where('user_id', $user?->id)
                ->where('workspace_id', (int) $workspaceId)
                ->exists();

            if (!$hasAccess) {
                abort(403, 'Unauthorized access to this workspace.');
            }

            app()->instance('currentWorkspaceId', $workspaceId);

        }

        return $next($request);
    }
}