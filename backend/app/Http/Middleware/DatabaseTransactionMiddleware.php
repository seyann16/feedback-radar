<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpFoundation\Response;

class DatabaseTransactionMiddleware
{
    /**
     * Handle an incoming request.
     * Wraps request in database transaction for write operations
     *
     * @param  \Closure(\Illuminate\Http\Request): (\Symfony\Component\HttpFoundation\Response)  $next
     */
    public function handle(Request $request, Closure $next): Response
    {
        // Only wrap write operations in transactions
        if (!in_array($request->method(), ['POST', 'PUT', 'PATCH', 'DELETE'])) {
            return $next($request);
        }

        return DB::transaction(function () use ($next, $request) {
            $response = $next($request);

            // Only commit if response is successful
            if ($response->getStatusCode() >= 200 && $response->getStatusCode() < 300) {
                return $response;
            }

            // Rollback on error
            DB::rollBack();
            return $response;
        });
    }
}
