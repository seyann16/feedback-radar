<?php

namespace Tests\Feature;

use App\Models\User;
use App\Models\Workspace;
use App\Jobs\ProcessCsvJob;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Queue;
use Illuminate\Support\Facades\Storage;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class CsvUploadTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
        Queue::fake();
    }

    /** @test */
    public function user_can_upload_csv_file(): void
    {
        $user = User::factory()->create();
        $workspace = Workspace::factory()->create(['owner_id' => $user->id]);
        $workspace->users()->attach($user->id, ['role' =>'owner']);

        $this->actingAs($user);

        $file = UploadedFile::fake()->createWithContent(
            'feedback.csv',
            "text,timestamp,source\n\"Great product!\",2024-01-15,app_store\n\"Needs improvement\",2024-01-14,support_ticket"
        );

        $response = $this->postJson("/api/workspaces/{$workspace->id}/upload-csv", [
            'csv_file' => $file,
        ]);

        $response->assertStatus(202) // Accepted
            ->assertJsonStructure([
                'message',
                'job_id',
                'file_name',
                'file_size',
                'workspace_id',
            ]);

        // Assert file was stored
        $this->assertTrue(
            Storage::disk('local')->exists("temp/{$workspace->id}/" . basename($response->json('file_path') ?? ''))
        );
    }

    /** @test */
    public function csv_upload_requires_valid_file(): void
    {
        $user = User::factory()->create();
        $workspace = Workspace::factory()->create(['owner_id' => $user->id]);
        $workspace->users()->attach($user->id, ['role' => 'owner']);

        $this->actingAs($user);

        // Test invalid file type
        $file = UploadedFile::fake()->create('document.pdf', 100, 'application/pdf');

        $response = $this->postJson("/api/workspaces/{$workspace->id}/upload-csv", [
            'csv_file' => $file,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrorFor('csv_file');
        
        // Test file too large
        $file = UploadedFile::fake()->create('large.csv', 6000);    
    
        $response = $this->postJson("/api/workspaces/{$workspace->id}/upload-csv", [
            'csv_file' => $file,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrorFor('csv_file');
    }

    /** @test */
    public function csv_upload_requires_workspace_access(): void
    {
        $user1 = User::factory()->create();
        $user2 = User::factory()->create();
        $workspace = Workspace::factory()->create(['owner_id' => $user1->id]);
        $workspace->users()->attach($user1->id, ['role' => 'owner']);

        // User 2 tries to upload to user1's workspace
        $this->actingAs($user2);

        $file = UploadedFile::fake()->createWithContent(
            'feedback.csv',
            "text\n\"Test feedback\""
        );

        $response = $this->postJson("/api/workspaces/{$workspace->id}/upload-csv", [
            'csv_file' => $file,
        ]);

        $response->assertStatus(403); // Workspace not found or access denied
    }

    /** @test */
    public function process_csv_job_creates_feedback_items(): void
    {
        Queue::fake();

        $user = User::factory()->create();
        $workspace = Workspace::factory()->create(['owner_id' => $user->id]);
        $workspace->users()->attach($user->id, ['role' => 'owner']);

        $this->actingAs($user);

        $file = UploadedFile::fake()->createWithContent(
            'feedback.csv',
            "text,source\n\"Great product!\",\"app_store\"\n\"Could be better\",\"support_ticket\""
        );

        $response = $this->postJson("/api/workspaces/{$workspace->id}/upload-csv", [
            'csv_file' => $file,
        ]);

        $response->assertStatus(202);

        // Get the job instance
        Queue::assertPushed(function (ProcessCsvJob $job) use ($workspace) {
            // Manually run the job to test processing
            $job->handle();

            // Assert feedback items were created
            $this->assertDatabaseCount('feedback_items', 2);
            $this->assertDatabaseHas('feedback_items', [
                'workspace_id' => $workspace->id,
                'text' => 'Great product!',
                'source' => 'app_store',
            ]);
            $this->assertDatabaseHas('feedback_items', [
                'workspace_id' => $workspace->id,
                'text' => 'Could be better',
                'source' => 'support_ticket',
            ]);

            return true;
        });
    }

    /** @test */
    public function csv_processing_decrements_quota(): void
    {
        // Fix: Force the job to un immediately
        config(['queue.default' => 'sync']);

        $user = User::factory()->create();
        $workspace = Workspace::factory()->create([
            'owner_id' => $user->id,
            'ai_calls_today' => 0,
        ]);
        $workspace->users()->attach($user->id, ['role' => 'owner']);

        $this->actingAs($user);

        $csvContent = <<<CSV
            text,source
            "Great product!","app_store"
            "Could be better","support_ticket"
            "Love it!","twitter"
            CSV;

        $file = UploadedFile::fake()->createWithContent(
            'feedback.csv',
            $csvContent
        );

        $response = $this->postJson("/api/workspaces/{$workspace->id}/upload-csv", [
            'csv_file' => $file,
        ]);

        $response->assertStatus(202);

        // Get the job and run it
        Queue::assertPushed(function (ProcessCsvJob $job) use ($workspace) {
            $job->handle();

            // Refresh workspace to get updated AI calls
            $workspace->refresh();

            // Assert quota was decremented (3 rows = 3 AI calls)
            $this->assertEquals(3, $workspace->ai_calls_today);

            return true;
        });
    }

    /** @test */
    public function csv_processing_stops_when_quota_exceeded(): void
    {
        // Fix: Force the job to un immediately
        config(['queue.default' => 'sync']);

        $user = User::factory()->create();
        $workspace = Workspace::factory()->create([
            'owner_id' => $user->id,
            'ai_calls_today' => 98, // Close to limit
        ]);
        $workspace->users()->attach($user->id, ['role' => 'owner']);

        $this->actingAs($user);

        $csvContent = $csvContent = <<<CSV
            text,source
            "Row 1","web"
            "Row 2","web"
            "Row 3","web"
            "Row 4","web"
            "Row 5","web"
            CSV;

        $file = UploadedFile::fake()->createWithContent(
            'feedback.csv',
            $csvContent
        );

        $response = $this->postJson("/api/workspaces/{$workspace->id}/upload-csv", [
            'csv_file' => $file,
        ]);

        $response->assertStatus(202);

        Queue::assertPushed(function (ProcessCsvJob $job) use ($workspace) {
            $job->handle();

            // Refresh workspace
            $workspace->refresh();

            // Should stop at 100 (98 + 2 more rows)
            $this->assertEquals(100, $workspace->ai_calls_today);

            // Check only 2 feedback items were created
            $this->assertDatabaseCount('feedback_items', 2);

            return true;
        });
    }

    /** @test */
    public function user_can_check_upload_status(): void
    {
        $user = User::factory()->create();
        $workspace = Workspace::factory()->create(['owner_id' => $user->id]);
        $workspace->users()->attach($user->id, ['role' => 'owner']);

        $this->actingAs($user);

        $jobId = 'test-job-123';

        $response = $this->getJson("/api/workspaces/{$workspace->id}/upload-status/{$jobId}");

        $response->assertStatus(200)
            ->assertJsonStructure([
                'job_id',
                'status',
                'progress',
                'estimated_completion',
                'processed_rows',
                'total_rows',
            ]);
    }

    /** @test */
    public function user_can_view_recent_uploads(): void
    {
        $user = User::factory()->create();
        $workspace = Workspace::factory()->create(['owner_id' => $user->id]);
        $workspace->users()->attach($user->id, ['role' => 'owner']);

        $this->actingAs($user);

        $response = $this->getJson("/api/workspaces/{$workspace->id}/recent-uploads");

        $response->assertStatus(200)
            ->assertJsonStructure([
                'workspace_id',
                'uploads',
                'total_uploads',
                'successful_uploads',
                'failed_uploads',
                'pending_uploads',
            ]);
    }

    /** @test */
    public function csv_with_missing_text_column_fails(): void
    {
        $user = User::factory()->create();
        $workspace = Workspace::factory()->create(['owner_id' => $user->id]);
        $workspace->users()->attach($user->id, ['role' => 'owner']);

        $this->actingAs($user);

        // CSV without text column

        $file = UploadedFile::fake()->createWithContent(
            'feedback.csv',
            "timestamp,rating\n2024-01-15,5\n2024-01-14,3"
        );

        $response = $this->postJson("/api/workspaces/{$workspace->id}/upload-csv", [
            'csv_file' => $file,
        ]);

        $response->assertStatus(422)
            ->assertJsonValidationErrors('csv_file');
    }
}