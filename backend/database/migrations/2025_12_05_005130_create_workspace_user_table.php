<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * 
     * This table creates many-to-many relationship between
     * users and workspaces.
     * This allows users to belong to multiple workspaces with
     * different roles.
     */
    public function up(): void
    {
        Schema::create('workspace_user', function (Blueprint $table) {
            // Composite primary key (workspace_id + user_id)
            $table->primary(['workspace_id', 'user_id']);
            // Foreign keys
            $table->foreignId('workspace_id')->constrained()->onDelete('cascade');
            $table->foreignId('user_id')->constrained()->onDelete('cascade');
            // Role enum: owner, admin, member (using Spatie permissions)
            $table->enum('role', ['owner', 'admin', 'member'])->default('member');
            // Timestamps
            $table->timestamps();

            // Indexes
            $table->index(['user_id', 'role']);
            $table->index(['workspace_id', 'role']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('workspace_user');
    }
};
