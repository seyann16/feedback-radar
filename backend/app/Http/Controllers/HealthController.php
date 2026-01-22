<?php

namespace App\Http\Controllers;

use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Redis;

class HealthController extends Controller
{
    /**
     * Comprehensive health check endpoint
     * Returns status of all critical services
     */
    public function check(): JsonResponse
    {
        $checks = [
            'status' => 'healthy',
            'timestamp' => now()->toIso8601String(),
            'services' => [],
        ];

        // Database check
        try {
            DB::connection()->getPdo();
            $checks['services']['database'] = [
                'status' => 'healthy',
                'response_time_ms' => $this->measureTime(function () {
                    DB::select('SELECT 1');
                }),
            ];
        } catch (\Exception $e) {
            $checks['services']['database'] = [
                'status' => 'unhealthy',
                'error' => $e->getMessage(),
            ];
            $checks['status'] = 'degraded';
        }

        // Cache check
        try {
            $testKey = 'health_check_' . time();
            Cache::put($testKey, 'test', 10);
            $value = Cache::get($testKey);
            Cache::forget($testKey);
            
            $checks['services']['cache'] = [
                'status' => $value === 'test' ? 'healthy' : 'unhealthy',
                'response_time_ms' => $this->measureTime(function () use ($testKey) {
                    Cache::put($testKey, 'test', 10);
                    Cache::get($testKey);
                    Cache::forget($testKey);
                }),
            ];
        } catch (\Exception $e) {
            $checks['services']['cache'] = [
                'status' => 'unhealthy',
                'error' => $e->getMessage(),
            ];
            $checks['status'] = 'degraded';
        }

        // Queue check (if using Redis)
        if (config('queue.default') === 'redis') {
            try {
                $queueSize = Redis::connection()->llen('queues:default');
                $checks['services']['queue'] = [
                    'status' => 'healthy',
                    'pending_jobs' => $queueSize,
                ];
            } catch (\Exception $e) {
                $checks['services']['queue'] = [
                    'status' => 'unhealthy',
                    'error' => $e->getMessage(),
                ];
                $checks['status'] = 'degraded';
            }
        }

        // Storage check
        try {
            $testPath = storage_path('app/health_check_' . time() . '.txt');
            file_put_contents($testPath, 'test');
            $read = file_get_contents($testPath);
            unlink($testPath);
            
            $checks['services']['storage'] = [
                'status' => $read === 'test' ? 'healthy' : 'unhealthy',
            ];
        } catch (\Exception $e) {
            $checks['services']['storage'] = [
                'status' => 'unhealthy',
                'error' => $e->getMessage(),
            ];
            $checks['status'] = 'degraded';
        }

        $statusCode = $checks['status'] === 'healthy' ? 200 : 503;
        
        return response()->json($checks, $statusCode);
    }

    /**
     * Simple liveness probe (for Kubernetes/Docker)
     */
    public function liveness(): JsonResponse
    {
        return response()->json([
            'status' => 'alive',
            'timestamp' => now()->toIso8601String(),
        ]);
    }

    /**
     * Readiness probe (checks if app can serve traffic)
     */
    public function readiness(): JsonResponse
    {
        try {
            // Quick database check
            DB::select('SELECT 1');
            
            return response()->json([
                'status' => 'ready',
                'timestamp' => now()->toIso8601String(),
            ]);
        } catch (\Exception $e) {
            return response()->json([
                'status' => 'not_ready',
                'error' => $e->getMessage(),
                'timestamp' => now()->toIso8601String(),
            ], 503);
        }
    }

    /**
     * Measure execution time of a callable
     */
    private function measureTime(callable $callback): float
    {
        $start = microtime(true);
        $callback();
        return round((microtime(true) - $start) * 1000, 2);
    }
}
