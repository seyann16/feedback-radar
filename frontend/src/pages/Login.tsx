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
      const { token, user, workspaces, current_workspace } = response.data;

      // Update auth store
      login(token, user, workspaces);

      // Show welcome toast
      const { addToast } = useUIStore.getState();
      addToast({
        type: 'success',
        title: 'Welcome back!',
        message: `You're now logged in to ${current_workspace?.name || 'your workspace'}`,
        duration: 5000,
      });
      
      // Navigate to intended destination or dashboard
      navigate(from, { replace: true });
    } catch (err: any) {
      if (err.response?.status === 422) {
        setError('Invalid email or password');
      } else if (err.response?.data?.message) {
        setError(err.response.data.message);
      } else {
        setError('An error occurred. Please try again.');
      }
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-cool-50 to-slate-cool-100 flex items-center justify-center p-8">
      <div className="w-full max-w-md">
        {/* Logo/Header */}
        <div className="text-center mb-12">
          <div className="flex items-center justify-center gap-3">
            <Radar className="w-10 h-10 text-slate-cool-900" />
            <h1 className="text-4xl font-bold text-slate-cool-900 mb-2">
              Feedback Radar
            </h1>
          </div>
          <p className="text-slate-cool-600">
            AI-powered feedback analysis
          </p>
        </div>

        {/* Login Card */}
        <div className="bg-white rounded-3xl shadow-clay p-12">
          <h2 className="text-2xl font-semibold text-slate-900 mb-6 text-center">
            Sign in to your account
          </h2>

          {error && (
            <div className="mb-8 p-6 bg-coral-50 rounded-3xl shadow-clay-negative">
              <p className="text-coral-700 text-sm">{error}</p>
            </div>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-8">
            {/* Email Field */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-cool-700 mb-3">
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
                className="w-full px-6 py-4 rounded-3xl shadow-clay-inset focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all"
                placeholder="you@example.com" 
              />
              {errors.email && (
                <p className="mt-2 text-sm text-coral-600">{errors.email.message}</p>
              )}
            </div>

            {/* Password Field */}
            <div>
              <div className="flex items-center justify-between mb-3">
                <label htmlFor="password" className="block text-sm font-medium text-slate-cool-700">
                  Password
                </label>
                <Link 
                  to="/forgot-password"
                  className="text-sm text-primary-600 hover:text-primary-500"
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
                className="w-full px-6 py-4 rounded-3xl shadow-clay-inset focus:outline-none focus:ring-2 focus:ring-primary-500 transition-all"
                placeholder="••••••••"
              />
              {errors.password && (
                <p className="mt-2 text-sm text-coral-600">{errors.password.message}</p>
              )}
            </div>

            {/* Submit Button */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full bg-primary-600 text-white font-medium py-4 px-6 rounded-3xl hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed transition-all shadow-clay-positive active:scale-95 active:shadow-clay-pressed"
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

          <div className="mt-12 pt-8 border-t border-slate-cool-200">
            <p className="text-center text-slate-cool-600">
              Don't have an account?{' '}
              <Link
                to="/register"
                className="font-medium text-primary-600 hover:text-primary-500"
              >
                Sign up
              </Link>
            </p>
          </div>
        </div>

        {/* Security Notice */}
        <p className="mt-8 text-center text-sm text-slate-cool-500">
          Your data is secured with 256-bit SSL encryption and 15-minute token rotation.
        </p>
      </div>
    </div>
  );
};

export default Login;
