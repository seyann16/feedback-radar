import React, { useState } from "react";
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useAuthStore } from "../stores/useAuthStore";
import axiosInstance from "../lib/axiosInstance";
import { Radar } from "lucide-react";
import { useUIStore } from "../stores/useUIStore";

type LoginFormData = {
  email: string;
  password: string;
};

const Login: React.FC = () => {
  const { register, handleSubmit, formState: { errors } } = useForm<LoginFormData>();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const navigate = useNavigate();
  const location = useLocation();
  const login = useAuthStore((state) => state.login);

  const from = (location.state as any)?.from?.pathname || '/dashboard';

  const onSubmit = async (data: LoginFormData) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await axiosInstance.post('/login', data);
      
      // Validate response structure
      if (!response.data) {
        throw new Error('Invalid response from server');
      }

      const { token, user, workspaces, current_workspace } = response.data;

      // Validate required fields
      if (!token) {
        throw new Error('No authentication token received');
      }

      if (!user) {
        throw new Error('No user data received');
      }

      if (!workspaces || !Array.isArray(workspaces)) {
        throw new Error('Invalid workspaces data received');
      }

      // Update auth store
      login(token, user, workspaces);

      // Show welcome toast
      const { addToast } = useUIStore.getState();
      addToast({
        type: 'success',
        title: 'Welcome back!',
        message: `You're now logged in to ${current_workspace?.name || workspaces[0]?.name || 'your workspace'}`,
        duration: 5000,
      });
      
      // Navigate to intended destination or dashboard
      navigate(from, { replace: true });
    } catch (err: any) {
      console.error('Login error:', err);
      console.error('Error details:', {
        message: err.message,
        response: err.response,
        status: err.response?.status,
        data: err.response?.data,
        stack: err.stack,
      });
      
      // Handle network errors
      if (!err.response) {
        if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
          setError('Request timed out. Please try again.');
        } else if (err.message?.includes('Network Error') || err.message?.includes('Failed to fetch')) {
          setError('Network error. Please check your connection and try again.');
        } else {
          setError(err.message || 'Network error. Please check your connection and try again.');
        }
        return;
      }

      // Handle specific HTTP status codes
      const status = err.response?.status;
      const errorData = err.response?.data;

      if (status === 422) {
        const validationErrors = errorData?.errors;
        if (validationErrors) {
          const firstError = Object.values(validationErrors)[0];
          setError(Array.isArray(firstError) ? firstError[0] : String(firstError));
        } else {
          setError(errorData?.message || 'Invalid email or password');
        }
      } else if (status === 401) {
        setError('Invalid email or password');
      } else if (status === 429) {
        setError('Too many login attempts. Please try again later.');
      } else if (status >= 500) {
        setError('Server error. Please try again later.');
      } else if (errorData?.message) {
        setError(errorData.message);
      } else if (err.message) {
        setError(err.message);
      } else {
        setError(`An error occurred (${status || 'unknown'}). Please try again.`);
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg-primary flex items-center justify-center p-8">
      <div className="w-full max-w-md">
        {/* Logo/Header */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center gap-3">
            <Radar className="w-10 h-10 text-primary" />
            <h1 className="text-4xl font-bold text-text-primary mb-2">
              Feedback Radar
            </h1>
          </div>
          <p className="text-text-secondary">
            AI-powered feedback analysis
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-surface border border-border rounded-lg p-8 md:p-12">
          <h2 className="text-2xl font-semibold text-text-primary mb-6 text-center">
            Sign in to your account
          </h2>

          {error && (
            <div className="mb-6 p-4 bg-error-light border border-border rounded-lg">
              <p className="text-error text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Email Field */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-text-secondary mb-2">
                Email address
              </label>
              <input 
                id="email"
                type="email"
                {...register('email', {
                  required: 'Email is required',
                  pattern: {
                    value: /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i,
                    message: 'Invalid email address',
                  },
                })}
                className="w-full px-4 py-3 rounded-lg border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="you@example.com" 
              />
              {errors.email && (
                <p className="mt-2 text-sm text-error">{errors.email.message}</p>
              )}
            </div>

            {/* Password Field */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <label htmlFor="password" className="block text-sm font-medium text-text-secondary">
                  Password
                </label>
                <Link 
                  to="/forgot-password"
                  className="text-sm text-primary hover:text-primary-hover"
                >
                  Forgot password?
                </Link>
              </div>
              <input 
                id="password"
                type="password"
                {...register('password', {
                  required: 'Password is required',
                  minLength: {
                    value: 8,
                    message: 'Password must be at least 8 characters'
                  },
                })} 
                className="w-full px-4 py-3 rounded-lg border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="••••••••"
              />
              {errors.password && (
                <p className="mt-2 text-sm text-error">{errors.password.message}</p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-primary text-white font-medium py-3 px-6 rounded-lg hover:bg-primary-hover focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {isLoading ? (
                <span className="flex items-center justify-center">
                  <svg className="animate-spin -ml-1 mr-3 h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                  Signing in...
                </span>
              ) : (
                'Sign in'
              )}
            </button>
          </form>

          <div className="mt-8 pt-6 border-t border-border">
            <p className="text-center text-text-secondary">
              Don't have an account?{' '}
              <Link
                to="/register"
                className="font-medium text-primary hover:text-primary-hover"
              >
                Sign up
              </Link>
            </p>
          </div>
        </div>

        {/* Security Notice */}
        <p className="mt-6 text-center text-sm text-text-tertiary">
          Your data is secured with 256-bit SSL encryption and 15-minute token rotation.
        </p>
      </div>
    </div>
  );
};

export default Login;
