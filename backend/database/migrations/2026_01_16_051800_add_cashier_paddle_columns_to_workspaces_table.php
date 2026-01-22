<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * 
     * Adds Cashier Paddle columns to workspaces table.
     * These columns are required by Laravel Cashier Paddle for subscription management.
     */
    public function up(): void
    {
        Schema::table('workspaces', function (Blueprint $table) {
            // Paddle customer ID
            $table->string('paddle_id')->nullable()->unique()->after('plan_type');
            
            // Paddle customer email (for billing)
            $table->string('paddle_email')->nullable()->after('paddle_id');
            
            // Trial end date (if applicable)
            $table->timestamp('trial_ends_at')->nullable()->after('paddle_email');
            
            // Indexes for performance
            $table->index('paddle_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('workspaces', function (Blueprint $table) {
            $table->dropIndex(['paddle_id']);
            $table->dropColumn(['paddle_id', 'paddle_email', 'trial_ends_at']);
        });
    }
};
