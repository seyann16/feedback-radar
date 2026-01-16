<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     * 
     * Adds performance indexes for commonly queried columns.
     */
    public function up(): void
    {
        // Add fulltext index for feedback search (MySQL 5.6+)
        // Note: For PostgreSQL, use GIN index instead
        if (config('database.default') === 'mysql') {
            Schema::table('feedback_items', function (Blueprint $table) {
                // Check if index already exists using raw SQL
                $indexExists = $this->indexExists('feedback_items', 'feedback_items_text_fulltext');
                
                if (!$indexExists) {
                    $table->fullText(['text'])->name('feedback_items_text_fulltext');
                }
            });
        }

        // Add index on deleted_at for soft delete queries
        Schema::table('feedback_items', function (Blueprint $table) {
            $indexExists = $this->indexExists('feedback_items', 'feedback_items_deleted_at_index');
            
            if (!$indexExists) {
                $table->index('deleted_at')->name('feedback_items_deleted_at_index');
            }
        });

        Schema::table('workspaces', function (Blueprint $table) {
            $indexExists = $this->indexExists('workspaces', 'workspaces_deleted_at_index');
            
            if (!$indexExists) {
                $table->index('deleted_at')->name('workspaces_deleted_at_index');
            }
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        if (config('database.default') === 'mysql') {
            Schema::table('feedback_items', function (Blueprint $table) {
                if ($this->indexExists('feedback_items', 'feedback_items_text_fulltext')) {
                    $table->dropIndex('feedback_items_text_fulltext');
                }
            });
        }

        Schema::table('feedback_items', function (Blueprint $table) {
            if ($this->indexExists('feedback_items', 'feedback_items_deleted_at_index')) {
                $table->dropIndex('feedback_items_deleted_at_index');
            }
        });

        Schema::table('workspaces', function (Blueprint $table) {
            if ($this->indexExists('workspaces', 'workspaces_deleted_at_index')) {
                $table->dropIndex('workspaces_deleted_at_index');
            }
        });
    }

    /**
     * Check if an index exists on a table.
     * 
     * @param string $table
     * @param string $indexName
     * @return bool
     */
    private function indexExists(string $table, string $indexName): bool
    {
        $connection = Schema::getConnection();
        $driverName = $connection->getDriverName();

        if ($driverName === 'mysql') {
            $result = DB::select(
                "SHOW INDEX FROM `{$table}` WHERE Key_name = ?",
                [$indexName]
            );
            return count($result) > 0;
        }

        if ($driverName === 'pgsql') {
            $result = DB::select(
                "SELECT indexname FROM pg_indexes WHERE tablename = ? AND indexname = ?",
                [$table, $indexName]
            );
            return count($result) > 0;
        }

        if ($driverName === 'sqlite') {
            $result = DB::select(
                "SELECT name FROM sqlite_master WHERE type = 'index' AND tbl_name = ? AND name = ?",
                [$table, $indexName]
            );
            return count($result) > 0;
        }

        // Default: assume index doesn't exist (safer to try creating)
        return false;
    }
};
