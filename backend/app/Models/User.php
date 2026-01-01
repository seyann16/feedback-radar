<?php

namespace App\Models;

// use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;
use Spatie\Permission\Traits\HasRoles;

class User extends Authenticatable
{
    /** @use HasFactory<\Database\Factories\UserFactory> */
    use HasApiTokens, HasFactory, Notifiable, HasRoles;

    /**
     * The attributes that are mass assignable.
     *
     * @var list<string>
     */
    protected $fillable = [
        'name',
        'email',
        'password',
    ];

    /**
     * The attributes that should be hidden for serialization.
     *
     * @var list<string>
     */
    protected $hidden = [
        'password',
        'remember_token',
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
        ];
    }

    /**
     * Get all workspaces where user has a specific role.
     */
    public function workspacesWithRole(string $role)
    {
        return $this->workspaces()->wherePivot('role', $role)->get();
    }

    /**
     * Check if user has a role in a specific workspace.
     */
    public function hasRoleInWorkspace(string $role, Workspace $workspace): bool
    {
        $pivot = $this->workspaces()->where('workspace_id', $workspace->id)->first()?->pivot;
        return $pivot && $pivot->role === $role;
    }

    /**
     * Assign role to user in a specific workspaces.
     */
    public function assignRoleInWorkspace(string $role, Workspace $workspace): void
    {
        $this->workspaces()->updateExistingPivot($workspace->id, ['role' => $role]);

        // Also sync Spatie permissions based on role
        $roleModel = \Spatie\Permission\Models\Role::where('name', $role)->first();
        if ($roleModel) {
            $this->syncPermissions($roleModel->permissions, $workspace);
        }
    }

    /**
     * User's owned workspaces relationship.
     */
    public function ownedWorkspaces(): HasMany
    {
        return $this->hasMany(Workspace::class, 'owner_id')->withoutGlobalScopes();
    }

    /**
     * User to Workspaces Relationship.
     */
    public function workspaces(): BelongsToMany
    {
        $query = $this->belongsToMany(Workspace::class, 'workspace_user')
            ->withPivot('role')
            ->withTimestamps();

        if (app()->bound('currentWorkspaceId')) {
            $query->wherePivot('workspace_id', app('currentWorkspaceId'));
        }

        return $query;
    }
}
