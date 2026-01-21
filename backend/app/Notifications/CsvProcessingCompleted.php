<?php

namespace App\Notifications;

use App\Models\CsvUpload;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class CsvProcessingCompleted extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public CsvUpload $csvUpload)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $workspaceId = $this->csvUpload->workspace_id;
        $frontend = rtrim(env('FRONTEND_URL', 'http://localhost:5173'), '/');

        return (new MailMessage)
            ->subject('CSV processing completed')
            ->greeting('Your upload is ready')
            ->line("File: {$this->csvUpload->original_name}")
            ->line("Processed rows: {$this->csvUpload->processed_rows} / {$this->csvUpload->total_rows}")
            ->line("Failed rows: {$this->csvUpload->failed_rows}")
            ->action('View dashboard', "{$frontend}/dashboard")
            ->line("Workspace ID: {$workspaceId}");
    }

    public function toArray(object $notifiable): array
    {
        return [
            'type' => 'csv.completed',
            'title' => 'CSV processing completed',
            'message' => "Processed {$this->csvUpload->processed_rows} / {$this->csvUpload->total_rows} rows ({$this->csvUpload->failed_rows} failed).",
            'csv_upload_id' => $this->csvUpload->id,
            'workspace_id' => $this->csvUpload->workspace_id,
            'file_name' => $this->csvUpload->original_name,
            'status' => $this->csvUpload->status,
            'created_at' => now()->toIso8601String(),
        ];
    }
}

