<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * 
     * Adds monthly AI credits counter to workspaces table.
     * This column is required by the Workspace model and AIQuotaGuard service.
     */
    public function up(): void
    {
        Schema::table('workspaces', function (Blueprint $table) {
            $table->unsignedInteger('ai_credits_used_this_month')->default(0)->after('ai_calls_today');
            $table->index('ai_credits_used_this_month'); // Index for quota queries
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('workspaces', function (Blueprint $table) {
            $table->dropIndex(['ai_credits_used_this_month']);
            $table->dropColumn('ai_credits_used_this_month');
        });
    }
};
