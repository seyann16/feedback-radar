<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;
use Laravel\Sanctum\TransientToken;

class AuthController extends Controller
{
    /**
     * Handle user registration
     * 
     * This endpoint:
     * 1. Validates registration data
     * 2. Creates the user
     * 3. Creates a default workspace for the user
     * 4. Assigns the user as workspace owner
     * 5. Returns token, user, and workspace
     * 
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function register(Request $request)
    {
        // Validate registration data
        $request->validate([
            'name' => 'required|string|max:255',
            'email' => 'required|string|email|max:255|unique:users',
            'password' => 'required|string|min:8|confirmed',
        ]);

        // Create the user
        $user = User::create([
            'name' => $request->name,
            'email' => $request->email,
            'password' => Hash::make($request->password),
        ]);

        // Create default workspace for the user
        $workspace = Workspace::create([
            'name' => $request->name . "'s Workspace",
            'owner_id' => $user->id,
            'settings' => [
                'theme' => 'light',
                'language' => 'en',
                'notifications' => true,
            ],
        ]);

        // Attach user to workspace as owner
        $workspace->users()->attach($user->id, ['role' => 'owner']);

        // Create 15-minute token
        $token = $user->createToken('auth_token', ['*'], now()->addMinutes(15))->plainTextToken;

        // Return response with new token in header
        return response()->json([
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
            ],
            'workspace' => [
                'id' => $workspace->id,
                'name' => $workspace->name,
            ],
        ], 201)->header('X-Refreshed-Token', $token);
    }

    /**
     * Handle user login.
     * 
     * This endpoint:
     * 1. Validates credentials
     * 2. Checks if user exists and password matches
     * 3. Creates new token (token rotation)
     * 4. Returns token, user, and workspaces
     */
    public function login(Request $request)
    {
        // Validate login data
        $request->validate([
            'email' => 'required|email',
            'password' => 'required',
        ]);

        // Find user by email
        $user = User::where('email', $request->email)->first();

        // Check password
        if (!$user || !Hash::check($request->password, $user->password)) {
            throw ValidationException::withMessages([
                'email' => ['The provided credentials are incorrect.'],
            ]);
        }

        // Create new 15-minute token
        $token = $user->createToken('auth_token', ['*'], now()->addMinutes(15))->plainTextToken;

        // Get user's workspaces with their roles
        $workspaces = $user->workspaces()->withPivot('role')->get()->map(function ($workspace) {
            return [
                'id' => $workspace->id,
                'name' => $workspace->name,
                'role' => $workspace->pivot->role,
                'ai_calls_today' => $workspace->ai_calls_today,
            ];
        });

        // Return response with new token in header
        return response()->json([
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
            ],
            'workspaces' => $workspaces,
            'current_workspace' => $workspaces->first(), // Default to first workspace
        ])->header('X-Refreshed-Token', $token);
    }

    /**
     * Handle user logout.
     * 
     * This endpoint:
     * 1. Revokes the current access token
     * 2. Returns success message
     * 
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function logout(Request $request)
    {
        // Revoke the current access token
        $request->user()->currentAccessToken()->delete();

        return response()->json([
            'message' => 'Successfully logged out',
        ]);
    }

    /**
     * Refresh the current token if it's about to expire.
     * 
     * This method is called from middleware on each authenticated
     * request.
     * This implements the sliding session/token rotation pattern.
     * 
     * @param \App\Models\User $user
     * @return string|null New token if refreshed, null otherwise
     */
    public static function refreshTokenIfNeeded(User $user): ?string
    {
        $currentToken = $user->currentAccessToken();

        if (!$currentToken) {
            return null;
        }

        if ($currentToken instanceof TransientToken) {
            return null;
        }

        // Fix: Only refresh PersonalAccessToken objects with expires_at
        if ($currentToken instanceof PersonalAccessToken && $currentToken->expires_at) {
            // Check if token expires in less than 5 minutes
            $expiresAt = $currentToken->expires_at;
            $fiveMinutesFromNow = now()->addMinutes(5);

            if ($expiresAt && $expiresAt->lt($fiveMinutesFromNow)) {
                // Use cache lock to prevent race conditions with concurrent requests
                $lockKey = "token_refresh_{$user->id}";
                $lock = \Illuminate\Support\Facades\Cache::lock($lockKey, 10); // 10 second lock

                if ($lock->get()) {
                    try {
                        // Re-check token after acquiring lock (double-check pattern)
                        $user->refresh();
                        $currentToken = $user->currentAccessToken();
                        
                        if ($currentToken instanceof PersonalAccessToken && 
                            $currentToken->expires_at && 
                            $currentToken->expires_at->lt($fiveMinutesFromNow)) {
                            
                            // Token is about to expire, create new one
                            $newToken = $user->createToken('auth_token', ['*'], now()->addMinutes(15))->plainTextToken;

                            // Schedule old token deletion in 1 minute which is after response is sent
                            \App\Jobs\DeleteOldToken::dispatch($currentToken->id)->delay(now()->addMinute());

                            return $newToken;
                        }
                    } finally {
                        $lock->release();
                    }
                }
                // If lock couldn't be acquired, another request is handling token refresh
                // Return null to avoid duplicate token creation
            }
        }

        return null;
    }

    /**
     * New: Explicit token refresh endpoint for manual token renewal
     */
    public function refreshToken(Request $request)
    {
        $user = $request->user();

        // Revoke current token
        $request->user()->currentAccessToken()->delete();

        // Create new 15 - Minute Token
        $token = $user->createToken('auth_token', ['*'], now()->addMinutes(15))->plainTextToken;

        return response()->json([
            'token' => $token,
            'message' => 'Token refreshed successfully',
        ])->header('X-Refreshed-Token', $token);
    }
}
