FROM richarvey/nginx-php-fpm:latest

# Image config
ENV WEBROOT /var/www/html/public
ENV PHP_ERRORS_STDERR 1
ENV APP_ENV production
ENV APP_DEBUG false
ENV LOG_CHANNEL stderr

# Allow composer to run as root
ENV COMPOSER_ALLOW_SUPERUSER 1

# Copy files
COPY . /var/www/html
COPY scripts/00-laravel-deploy.sh /var/www/html/scripts/00-laravel-deploy.sh

# Install dependencies
RUN composer install --no-dev --working-dir=/var/www/html

# Fix Permissions
RUN chown -R www-data:www-data /var/www/html/storage /var/www/html/bootstrap/cache