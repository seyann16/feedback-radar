<?php

namespace App\Enums;

enum FeedbackStatus: string 
{
    case PENDING = 'pending';
    case PROCESSING = 'processing';
    case PROCESSED = 'processed';
    case FAILED = 'failed';

    public function label(): string
    {
        return match($this) {
            self::PENDING => 'Pending',
            self::PROCESSING => 'Processing...',
            self::PROCESSED => 'Processed',
            self::FAILED => 'Failed',
        };
    }

    public function color(): string
    {
        return match($this) {
            self::PENDING => 'gray',
            self::PROCESSING => 'blue',
            self::PROCESSED => 'green',
            self::FAILED => 'red',
        };
    }

    public function isFinished(): bool
    {
        return in_array($this, [self::PROCESSED, self::FAILED]);
    }
}