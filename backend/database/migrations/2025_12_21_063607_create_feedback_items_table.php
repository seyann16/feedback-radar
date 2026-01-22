<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * 
     * Creates the feedback_items table to store processed feedback data.
     * 
     * Each row represents one feedback item from a csv row.
     */
    public function up(): void
    {
        Schema::create('feedback_items', function (Blueprint $table) {
            $table->id();

            // Workspace reference (multi-tenant isolation)
            $table->foreignId('workspace_id')->constrained()->onDelete('cascade');

            // Source of feedback
            $table->string('source')->nullable();

            // The actual feedback text
            $table->text('text');

            // Sentiment analysis result
            $table->enum('sentiment', ['positive', 'negative', 'neutral'])->default('neutral');

            // Confidence score from AI (0-1)
            $table->float('sentiment_confidence')->default(0);

            // Extracted themes/tags (stored as JSON array)
            $table->json('themes')->nullable();

            // Metadata from CSV (stored as JSON for flexibility)
            $table->json('metadata')->nullable();

            // Processing status
            $table->enum('status', ['pending', 'processing', 'processed', 'failed'])->default('pending');

            // Error message if processing failed
            $table->text('error_message')->nullable();

            // Timestamps
            $table->timestamps();

            // Soft deletes for GDPR compliance
            $table->softDeletes();

            // Indexes for performance
            $table->index(['workspace_id', 'created_at']);
            $table->index(['workspace_id', 'sentiment']);
            $table->index(['workspace_id', 'status']);
            $table->index(['created_at']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('feedback_items');
    }
};
