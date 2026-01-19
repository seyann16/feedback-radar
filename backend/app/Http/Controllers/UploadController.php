<?php

namespace App\Http\Controllers;

use App\Models\Workspace;
use App\Enums\FeedbackStatus;
use App\Jobs\ProcessCsvJob;
use Illuminate\Http\Request;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\Validator;
use Illuminate\Validation\ValidationException;

class UploadController extends Controller
{
    /**
     * Handle CSV upload for a workspace.
     * 
     * @param Request $request
     * @param int $workspaceId
     * @return JsonResponse
     * 
     * @throws ValidationException
     */
    public function uploadCsv(Request $request, $workspaceId): JsonResponse
    {
        // Validate workspace access
        $user = $request->user();
        $workspace = Workspace::where('id', $workspaceId)
            ->whereHas('users', function ($query) use ($user) {
                $query->where('user_id', $user->id);
            })->first();

        if (!$workspace) {
            return response()->json([
                'message' => 'Workspace not found or access denied.',
            ], 404);
        }

        // Validate the uploaded file
        $validator = Validator::make($request->all(), [
            'csv_file' => [
                'required',
                'file',
                'mimetypes:text/csv,text/plain,application/csv,text/comma-separated-values,application/excel,application/vnd.ms-excel,application/vnd.msexcel',
                'max:5120', // 5MB in kilobytes
            ],
        ]);

        if ($validator->fails()) {
            throw new ValidationException($validator);
        }

        $file = $request->file('csv_file');

        // Additional CSV validation
        $this->validateCsvFile($file);

        // Create temporary storage directory with proper permissions
        $tempDir = "temp/{$workspaceId}";
        if (!Storage::exists($tempDir)) {
            Storage::makeDirectory($tempDir);
        }

        // Generate unique filename
        $fileName = Str::uuid() . '.csv';
        $filePath = "{$tempDir}/{$fileName}";

        if ($file->getSize() > 5 * 1024 * 1024) { // 5MB
            throw ValidationException::withMessages([
                'csv_file' => ['File size exceeds 5MB limit.'],
            ]);
        }
        
        // Store the file temporarily
        Storage::putFileAs("temp/{$workspaceId}", $file, $fileName);

        Log::info('CSV uploaded', [
            'workspace_id' => $workspaceId,
            'user_id' => $user->id,
            // Security: Don't log full file path, only filename
            'file_name' => $file->getClientOriginalName(),
            'file_size' => $file->getSize(),
            'storage_path' => basename($filePath), // Only filename, not full path
        ]);

        // Dispatch the CSV processing job
        // In local environment with sync queue, jobs process immediately
        // With database queue, jobs need queue workers to process them
        $job = ProcessCsvJob::dispatch($filePath, $workspaceId, $user->id)
            ->onQueue('csv-processing');
        
        $jobId = method_exists($job, 'getJobId') 
            ? $job->getJobId() 
            : (string) Str::uuid();

        return response()->json([
            'message' => 'CSV uploaded successfully. Processing started.',
            'job_id' => $jobId,
            'file_name' => $file->getClientOriginalName(),
            'file_size' => $file->getSize(),
            'workspace_id' => $workspaceId,
        ], 202);      
    }

    /**
     * Validate CSV file structure.
     * 
     * @param \Illuminate\Http\UploadedFile $file
     */
    private function validateCsvFile($file): void
    {
        // Open file for reading
        $handle = fopen($file->getPathname(), 'r');
    
        if (!$handle) {
            throw ValidationException::withMessages([
                'csv_file' => ['Could not read CSV file.'],
            ]);
        }

        // Read first row (headers)
        $headers = fgetcsv($handle);

        if ($headers === false) {
            fclose($handle);
            throw ValidationException::withMessages([
                'csv_file' => ['CSV file is empty or invalid.'],
            ]);
        }

        // Validate at least one row of data exists
        $firstDataRow = fgetcsv($handle);

        if ($firstDataRow === false) {
            fclose($handle);
            throw ValidationException::withMessages([
                'csv_file' => ['CSV file contains no data rows.'],
            ]);
        }

        fclose($handle);

        // Validate headers
        $this->validateCsvHeaders($headers);
    }

