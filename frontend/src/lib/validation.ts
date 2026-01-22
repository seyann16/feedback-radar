/**
 * Client-side validation utilities
 * Provides reusable validation functions for forms and inputs
 */

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

/**
 * Validate email format
 */
export function validateEmail(email: string): ValidationResult {
  if (!email || email.trim() === '') {
    return { isValid: false, error: 'Email is required' };
  }

  const emailRegex = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i;
  if (!emailRegex.test(email)) {
    return { isValid: false, error: 'Invalid email format' };
  }

  return { isValid: true };
}

/**
 * Validate password strength
 */
export function validatePassword(password: string, minLength: number = 8): ValidationResult {
  if (!password || password.length === 0) {
    return { isValid: false, error: 'Password is required' };
  }

  if (password.length < minLength) {
    return { isValid: false, error: `Password must be at least ${minLength} characters` };
  }

  // Optional: Add complexity requirements
  // const hasUpperCase = /[A-Z]/.test(password);
  // const hasLowerCase = /[a-z]/.test(password);
  // const hasNumber = /\d/.test(password);
  // if (!hasUpperCase || !hasLowerCase || !hasNumber) {
  //   return { isValid: false, error: 'Password must contain uppercase, lowercase, and numbers' };
  // }

  return { isValid: true };
}

/**
 * Validate workspace name
 */
export function validateWorkspaceName(name: string): ValidationResult {
  if (!name || name.trim() === '') {
    return { isValid: false, error: 'Workspace name is required' };
  }

  if (name.trim().length < 2) {
    return { isValid: false, error: 'Workspace name must be at least 2 characters' };
  }

  if (name.length > 255) {
    return { isValid: false, error: 'Workspace name must be less than 255 characters' };
  }

  // Prevent potentially problematic characters
  const invalidChars = /[<>\"'&]/;
  if (invalidChars.test(name)) {
    return { isValid: false, error: 'Workspace name contains invalid characters' };
  }

  return { isValid: true };
}

/**
 * Validate CSV file
 */
export function validateCsvFile(file: File): ValidationResult {
  // Check file type
  const validTypes = ['text/csv', 'application/vnd.ms-excel', 'text/plain'];
  const validExtensions = ['.csv'];
  const fileExtension = '.' + file.name.split('.').pop()?.toLowerCase();

  if (!validTypes.includes(file.type) && !validExtensions.includes(fileExtension)) {
    return { isValid: false, error: 'File must be a CSV file' };
  }

  // Check file size (5MB max)
  const maxSize = 5 * 1024 * 1024; // 5MB
  if (file.size > maxSize) {
    return { isValid: false, error: 'File size must be less than 5MB' };
  }

  if (file.size === 0) {
    return { isValid: false, error: 'File is empty' };
  }

  return { isValid: true };
}

/**
 * Validate date range
 */
export function validateDateRange(start: Date | null, end: Date | null): ValidationResult {
  if (start && end && start > end) {
    return { isValid: false, error: 'Start date must be before end date' };
  }

  // Check if dates are too far in the future
  const maxFutureDate = new Date();
  maxFutureDate.setFullYear(maxFutureDate.getFullYear() + 1);
  
  if (start && start > maxFutureDate) {
    return { isValid: false, error: 'Start date cannot be more than 1 year in the future' };
  }

  if (end && end > maxFutureDate) {
    return { isValid: false, error: 'End date cannot be more than 1 year in the future' };
  }

  return { isValid: true };
}

/**
 * Sanitize string input (basic XSS prevention)
 */
export function sanitizeString(input: string): string {
  if (!input) return '';
  
  // Remove potentially dangerous characters
  return input
    .replace(/[<>]/g, '') // Remove < and >
    .trim();
}

/**
 * Validate and sanitize workspace name
 */
export function validateAndSanitizeWorkspaceName(name: string): { isValid: boolean; error?: string; sanitized?: string } {
  const sanitized = sanitizeString(name);
  const validation = validateWorkspaceName(sanitized);
  
  if (!validation.isValid) {
    return validation;
  }

  return { isValid: true, sanitized };
}
