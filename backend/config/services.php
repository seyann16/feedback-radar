<?php

return [

    /*
    |--------------------------------------------------------------------------
    | Third Party Services
    |--------------------------------------------------------------------------
    |
    | This file is for storing the credentials for third party services such
    | as Mailgun, Postmark, AWS and more. This file provides the de facto
    | location for this type of information, allowing packages to have
    | a conventional file to locate the various service credentials.
    |
    */

    'postmark' => [
        'key' => env('POSTMARK_API_KEY'),
    ],

    'resend' => [
        'key' => env('RESEND_API_KEY'),
    ],

    'ses' => [
        'key' => env('AWS_ACCESS_KEY_ID'),
        'secret' => env('AWS_SECRET_ACCESS_KEY'),
        'region' => env('AWS_DEFAULT_REGION', 'us-east-1'),
    ],

    'slack' => [
        'notifications' => [
            'bot_user_oauth_token' => env('SLACK_BOT_USER_OAUTH_TOKEN'),
            'channel' => env('SLACK_BOT_USER_DEFAULT_CHANNEL'),
        ],
    ],

    'huggingface' => [
        'token' => env('HUGGINGFACE_TOKEN'),
        'model' => 'distilbert/distilbert-base-uncased-finetuned-sst-2-english',
        'endpoint' => 'https://router.huggingface.co/hf-inference/models/',
        'timeout' => 10,
        'retries' => 2,
    ],

    'openrouter' => [
        'token' => env('OPENROUTER_TOKEN'),
        'model' => 'openai/gpt-5.2-pro',
        'endpoint' => 'https://openrouter.ai/api/v1/chat/completions',
        'timeout' => 15,
        'retries' => 1,
    ],

];
