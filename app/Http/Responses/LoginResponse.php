<?php

namespace App\Http\Responses;

use Laravel\Fortify\Contracts\LoginResponse as LoginResponseContract;
use Illuminate\Support\Facades\Auth;
use Laravel\Sanctum\PersonalAccessToken;

class LoginResponse implements LoginResponseContract
{
    /**
     * Create an HTTP response that returns the API token
     * 
     * This implements token refresh logic: new token X-Refreshed-Token Header
     * on each auth request.
     * 
     * @param \Illuminate\Http\Request $request
     * @return \Symfony\Component\HttpFoundation\Response
    */
    public function toResponse($request)
    {
        // Authenticate the user
        $user = Auth::user();

        // Create a new 15-minute token (token rotation)
        $token = $user->createToken('auth_token', ['*'], now()->addMinutes(15))->plainTextToken;
        
        // TODO: Get user's workspaces
        $workspaces = []; // Temporarily empty

        // TODO: Get current workspace
        $currentWorkspace = null; // Temporarily null

        $response = response()->json([
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
            ],
            'workspace' => $currentWorkspace,
            'workspaces' => $workspaces,
        ]);

        // Add the refreshed token to headers for potential frontend interception
        $response->header('X-Refreshed-Token', $token);
        return $response;
    }
}