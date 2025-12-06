<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * 
     * The creates the workspaces table which is the
     * foundation of the multi - tenant architecture.
     * 
     * Each workspace represents a separate customer/tenant
     * with isolated data
     */
    public function up(): void
    {
        Schema::create('workspaces', function (Blueprint $table) {
            $table->id();
            // Workspace name
            $table->string('name');
            // JSON settings for workspace-specific configuration
            $table->json('settings')->nullable();
            // Daily AI call counter - resets daily (security against overuse)
            $table->unsignedInteger('ai_calls_today')->default(0);
            // Workspaces owner (references users.id)
            $table->foreignId('owner_id')->constrained('users');
            // Timestamps for record keeping
            $table->timestamps();
            // Soft deletes for data retention (GDPR compliance)
            $table->softDeletes();
            
            // Indexes for performance
            $table->index('owner_id');
            $table->index('created_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('workspaces');
    }
};
