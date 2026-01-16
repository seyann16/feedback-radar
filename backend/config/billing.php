<?php

return [
    'plans' => [
        'free' => [
            'name' => 'Hobby',
            'id' => 'free',
            'description' => 'For hobby projects and testing',
            'limits' => [
                'ai_calls' => [
                    'daily' => 5,      // Reduced from 10 to 5 for demo
                    'monthly' => 50,    // Reduced from 100 to 50
                ],
                'csv_uploads' => [
                    'monthly' => 3,
                ],
                'features' => [
                    'basic_sentiment_analysis' => true,
                    'theme_extraction' => false,
                    'embeddings' => false,
                    'priority_support' => false,
                ],
            ],
        ],
        'demo' => [
            'name' => 'Demo',
            'id' => 'demo',
            'description' => 'Temporary demo access with full features',
            'limits' => [
                'ai_calls' => [
                    'daily' => 20,     // Limited but more than free
                    'monthly' => 200,
                ],
                'csv_uploads' => [
                    'monthly' => 10,
                ],
                'features' => [
                    'basic_sentiment_analysis' => true,
                    'theme_extraction' => true,
                    'embeddings' => true,
                    'priority_support' => false,
                ],
            ],
        ],
        'pro' => [
            'name' => 'Pro Radar',
            'id' => 'pro',
            'description' => 'Full access for serious projects',
            'limits' => [
                'ai_calls' => [
                    'daily' => 1000,    // High limit for paying users
                    'monthly' => 20000,
                ],
                'csv_uploads' => [
                    'monthly' => 9999,  // Effectively unlimited
                ],
                'features' => [
                    'basic_sentiment_analysis' => true,
                    'theme_extraction' => true,
                    'embeddings' => true,
                    'priority_support' => true,
                ],
            ],
        ],
    ],

    // Feature flags for each plan
    'feature_flags' => [
        'free' => [
            'can_export_csv' => true,
            'can_use_api' => false,
            'max_feedback_items' => 1000,
            'retention_days' => 30,
        ],
        'demo' => [
            'can_export_csv' => true,
            'can_use_api' => true,
            'max_feedback_items' => 5000,
            'retention_days' => 60,
        ],
        'pro' => [
            'can_export_csv' => true,
            'can_use_api' => true,
            'max_feedback_items' => 100000,
            'retention_days' => 365,
        ],
    ],
];
