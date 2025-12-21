<?php

namespace App\Enums;

enum FeeedbackSentiment: string
{
    // Define the allowed values
    case POSITIVE = 'positive';
    case NEGATIVE = 'negative';
    case NEUTRAL = 'neutral';

    // Methods to handle UI Logic
    public function color(): string
    {
        return match($this) {
            self::POSITIVE => 'green',
            self::NEGATIVE => 'red',
            self::NEUTRAL => 'gray',
        };
    }

    public function emoji(): string
    {
        return match($this) {
            self::POSITIVE => '😊',
            self::NEGATIVE => '😊',
            self::NEUTRAL => '😊',
        };
    }

    public function label(): string
    {
        // Capitalize the first letter
        return ucfirst($this->value);
    }
}