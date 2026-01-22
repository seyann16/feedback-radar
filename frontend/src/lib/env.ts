/**
 * Environment variable validation and access
 * Validates required environment variables at startup
 */

interface EnvConfig {
  VITE_API_URL: string;
}

const requiredEnvVars: (keyof EnvConfig)[] = ['VITE_API_URL'];

function validateEnv(): EnvConfig {
  const missing: string[] = [];

  for (const key of requiredEnvVars) {
    if (!import.meta.env[key]) {
      missing.push(key);
    }
  }

  if (missing.length > 0) {
    const errorMessage = `Missing required environment variables: ${missing.join(', ')}\n\n` +
      `Please create a .env file in the frontend directory with these variables.\n` +
      `See .env.example for reference.`;
    
    // In development, show helpful error
    if (import.meta.env.DEV) {
      console.error(errorMessage);
      throw new Error(errorMessage);
    } else {
      // In production, throw generic error (don't expose env var names)
      throw new Error('Application configuration error. Please contact support.');
    }
  }

  return {
    VITE_API_URL: import.meta.env.VITE_API_URL!,
  };
}

// Validate and export environment variables
export const env = validateEnv();
