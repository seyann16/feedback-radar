#!/bin/bash
echo "Caching configuration..."
php artisan config:cache
php artisan route:cache
php artisan view:cache