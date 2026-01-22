/**
 * Error logging utility
 * Logs errors to console in development and can be extended for production error tracking
 */

interface ErrorContext {
  [key: string]: any;
}

class ErrorLogger {
  /**
   * Log an error with optional context
   */
  error(message: string, error: Error | unknown, context?: ErrorContext): void {
    const errorObj = error instanceof Error ? error : new Error(String(error));
    
    if (import.meta.env.DEV) {
      console.error(`[ErrorLogger] ${message}`, {
        error: errorObj,
        message: errorObj.message,
        stack: errorObj.stack,
        context,
      });
    } else {
      // In production, you could send to error tracking service (e.g., Sentry)
      console.error(`[ErrorLogger] ${message}`, errorObj, context);
      
      // Example: Send to error tracking service
      // if (window.Sentry) {
      //   window.Sentry.captureException(errorObj, {
      //     extra: { message, ...context },
      //   });
      // }
    }
  }

  /**
   * Log a warning
   */
  warn(message: string, context?: ErrorContext): void {
    if (import.meta.env.DEV) {
      console.warn(`[ErrorLogger] ${message}`, context);
    }
  }

  /**
   * Log info
   */
  info(message: string, context?: ErrorContext): void {
    if (import.meta.env.DEV) {
      console.info(`[ErrorLogger] ${message}`, context);
    }
  }
}

export const errorLogger = new ErrorLogger();
