import React, { useState, useEffect } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery, useMutation } from "@tanstack/react-query";
import {
  ArrowLeft,
  Settings as SettingsIcon,
  User,
  Bell,
  Shield,
  CreditCard,
  Globe,
  Download,
  Moon,
  Sun,
  Check,
  X,
  Loader2,
} from "lucide-react";
import { useUIStore } from "../stores/useUIStore";
import ThemeToggle from "../components/ThemeToggle";
import { useAuthStore } from "../stores/useAuthStore";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";
import axiosInstance from "../lib/axiosInstance";

interface BillingInfo {
  current_plan: string;
  quota_summary: {
    plan_name: string;
    plan_type: string;
    monthly: {
      used: number;
      limit: number;
      remaining: number;
      percentage: number;
    };
    daily: {
      used: number;
      limit: number;
      remaining: number;
      percentage: number;
    };
  };
  available_plans: Record<string, {
    name: string;
    description: string;
    limits: Record<string, any>;
    features: Record<string, boolean>;
    is_current: boolean;
    paddle_plan_id?: string;
  }>;
  subscription?: {
    status: string | null;
    ends_at: string | null;
    on_trial: boolean;
    has_subscription: boolean;
  };
}

const Settings: React.FC = () => {
  const { darkMode, addToast } = useUIStore();
  const { user } = useAuthStore();
  const { currentWorkspace } = useWorkspaceStore();
  const [notifications, setNotifications] = useState(true);
  const [autoUpdates, setAutoUpdates] = useState(true);
  const [searchParams, setSearchParams] = useSearchParams();

  // Check for checkout success
  useEffect(() => {
    if (searchParams.get('checkout') === 'success') {
      addToast({
        type: "success",
        title: "Checkout successful",
        message: "Your subscription is being processed. You'll receive an email confirmation shortly.",
        duration: 5000,
      });
      setSearchParams({});
    }
  }, [searchParams, addToast, setSearchParams]);

  // Fetch billing information
  const { data: billingInfo, isLoading: billingLoading, refetch: refetchBilling } = useQuery<BillingInfo>({
    queryKey: ['billing', currentWorkspace?.id],
    queryFn: async () => {
      if (!currentWorkspace) throw new Error('No workspace selected');
      const response = await axiosInstance.get(`/workspaces/${currentWorkspace.id}/billing`);
      return response.data;
    },
    enabled: !!currentWorkspace,
  });

  // Checkout mutation
  const checkoutMutation = useMutation({
    mutationFn: async (plan: 'pro' | 'demo') => {
      if (!currentWorkspace) throw new Error('No workspace selected');
      const response = await axiosInstance.post(`/workspaces/${currentWorkspace.id}/billing/checkout`, { plan });
      return response.data;
    },
    onSuccess: (data) => {
      // Redirect to Paddle checkout
      if (data.checkout_url) {
        window.location.href = data.checkout_url;
      }
    },
    onError: (error: any) => {
      addToast({
        type: "error",
        title: "Checkout failed",
        message: error.response?.data?.message || "Failed to initiate checkout. Please try again.",
        duration: 5000,
      });
    },
  });

  // Cancel subscription mutation
  const cancelSubscriptionMutation = useMutation({
    mutationFn: async () => {
      if (!currentWorkspace) throw new Error('No workspace selected');
      const response = await axiosInstance.post(`/workspaces/${currentWorkspace.id}/billing/cancel`);
      return response.data;
    },
    onSuccess: () => {
      addToast({
        type: "success",
        title: "Subscription cancelled",
        message: "Your subscription has been cancelled. You'll retain access until the end of your billing period.",
        duration: 5000,
      });
      refetchBilling();
    },
    onError: (error: any) => {
      addToast({
        type: "error",
        title: "Cancellation failed",
        message: error.response?.data?.message || "Failed to cancel subscription. Please contact support.",
        duration: 5000,
      });
    },
  });

  const handleUpgrade = (plan: 'pro' | 'demo') => {
    checkoutMutation.mutate(plan);
  };

  const handleCancelSubscription = () => {
    if (window.confirm('Are you sure you want to cancel your subscription? You will retain access until the end of your billing period.')) {
      cancelSubscriptionMutation.mutate();
    }
  };

  const handleSave = () => {
    addToast({
      type: "success",
      title: "Settings saved",
      message: "Your preferences have been updated",
      duration: 3000,
    });
  };

  const handleExportData = () => {
    addToast({
      type: "info",
      title: "Export data",
      message: "Data export feature coming soon",
      duration: 3000,
    });
  };

  const handleDeleteAccount = () => {
    addToast({
      type: "warning",
      title: "Account deletion",
      message: "This feature is not yet available",
      duration: 5000,
    });
  };

  const currentPlan = billingInfo?.current_plan || 'free';
  const quotaSummary = billingInfo?.quota_summary;
  const subscription = billingInfo?.subscription;

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 pb-20 md:pb-0">
      <div className="max-w-4xl mx-auto p-4 md:p-8">
        {/* Header */}
        <div className="mb-8">
          <Link
            to="/dashboard"
            className="inline-flex items-center gap-2 text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white mb-4"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Dashboard
          </Link>
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-3xl font-bold text-slate-900 dark:text-white">
                Settings
              </h1>
              <p className="text-slate-600 dark:text-slate-400 mt-2">
                Manage your account preferences and workspace settings
              </p>
            </div>
            <SettingsIcon className="h-8 w-8 text-slate-400" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Settings */}
          <div className="lg:col-span-2 space-y-6">
            {/* Profile Section */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-primary-100 dark:bg-primary-900/30">
                  <User className="h-5 w-5 text-primary-600 dark:text-primary-400" />
                </div>
                <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                  Profile Settings
                </h2>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Display Name
                  </label>
                  <input
                    type="text"
                    defaultValue={user?.name}
                    className="w-full px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                    Email Address
                  </label>
                  <input
                    type="email"
                    defaultValue={user?.email}
                    className="w-full px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  />
                </div>
              </div>
            </div>

            {/* Billing & Subscription Section */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                  <CreditCard className="h-5 w-5 text-green-600 dark:text-green-400" />
                </div>
                <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                  Billing & Subscription
                </h2>
              </div>

              {billingLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-primary-600" />
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Current Plan */}
                  <div>
                    <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                      Current Plan
                    </h3>
                    <div className="flex items-center justify-between p-4 bg-slate-50 dark:bg-slate-900 rounded-lg">
                      <div>
                        <p className="font-semibold text-slate-900 dark:text-white">
                          {quotaSummary?.plan_name || 'Free'}
                        </p>
                        {subscription?.has_subscription && (
                          <p className="text-sm text-slate-600 dark:text-slate-400">
                            {subscription.status === 'active' ? 'Active' : subscription.status}
                            {subscription.ends_at && ` • Renews ${new Date(subscription.ends_at).toLocaleDateString()}`}
                          </p>
                        )}
                      </div>
                      {subscription?.has_subscription && subscription.status === 'active' && (
                        <button
                          onClick={handleCancelSubscription}
                          disabled={cancelSubscriptionMutation.isPending}
                          className="px-4 py-2 text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                        >
                          {cancelSubscriptionMutation.isPending ? 'Cancelling...' : 'Cancel Subscription'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quota Usage */}
                  {quotaSummary && (
                    <div>
                      <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-2">
                        Usage This Month
                      </h3>
                      <div className="space-y-3">
                        <div>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-slate-600 dark:text-slate-400">AI Calls</span>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {quotaSummary.monthly.used} / {quotaSummary.monthly.limit}
                            </span>
                          </div>
                          <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary-600 rounded-full transition-all"
                              style={{ width: `${quotaSummary.monthly.percentage}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-slate-600 dark:text-slate-400">Daily Calls</span>
                            <span className="font-medium text-slate-900 dark:text-white">
                              {quotaSummary.daily.used} / {quotaSummary.daily.limit}
                            </span>
                          </div>
                          <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                            <div
                              className="h-full bg-blue-600 rounded-full transition-all"
                              style={{ width: `${quotaSummary.daily.percentage}%` }}
                            />
                          </div>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Available Plans */}
                  {billingInfo && Object.keys(billingInfo.available_plans).length > 0 && (
                    <div>
                      <h3 className="text-sm font-medium text-slate-700 dark:text-slate-300 mb-3">
                        Upgrade Plan
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {Object.entries(billingInfo.available_plans).map(([planKey, plan]) => {
                          if (plan.is_current) return null;
                          if (planKey === 'free') return null;

                          return (
                            <div
                              key={planKey}
                              className="p-4 border border-slate-200 dark:border-slate-700 rounded-lg hover:border-primary-500 transition-colors"
                            >
                              <h4 className="font-semibold text-slate-900 dark:text-white mb-1">
                                {plan.name}
                              </h4>
                              <p className="text-sm text-slate-600 dark:text-slate-400 mb-3">
                                {plan.description}
                              </p>
                              <button
                                onClick={() => handleUpgrade(planKey as 'pro' | 'demo')}
                                disabled={checkoutMutation.isPending}
                                className="w-full px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                              >
                                {checkoutMutation.isPending ? (
                                  <>
                                    <Loader2 className="h-4 w-4 animate-spin" />
                                    Processing...
                                  </>
                                ) : (
                                  <>
                                    <CreditCard className="h-4 w-4" />
                                    Upgrade to {plan.name}
                                  </>
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Preferences Section */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                  <Bell className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                </div>
                <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                  Preferences
                </h2>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-slate-900 dark:text-white">
                      Notifications
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Receive email notifications for updates
                    </p>
                  </div>
                  <button
                    onClick={() => setNotifications(!notifications)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      notifications
                        ? "bg-primary-600"
                        : "bg-slate-300 dark:bg-slate-700"
                    }`}
                    role="switch"
                    aria-checked={notifications}
                  >
                    <span className="sr-only">Toggle notifications</span>
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        notifications ? "translate-x-6" : "translate-x-1"
                      }`}
                    ></span>
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-slate-900 dark:text-white">
                      Auto Updates
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Automatically update the app
                    </p>
                  </div>
                  <button
                    onClick={() => setAutoUpdates(!autoUpdates)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      autoUpdates
                        ? "bg-primary-600"
                        : "bg-slate-300 dark:bg-slate-700"
                    }`}
                    role="switch"
                    aria-checked={autoUpdates}
                  >
                    <span className="sr-only">Toggle auto updates</span>
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${
                        autoUpdates ? "translate-x-6" : "translate-x-1"
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-slate-900 dark:text-white">
                      Dark Mode
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      {darkMode ? "Currently dark" : "Currently light"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {darkMode ? (
                      <Moon className="h-5 w-5 text-slate-400" />
                    ) : (
                      <Sun className="h-5 w-5 text-yellow-500" />
                    )}
                    <ThemeToggle />
                  </div>
                </div>
              </div>
            </div>

            {/* Danger Zone */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-red-200 dark:border-red-800 p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-red-100 dark:bg-red-900/30">
                    <Shield className="h-5 w-5 text-red-600 dark:text-red-400" />
                  </div>
                  <h2 className="text-xl font-semibold text-slate-900 dark:text-white">
                    Data Management
                  </h2>
                </div>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-slate-900 dark:text-white">
                      Export Data
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-400">
                      Download all your data as CSV
                    </p>
                  </div>
                  <button
                    onClick={handleExportData}
                    className="px-4 py-2 border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors flex items-center gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Export
                  </button>
                </div>

                <div className="pt-4 border-t border-slate-200 dark:border-slate-700">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-red-700 dark:text-red-400">
                        Delete Account
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-400">
                        Permanently delete your account and all data
                      </p>
                    </div>
                    <button
                      onClick={handleDeleteAccount}
                      className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* Account Summary */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h3 className="font-semibold text-slate-900 dark:text-white mb-4">
                Account Summary
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    Plan
                  </span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {quotaSummary?.plan_name || 'Free'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    Workspaces
                  </span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    1
                  </span>
                </div>
                {quotaSummary && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-slate-600 dark:text-slate-400">
                      AI Calls Today
                    </span>
                    <span className="font-medium text-slate-900 dark:text-white">
                      {quotaSummary.daily.used} / {quotaSummary.daily.limit}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    Member Since
                  </span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    {new Date().toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>

            {/* App Info */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-sm border border-slate-200 dark:border-slate-700 p-6">
              <h3 className="font-semibold text-slate-900 dark:text-white mb-4">
                About Feedback Radar
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    Version
                  </span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    1.0.0
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    Last Updated
                  </span>
                  <span className="font-medium text-slate-900 dark:text-white">
                    Today
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-slate-600 dark:text-slate-400">
                    Language
                  </span>
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-slate-400" />
                    <span className="font-medium text-slate-900 dark:text-white">
                      English
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={handleSave}
                className="w-full mt-6 px-4 py-3 bg-primary-600 text-white rounded-lg hover:bg-primary-700 transition-colors"
              >
                Save Changes
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
