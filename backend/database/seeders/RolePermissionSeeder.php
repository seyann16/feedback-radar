<?php

namespace Database\Seeders;

use Illuminate\Database\Console\Seeds\WithoutModelEvents;
use Illuminate\Database\Seeder;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;
use App\Models\User;
use App\Models\Workspace;

class RolePermissionSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        // Reset cached roles and permissions
        app()[PermissionRegistrar::class]->forgetCachedPermissions();
        
        // Create permissions
        $permissions = [
            // Workspace permissions
            'workspace.view',
            'workspace.create',
            'workspace.update',
            'workspace.delete',
            'workspace.manage_users',

            // Feedback permissions
            'feedback.view',
            'feedback.create',
            'feedback.update',
            'feedback.delete',
            'feedback.export',

            // CSV upload permissions
            'csv.upload',
            'csv.process',

            // Theme permissions
            'theme.view',
            'theme.manage',

            // Billing permissions
            'billing.view',
            'billing.manage',

            // Settings permissions
            'settings.view',
            'settings.manage',
        ];

        foreach ($permissions as $permission) {
            Permission::firstOrCreate(['name' => $permission]);
        }

        // Create roles and assign permissions
        $ownerPermissions = $permissions; // Owner has all permissions

        $adminPermissions = array_filter($permissions, function ($permission) {
            // Admins can do everything except delete workspace and manage billing
            return !in_array($permission, ['workspace.delete', 'billing.manage']);
        });

        $memberPermissions = [
            'workspace.view',
            'feedback.view',
            'feedback.create',
            'theme.view',
        ];

        // Create roles
        $owner = Role::firstOrCreate(['name' => 'owner']);
        $owner->syncPermissions($ownerPermissions);

        $admin = Role::firstOrCreate(['name' => 'admin']);
        $admin->syncPermissions($adminPermissions);

        $member = Role::firstOrCreate(['name' => 'member']);
        $member->syncPermissions($memberPermissions);

        // Assign owner role to first user (if exists)
        $firstUser = User::first();
        if ($firstUser) {
            $firstUser->assignRole('owner');

            // Also assign to all workspaces they own
            foreach ($firstUser->ownedWorkspaces as $workspace) {
                app(PermissionRegistrar::class)->setPermissionsTeamId($workspace->id);
                $firstUser->syncRoles(['owner']);
            }
        }

        $this->command->info('Roles and permissions seeded successfully!');
    }
}
