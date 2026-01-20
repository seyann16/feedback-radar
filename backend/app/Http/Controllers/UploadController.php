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
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Bus;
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

        // Create CSV Upload record first for status tracking
        $csvUpload = \App\Models\CsvUpload::create([
            'workspace_id' => $workspaceId,
            'user_id' => $user->id,
            'file_name' => basename($filePath),
            'file_path' => $filePath,
            'original_name' => $file->getClientOriginalName(),
            'status' => 'pending',
            'metadata' => [
                'uploaded_at' => now()->toISOString(),
                'file_size' => $file->getSize(),
            ],
        ]);

        // Execute CSV job IMMEDIATELY by calling handle() directly
        // This bypasses the queue system entirely and ensures processing happens
        // We do this in background to avoid blocking the HTTP response
        try {
            // Update status to processing
            $csvUpload->update(['status' => 'processing']);
            
            // Create job instance
            $job = new ProcessCsvJob($filePath, $workspaceId, $user->id, $csvUpload->id);
            
            // Execute job immediately by calling handle() directly
            // This is the most reliable way to ensure jobs execute
            // Note: This will block the request until processing completes
            // For large files, consider using queue workers in production
            $job->handle();
            
            Log::info('CSV job executed successfully', [
                'csv_upload_id' => $csvUpload->id,
            ]);
        } catch (\Exception $e) {
            Log::error('Failed to process CSV job', [
                'csv_upload_id' => $csvUpload->id,
                'error' => $e->getMessage(),
                'trace' => $e->getTraceAsString(),
            ]);
            
            // Update CSV upload status to failed
            $csvUpload->update([
                'status' => 'failed',
                'metadata' => array_merge($csvUpload->metadata ?? [], [
                    'error' => $e->getMessage(),
                    'failed_at' => now()->toISOString(),
                ]),
            ]);
            
            // Return error response but don't break the upload
            return response()->json([
                'message' => 'CSV uploaded but processing failed: ' . $e->getMessage(),
                'csv_upload_id' => $csvUpload->id,
                'file_name' => $file->getClientOriginalName(),
                'status' => 'failed',
                'error' => $e->getMessage(),
            ], 500);
        }

        return response()->json([
            'message' => 'CSV uploaded successfully. Processing started.',
            'csv_upload_id' => $csvUpload->id,
            'file_name' => $file->getClientOriginalName(),
            'file_size' => $file->getSize(),
            'workspace_id' => $workspaceId,
            // Return the *actual* current status (job may have already completed)
            'status' => $csvUpload->fresh()->status,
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
     * @param int $csvUploadId
     * @return JsonResponse
     */
    public function uploadStatus(Request $request, $workspaceId, $csvUploadId): JsonResponse
    {
        $user = $request->user();

        // Validate workspace access
        $workspace = Workspace::where('id', $workspaceId)
            ->whereHas('users', function ($query) use ($user) {
                $query->where('user_id', $user->id);
            })->first();

        if (!$workspace) {
            return response()->json([
                'message' => 'Workspace not found or access denied.',
            ], 404);
        }

        $csvUpload = \App\Models\CsvUpload::where('id', $csvUploadId)
            ->where('workspace_id', $workspaceId)
            ->first();

        if (!$csvUpload) {
            return response()->json([
                'message' => 'CSV upload not found.',
            ], 404);
        }

        // Calculate progress percentage
        $progress = 0;
        $stage = 'uploaded';
        
        if ($csvUpload->total_rows > 0) {
            $progress = min(100, round(($csvUpload->processed_rows / $csvUpload->total_rows) * 100, 1));
        }

        // Determine current stage based on status and metadata
        $metadata = $csvUpload->metadata ?? [];
        if (isset($metadata['stage'])) {
            $stage = $metadata['stage'];
        } else {
            switch ($csvUpload->status) {
                case 'pending':
                    $stage = 'uploaded';
                    break;
                case 'processing':
                    if ($csvUpload->processed_rows > 0) {
                        $stage = 'analyzing';
                    } else {
                        $stage = 'parsing';
                    }
                    break;
                case 'completed':
                    $stage = 'completed';
                    break;
                case 'failed':
                    $stage = 'failed';
                    break;
            }
        }

        // Estimate completion time
        $estimatedCompletion = null;
        if ($csvUpload->status === 'processing' && $csvUpload->processed_rows > 0 && $csvUpload->total_rows > 0) {
            $remainingRows = $csvUpload->total_rows - $csvUpload->processed_rows;
            // Estimate ~0.5 seconds per row
            $estimatedSeconds = $remainingRows * 0.5;
            $estimatedCompletion = now()->addSeconds($estimatedSeconds)->toIso8601String();
        }

        return response()->json([
            'csv_upload_id' => $csvUpload->id,
            'status' => $csvUpload->status,
            'stage' => $stage,
            'progress' => $progress,
            'processed_rows' => $csvUpload->processed_rows,
            'total_rows' => $csvUpload->total_rows,
            'failed_rows' => $csvUpload->failed_rows,
            'file_name' => $csvUpload->original_name,
            'estimated_completion' => $estimatedCompletion,
            'created_at' => $csvUpload->created_at->toIso8601String(),
            'updated_at' => $csvUpload->updated_at->toIso8601String(),
            'metadata' => $metadata,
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

        if (!$workspace) {
            return response()->json([
                'message' => 'Workspace not found or access denied.',
            ], 404);
        }

        $limit = (int) $request->query('limit', 10);
        $limit = max(1, min($limit, 50));

        $uploads = \App\Models\CsvUpload::query()
            ->where('workspace_id', $workspaceId)
            ->orderByDesc('created_at')
            ->limit($limit)
            ->get()
            ->map(function (\App\Models\CsvUpload $upload) {
                return [
                    'id' => $upload->id,
                    'original_name' => $upload->original_name,
                    'status' => $upload->status,
                    'processed_rows' => (int) ($upload->processed_rows ?? 0),
                    'total_rows' => (int) ($upload->total_rows ?? 0),
                    'failed_rows' => (int) ($upload->failed_rows ?? 0),
                    'created_at' => $upload->created_at?->toIso8601String(),
                    'updated_at' => $upload->updated_at?->toIso8601String(),
                    'metadata' => $upload->metadata ?? [],
                ];
            });

        return response()->json([
            'workspace_id' => (int) $workspaceId,
            'uploads' => $uploads,
        ]);
    }
}
