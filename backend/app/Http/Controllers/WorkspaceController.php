<?php

namespace App\Http\Controllers;

use App\Models\Workspace;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use App\Scopes\WorkspaceScope;

class WorkspaceController extends Controller
{
    /**
     * Get all workspaces for the authenticated user.
     * 
     * @return \Illuminate\Http\JsonResponse
     */
    public function index()
    {
        /**
         * @var  \App\Models\User $user
         */
        $user = Auth::user();

        // Get workspaces with user's role, AI call count, and quota summary
        $workspaces = $user->workspaces()
            ->withPivot('role')
            ->get()
            ->map(function($workspace) {
                $quotaSummary = $workspace->getQuotaSummary();
                return [
                    'id' => $workspace->id,
                    'name' => $workspace->name,
                    'role' => $workspace->pivot->role,
                    'ai_calls_today' => $workspace->ai_calls_today,
                    'daily_limit' => $workspace->daily_limit,
                    'daily_remaining' => $workspace->getRemainingAiCalls(),
                    'quota_summary' => $quotaSummary,
                    'plan_type' => $workspace->plan_type ?? 'free',
                    'settings' => $workspace->settings,
                    'created_at' => $workspace->created_at,
                ];
            });
        
        return response()->json($workspaces);
    }

    /**
     * Create a new workspace
     * 
     * @param \Illuminate\Http\Request $request
     * @return \Illuminate\Http\JsonResponse
     */
    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
        ]);

        /**
         * @var \App\Models\User $user
         */
        $user = Auth::user();

        // Create workspace in transaction
        $workspace = DB::transaction(function () use ($request, $user) {
            // Create workspace with plan_type set to 'free' by default
            $workspace = Workspace::create([
                'name' => $request->name,
                'owner_id' => $user->id,
                'plan_type' => 'free', // Ensure plan_type is set
                'settings' => [
                    'theme' => 'light',
                    'language' => 'en',
                    'notifications' => true,
                ],
            ]);

            // Attach user as owner
            $workspace->users()->attach($user->id, ['role' => 'owner']);

            return $workspace;
        });

        $quotaSummary = $workspace->getQuotaSummary();
        return response()->json([
            'id' => $workspace->id,
            'name' => $workspace->name,
            'role' => 'owner',
            'ai_calls_today' => 0,
            'daily_limit' => $workspace->daily_limit,
            'daily_remaining' => $workspace->getRemainingAiCalls(),
            'quota_summary' => $quotaSummary,
            'plan_type' => $workspace->plan_type ?? 'free',
            'settings' => $workspace->settings,
        ], 201);
    }

    /**
     * Switch the current workspace context.
     * 
     * @param int $id
     * @return \Illuminate\Http\JsonResponse
     */
    public function switch($id)
    {
        /**
         * @var \App\Models\User $user
         */
        $user = Auth::user();

        // Verify user has access to this workspace
        // Verify user has access to this workspace
        $workspace = Workspace::whereHas('users', function ($query) use ($user, $id) {
            $query->where('user_id', $user->id)
                ->where('workspace_id', $id);
        })
        ->first();

        if (!$workspace) {
            return response()->json([
                'message' => 'Workspace not found or access denied'
            ], 404);
        }

        app()->singleton('currentWorkspaceId', fn() => $workspace->id);

        return response()->json([
            'message' => 'Workspace context switched',
            'workspace' => [
                'id' => $workspace->id,
                'name' => $workspace->name,
                'role' => $workspace->users()->first()->pivot->role,
            ],
        ]);
    }

    /**
     * Get workspace details.
     * 
     * @param int $id
     * @return \Illuminate\Http\JsonResponse
     */
    public function show($id)
    {
        /**
         * @var \App\Models\User $user
         */
        $user = Auth::user();

        $workspace = $user->workspaces()
            ->where('id', $id)
            ->withPivot('role')
            ->first();

        if (!$workspace) {
            return response()->json([
                'message' => 'Workspace not found',
            ], 404);
        }

        $quotaSummary = $workspace->getQuotaSummary();
        return response()->json([
            'id' => $workspace->id,
            'name' => $workspace->name,
            'role' => $workspace->pivot->role,
            'ai_calls_today' => $workspace->ai_calls_today,
            'daily_limit' => $workspace->daily_limit,
            'daily_remaining' => $workspace->getRemainingAiCalls(),
            'quota_summary' => $quotaSummary,
            'plan_type' => $workspace->plan_type ?? 'free',
            'settings' => $workspace->settings,
            'created_at' => $workspace->created_at,
            'user_count' => $workspace->users()->count(),
        ]);
    }

    /**
     * Update workspace
     * 
     * @param \Illuminate\Http\Request $request
     * @param int $id
     * @return \Illuminate\Http\JsonResponse
     */
    public function update(Request $request, $id)
    {
        /**
         * @var \App\Models\User $user
         */
        $user = Auth::user();

        $workspace = $user->workspaces()
            ->where('id', $id)
            ->withPivot('role')
            ->first();
        
        if (!$workspace) {
            return response()->json([
                'message' => 'Workspace not found',
            ], 404);
        }

        // Only owners and admins can update
        if(!in_array($workspace->pivot->role, ['owner', 'admin'])) {
            return response()->json([
                'message' => 'Insufficient permissions',
            ], 403);
        }

        $request->validate([
            'name' => 'sometimes|string|max:255',
            'settings' => 'sometimes|array',
        ]);

        if ($request->has('name')) {
            $workspace->name = $request->name;
        }

        if ($request->has('settings')) {
            $workspace->settings = array_merge(
                $workspace->settings ?? [],
                $request->settings
            );
        }

        $workspace->save();

        return response()->json([
            'message' => 'Workspace updated',
            'workspace' => $workspace,
        ]);
    }
}
