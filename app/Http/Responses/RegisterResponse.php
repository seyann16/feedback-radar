<?php

namespace App\Http\Responses;

use Laravel\Fortify\Contracts\RegisterResponse as RegisterResponseContract;
use Illuminate\Support\Facades\Auth;
use Laravel\Sanctum\PersonalAccessToken;

class RegisterResponse implements RegisterResponseContract
{
    /**
     *  Create and HTTP response that returns the API token.
     * 
     *  This implements the security requirement: return tokem, user, and workspace
     *  after successful registration.
     * 
     *  @param \Illuminate\Http\Request $request
     *  @return \Symfony\Component\HttpFoundation\Response
    */

    public function toResponse($request)
    {   
        // Authenticate user
        $user = Auth::user();

        // Create a 15-minute token (matching the sanctum config)
        $token = $user->createToken('auth_token', ['*'], now()->addMinutes(15))->plainTextToken;
    
        // TODO: Create default workspace
        $workspace = null;

        return response()->json([
            'token' => $token,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
            ],
            'workspace' => $workspace,
        ], 201); // 201 Created status for registration
    }
}