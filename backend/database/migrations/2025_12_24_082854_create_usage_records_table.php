<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * 
     * Creates usage_records table for auditing ai calls and quota usage
     */
    public function up(): void
    {
        Schema::create('usage_records', function (Blueprint $table) {
            $table->id();
            // Workspace reference
            $table->foreignId('workspace_id')->constrained()->onDelete('cascade');
            // Metric being recorded
            $table->string('metric');
            // Count/value of the metric
            $table->integer('count')->default(1);
            // Additional context (JSON)
            $table->json('context')->nullable();
            // Timestamps
            $table->timestamp('recorded_at')->useCurrent();
            
            // Indexes for performance and reporting
            $table->index(['workspace_id', 'metric', 'recorded_at']);
            $table->index(['workspace_id', 'recorded_at']);
            $table->index('metric');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('usage_records');
    }
};
