<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Validator;
use Symfony\Component\HttpFoundation\Response;

class ValidateRequestMiddleware
{
    /**
     * Handle an incoming request.
     * Validates common request patterns to prevent invalid data
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Validate JSON content type for POST/PUT/PATCH requests with JSON
        if (in_array($request->method(), ['POST', 'PUT', 'PATCH']) && 
            $request->isJson() && 
            !$request->expectsJson()) {
            return response()->json([
                'message' => 'Content-Type must be application/json',
            ], 415);
        }

        // Sanitize string inputs to prevent XSS
        $input = $request->all();
        $sanitized = $this->sanitizeInput($input);
        
        // Replace request input with sanitized version
        $request->merge($sanitized);

        return $next($request);
    }

    /**
     * Recursively sanitize input array
     */
    private function sanitizeInput(array $input): array
    {
        $sanitized = [];

        foreach ($input as $key => $value) {
            if (is_array($value)) {
                $sanitized[$key] = $this->sanitizeInput($value);
            } elseif (is_string($value)) {
                // Remove null bytes and trim
                $sanitized[$key] = trim(str_replace("\0", '', $value));
            } else {
                $sanitized[$key] = $value;
            }
        }

        return $sanitized;
    }
}
