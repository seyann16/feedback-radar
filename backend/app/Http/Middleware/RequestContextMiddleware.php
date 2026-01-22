<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Symfony\Component\HttpFoundation\Response;

class RequestContextMiddleware
{
    /**
     * Handle an incoming request.
     * Adds request ID and context to all logs
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Generate unique request ID
        $requestId = $request->header('X-Request-ID') ?: uniqid('req_', true);
        
        // Store in request for later use
        $request->attributes->set('request_id', $requestId);
        
        // Add context to all logs for this request
        Log::withContext([
            'request_id' => $requestId,
            'method' => $request->method(),
            'path' => $request->path(),
            'ip' => $request->ip(),
            'user_id' => auth()->id(),
            'workspace_id' => app()->bound('currentWorkspaceId') ? app('currentWorkspaceId') : null,
        ]);

        $response = $next($request);

        // Add request ID to response headers for tracing
        $response->headers->set('X-Request-ID', $requestId);

        return $response;
    }
}
