<?php

namespace App\Http\Middleware;

use App\Http\Controllers\AuthController;
use Closure;
use Illuminate\Http\Request;
use Laravel\Sanctum\PersonalAccessToken;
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

        // Fix: Check if user is authenticated and response is successful
        if ($request->user() && $response->isSuccessful()) {

            // Fix: Get the token from the database
            $token = PersonalAccessToken::findToken($request->bearerToken());

            // If new token was created, add it to response headers
            if ($token && $token->tokenable_id === $request->user()->id) {
                $newToken = AuthController::refreshTokenIfNeeded($request->user());

                if ($newToken) {
                    $response->header('X-Refreshed-Token', $newToken);

                    // Also update the current request's token for immediate use
                    $request->headers->set('Authorization', 'Bearer ' . $newToken);
                
                    // Fix: Also add to JSON Response if its a JSON Response
                    if ($response->headers->get('Content-Type') === 'application/json') {
                        $content = json_decode($response->getContent(), true);
                        if (is_array($content)) {
                            $content['refreshed_token'] = $newToken;
                            $response->setContent(json_encode($content));
                        }
                    }
                }
            }
        }

        return $response;
    }
}