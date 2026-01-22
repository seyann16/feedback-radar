import React, { useState } from "react";
import { useForm } from "react-hook-form";
import { Link, useNavigate } from "react-router-dom";
import { useAuthStore } from "../stores/useAuthStore";
import axiosInstance from "../lib/axiosInstance";
import { Radar } from "lucide-react";

type RegisterFormData = {
  name: string;
  email: string;
  password: string;
  password_confirmation: string;
};

const Register: React.FC = () => {
  const { register, handleSubmit, watch, formState: { errors } } = useForm<RegisterFormData>();
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const navigate = useNavigate();
  const login = useAuthStore((state) => state.login);

  const password = watch('password');

  const onSubmit = async (data: RegisterFormData) => {
    setIsLoading(true);
    setError(null);

    try {
      const response = await axiosInstance.post('/register', data);
      const { token, user, workspace } = response.data;

      // Convert single workspace to array format for store
      const workspaces = [{
        id: workspace.id,
        name: workspace.name,
        role: 'owner' as const,
        ai_calls_today: 0,
      }];

      // Update auth store
      login(token, user, workspaces);

      // Navigate to dashboard
      navigate('/dashboard', { replace: true });
    } catch (err: any) {
      if (err.response?.status === 422) {
        setError('Validation failed. Please check your input');
      } else if (err.response?.data.message) {
        setError(err.response.data.message);
      } else {
        setError('An error occurred during registration.');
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
          <div className="flex items-center gap-3">
            <Radar className="w-10 h-10 text-primary" />
            <h1 className="text-4xl font-bold text-text-primary mb-2">
              Join Feedback Radar
            </h1>
          </div>
          <p className="text-text-secondary">
            Start analyzing feedback in minutes!
          </p>
        </div>

        {/* Register Card */}
        <div className="bg-surface border border-border rounded-lg p-8 md:p-12">
          <h2 className="text-2xl font-semibold text-text-primary mb-6 text-center">
            Create your account
          </h2>

          {error && (
            <div className="mb-6 p-4 bg-error-light border border-border rounded-lg">
              <p className="text-error text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Name Field */}
            <div>
              <label htmlFor="name" className="block text-sm font-medium text-text-secondary mb-2">
                Full name
              </label>
              <input 
                id="name"
                type="text"
                {...register('name', {
                  required: 'Name is required',
                  minLength: {
                    value: 2,
                    message: 'Name must be at least 2 character',
                  },
                })}
                className="w-full px-4 py-3 rounded-lg border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                placeholder="John Doe" 
              />
              {errors.name && (
                <p className="mt-2 text-sm text-error">{errors.name.message}</p>
              )}
            </div>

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
                <label htmlFor="password" className="block text-sm font-medium text-text-secondary mb-2">
                  Password
                </label>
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
                <p className="mt-2 text-sm text-text-secondary">
                  Must be at least 8 characters long.
                </p>
              </div>

              {/* Confirm Password Field */}
              <div>
                <label htmlFor="password_confirmation" className="block text-sm font-medium text-text-secondary mb-2">
                  Confirm password
                </label>
                <input
                  id="password_confirmation"
                  type="password"
                  {...register('password_confirmation', {
                    required: 'Please confirm your password',
                    validate: (value) => value === password || 'Passwords do not match',
                  })}
                  className="w-full px-4 py-3 rounded-lg border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                  placeholder="••••••••" 
                />
                {errors.password_confirmation && (
                  <p className="mt-2 text-sm text-error">{errors.password_confirmation.message}</p>
                )}
              </div>

              {/* Terms Agreement */}
              <div className="flex items-center">
                <input 
                  id="terms"
                  type="checkbox"
                  className="h-4 w-4 text-primary rounded focus:ring-primary border-border" 
                />
                <label htmlFor="terms" className="ml-2 block text-sm text-text-secondary">
                  I agree to the{' '}
                  <Link
                    to="/terms"
                    className="text-primary hover:text-primary-hover"
                  >
                    Terms of Service
                  </Link>
                  {' '}and{' '}
                  <Link
                    to="/privacy"
                    className="text-primary hover:text-primary-hover"
                  >
                    Privacy Policy
                  </Link>
                </label>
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
                    Creating account...
                  </span>
                ) : (
                  'Create account'
                )}
              </button>
          </form>

          <div className="mt-8 pt-6 border-t border-border">
            <p className="text-center text-text-secondary">
              Already have an account?{' '}
              <Link
              to="/login"
              className="font-medium text-primary hover:text-primary-hover"
              >
                Sign in
              </Link>
            </p>
          </div>
        </div>

         {/* Security Notice */}
         <p className="mt-6 text-center text-sm text-text-tertiary">
            Your data is secured with enterprise-grade encryption and never stored in plain text.
          </p>
      </div>
    </div>
  );
}

export default Register;
