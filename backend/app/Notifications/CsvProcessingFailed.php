<?php

namespace App\Notifications;

use App\Models\CsvUpload;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

class CsvProcessingFailed extends Notification implements ShouldQueue
{
    use Queueable;

    public function __construct(public CsvUpload $csvUpload, public string $reason)
    {
    }

    public function via(object $notifiable): array
    {
        return ['database', 'mail'];
    }

    public function toMail(object $notifiable): MailMessage
    {
        $frontend = rtrim(env('FRONTEND_URL', 'http://localhost:5173'), '/');

        return (new MailMessage)
            ->subject('CSV processing failed')
            ->greeting('Your upload failed')
            ->line("File: {$this->csvUpload->original_name}")
            ->line("Reason: {$this->reason}")
            ->action('Try again', "{$frontend}/upload");
    }

    public function toArray(object $notifiable): array
    {
        return [
            'type' => 'csv.failed',
            'title' => 'CSV processing failed',
            'message' => $this->reason,
            'csv_upload_id' => $this->csvUpload->id,
            'workspace_id' => $this->csvUpload->workspace_id,
            'file_name' => $this->csvUpload->original_name,
            'status' => 'failed',
            'created_at' => now()->toIso8601String(),
        ];
    }
}