    /**
     * Validate CSV headers for expected structure.
     * 
     * @param array $headers
     * @throws ValidationException
     */
    private function validateCsvHeaders(array $headers): void
    {
        // Clean headers (remove BOM, trim whitespace)
        $headers = array_map(function ($header) {
            // Remove UTF-8 BOM if present
            $header = preg_replace('/^\xEF\xBB\xBF/', '', $header);
            return trim($header);
        }, $headers);

        // Check for required columns
        $hasTextColumn = false;

        foreach ($headers as $header) {
            $lowerHeader = strtolower($header);

            // Look for common feedback text column names
            if (in_array($lowerHeader, ['text', 'feedback', 'comment', 'review', 'message'])) {
                $hasTextColumn = true;
                break;
            }
        }

        if (!$hasTextColumn) {
            throw ValidationException::withMessages([
                'csv_file' => ['CSV must contain a column for feedback text (e.g., "text", "feedback", "comment").'],
            ]);
        }

        Log::debug('CSV headers validated', [
            'headers' => $headers,
            'has_text_column' => $hasTextColumn,
        ]);
    }

    /**
     * Get CSV upload status
     * 
     * @param Request $request
     * @param int $workspaceId
     * @param string $jobId
     * @return JsonResponse
     */
    public function uploadStatus(Request $request, $workspaceId, $jobId): JsonResponse
    {
        // In production, we will check the actual job status from queue
        // For now, we'll return a mock status
        $statuses = array_column(FeedbackStatus::cases(), 'value');
        $mockStatus = $statuses[array_rand($statuses)];

        $mockProgress = match($mockStatus) {
            'pending' => 0,
            'processing' => rand(30, 80),
            'processed' => 100,
            'failed' => rand(0, 100), 
        };

        return response()->json([
            'job_id' => $jobId,
            'status' => $mockStatus,
            'progress' => $mockProgress,
            'estimated_completion' => now()->addMinutes(rand(1, 10))->toIso8601String(),
            'processed_rows' => rand(0, 1000),
            'total_rows' => 1000,
        ]);
    }

    /**
     * Get recent uploads for a workspace.
     * 
     * @param Request $request
     * @param int $workspaceId
     * @return JsonResponse
     */
    public function recentUploads(Request $request, $workspaceId): JsonResponse
    {
        $user = $request->user();

        // Validate workspace access
        $workspace = Workspace::where('id', $workspaceId)
            ->whereHas('users', function ($query) use ($user) {
                $query->where('user_id', $user->id);
            })->first();

        // In production, we would query actual upload history
        // For now, return mock data
        $uploads = [
            [
                'id' => Str::uuid(),
                'file_name' => 'customer_feedback_q1.csv',
                'status' => 'completed',
                'processed_rows' => 1250,
                'total_rows' => 1250,
                'uploaded_at' => now()->subDays(1)->toIso8601String(),
                'completed_at' => now()->subDays(1)->addMinutes(5)->toIso8601String(),
            ],
            [
                'id' => Str::uuid(),
                'file_name' => 'app_reviews_march.csv',
                'status' => 'processing',
                'processed_rows' => 750,
                'total_rows' => 1500,
                'uploaded_at' => now()->subHours(2)->toIso8601String(),
                'completed_at' => null,
            ],
            [
                'id' => Str::uuid(),
                'file_name' => 'survey_data_feb.csv',
                'status' => 'failed',
                'processed_rows' => 0,
                'total_rows' => 500,
                'uploaded_at' => now()->subDays(3)->toIso8601String(),
                'completed_at' => now()->subDays(3)->addMinutes(1)->toIso8601String(),
                'error_message' => 'Invalid CSV format on row 45',
            ],
        ];

        return response()->json([
            'workspace_id' => $workspaceId,
            'uploads' => $uploads,
            'total_uploads' => count($uploads),
            'successful_uploads' => 1,
            'failed_uploads' => 1,
            'pending_uploads' => 1,
        ]);
    }
}
