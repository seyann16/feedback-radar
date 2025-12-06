<?php

namespace App\Http\Middleware;

use App\Http\Controllers\AuthController;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class RefreshTokenMiddleware
{
    /**
     * Handle an incoming request.
     * 
     * @param \Closure(\Illuminate\Http\Request): 
     * (\Symfony\Component\HttpFoundation\Response) $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Get the response
        $response = $next($request);

        // Check if user is authenticated
        if ($request->user()) {
            // Try  to refresh token if needed
            $newToken = AuthController::refreshTokenIfNeeded($request->user());

            // If new token was created, add it to response headers
            if ($newToken) {
                $response->header('X-Refreshed-Token', $newToken);

                // Also update the current request's token for immediate use
                $request->headers->set('Authorization', 'Bearer ' . $newToken);
            }
        }

        return $response;
    }
}