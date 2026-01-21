<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Validation\ValidationException;

class UserSettingsController extends Controller
{
    /**
     * Update authenticated user's profile (name/email).
     */
    public function updateProfile(Request $request)
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json(['message' => 'Unauthenticated'], 401);
        }

        $data = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255'],
        ]);

        app(\App\Actions\Fortify\UpdateUserProfileInformation::class)->update($user, $data);

        return response()->json([
            'message' => 'Profile updated',
            'user' => $user->fresh(),
        ]);
    }

    /**
     * Update authenticated user's password.
     */
    public function updatePassword(Request $request)
    {
        $user = Auth::user();

        if (!$user) {
            return response()->json(['message' => 'Unauthenticated'], 401);
        }

        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        // Fortify expects: current_password + password (no confirmation field used by action)
        try {
            app(\App\Actions\Fortify\UpdateUserPassword::class)->update($user, [
                'current_password' => $data['current_password'],
                'password' => $data['password'],
            ]);
        } catch (ValidationException $e) {
            throw $e;
        }

        return response()->json([
            'message' => 'Password updated',
        ]);
    }
}

