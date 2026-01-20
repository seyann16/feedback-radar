import React, { useMemo, useState, useEffect } from "react";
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
import { ThemeToggleCompact } from "../components/ThemeToggle";
import { useAuthStore } from "../stores/useAuthStore";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";
import axiosInstance from "../lib/axiosInstance";
import { downloadFile } from "../lib/download";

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
  const { currentWorkspace, fetchWorkspaces, updateWorkspace } = useWorkspaceStore();
  const [searchParams, setSearchParams] = useSearchParams();

  const workspaceSettings = useMemo(() => currentWorkspace?.settings ?? {}, [currentWorkspace]);

  const [notifications, setNotifications] = useState<boolean>(true);
  const [autoUpdates, setAutoUpdates] = useState<boolean>(true);
  const [profileName, setProfileName] = useState<string>(user?.name ?? "");
  const [profileEmail, setProfileEmail] = useState<string>(user?.email ?? "");
  const [currentPassword, setCurrentPassword] = useState<string>("");
  const [newPassword, setNewPassword] = useState<string>("");
  const [newPasswordConfirm, setNewPasswordConfirm] = useState<string>("");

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

  useEffect(() => {
    setNotifications(Boolean(workspaceSettings.notifications ?? true));
    setAutoUpdates(Boolean(workspaceSettings.auto_updates ?? true));
  }, [workspaceSettings]);

  useEffect(() => {
    setProfileName(user?.name ?? "");
    setProfileEmail(user?.email ?? "");
  }, [user]);

  const { data: billingInfo, isLoading: billingLoading, refetch: refetchBilling } = useQuery<BillingInfo>({
    queryKey: ['billing', currentWorkspace?.id],
    queryFn: async () => {
      if (!currentWorkspace) throw new Error('No workspace selected');
      const response = await axiosInstance.get(`/workspaces/${currentWorkspace.id}/billing`);
      return response.data;
    },
    enabled: !!currentWorkspace,
  });

  const checkoutMutation = useMutation({
    mutationFn: async (plan: 'pro' | 'demo') => {
      if (!currentWorkspace) throw new Error('No workspace selected');
      const response = await axiosInstance.post(`/workspaces/${currentWorkspace.id}/billing/checkout`, { plan });
      return response.data;
    },
    onSuccess: (data) => {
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

  const saveWorkspaceSettingsMutation = useMutation({
    mutationFn: async () => {
      if (!currentWorkspace) throw new Error("No workspace selected");
      const response = await axiosInstance.put(`/workspaces/${currentWorkspace.id}`, {
        settings: {
          notifications,
          auto_updates: autoUpdates,
        },
      });
      return response.data;
    },
    onSuccess: async () => {
      // Refresh workspace store so other pages see updated settings/quota
      await fetchWorkspaces();
      addToast({
        type: "success",
        title: "Settings saved",
        message: "Workspace preferences updated.",
        duration: 3000,
      });
    },
    onError: (error: any) => {
      addToast({
        type: "error",
        title: "Save failed",
        message: error.response?.data?.message || "Could not save workspace settings.",
        duration: 5000,
      });
    },
  });

  const updateProfileMutation = useMutation({
    mutationFn: async () => {
      const response = await axiosInstance.put("/user/profile", {
        name: profileName,
        email: profileEmail,
      });
      return response.data;
    },
    onSuccess: async () => {
      // Update auth store user via checkAuth flow
      await useAuthStore.getState().checkAuth();
      addToast({
        type: "success",
        title: "Profile updated",
        message: "Your name/email have been updated.",
        duration: 3000,
      });
    },
    onError: (error: any) => {
      addToast({
        type: "error",
        title: "Update failed",
        message: error.response?.data?.message || "Could not update profile.",
        duration: 5000,
      });
    },
  });

  const updatePasswordMutation = useMutation({
    mutationFn: async () => {
      const response = await axiosInstance.put("/user/password", {
        current_password: currentPassword,
        password: newPassword,
        password_confirmation: newPasswordConfirm,
      });
      return response.data;
    },
    onSuccess: () => {
      setCurrentPassword("");
      setNewPassword("");
      setNewPasswordConfirm("");
      addToast({
        type: "success",
        title: "Password updated",
        message: "Your password has been changed.",
        duration: 3000,
      });
    },
    onError: (error: any) => {
      addToast({
        type: "error",
        title: "Update failed",
        message: error.response?.data?.message || "Could not update password.",
        duration: 5000,
      });
    },
  });

  const handleSave = () => {
    saveWorkspaceSettingsMutation.mutate();
  };

  const handleExportData = () => {
    if (!currentWorkspace) return;
    downloadFile(
      `/workspaces/${currentWorkspace.id}/export/workspace.zip`,
      `workspace-export-${currentWorkspace.id}.zip`,
    )
      .then(() => {
        addToast({
          type: "success",
          title: "Export started",
          message: "Your workspace export download should begin shortly.",
          duration: 3000,
        });
      })
      .catch((err: any) => {
        addToast({
          type: "error",
          title: "Export failed",
          message: err.response?.data?.message || "Could not export workspace.",
          duration: 5000,
        });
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
    <div className="min-h-screen bg-bg-primary pb-20 md:pb-0">
      <div className="max-w-4xl mx-auto">
        {/* Header */}
        <div className="mb-6 md:mb-8">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-text-primary">
                Settings
              </h1>
              <p className="text-text-secondary mt-2">
                Manage your account preferences and workspace settings
              </p>
            </div>
            <SettingsIcon className="h-8 w-8 text-text-tertiary" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Main Settings */}
          <div className="lg:col-span-2 space-y-6">
            {/* Profile Section */}
            <div className="bg-surface border border-border rounded-lg p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-primary-light">
                  <User className="h-5 w-5 text-primary" />
                </div>
                <h2 className="text-xl font-semibold text-text-primary">
                  Profile Settings
                </h2>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-text-secondary mb-2">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={profileName}
                    onChange={(e) => setProfileName(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-text-secondary mb-2">
                    Email Address
                  </label>
                  <input
                    type="email"
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    className="w-full px-4 py-2 rounded-lg border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                  />
                </div>

                <div className="flex gap-3 pt-2">
                  <button
                    onClick={() => updateProfileMutation.mutate()}
                    disabled={updateProfileMutation.isPending}
                    className="px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {updateProfileMutation.isPending ? "Saving..." : "Save Profile"}
                  </button>
                </div>

                <div className="pt-4 border-t border-border">
                  <h3 className="font-medium text-text-primary mb-3">Change Password</h3>
                  <div className="space-y-3">
                    <input
                      type="password"
                      placeholder="Current password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full px-4 py-2 rounded-lg border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                    />
                    <input
                      type="password"
                      placeholder="New password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-4 py-2 rounded-lg border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                    />
                    <input
                      type="password"
                      placeholder="Confirm new password"
                      value={newPasswordConfirm}
                      onChange={(e) => setNewPasswordConfirm(e.target.value)}
                      className="w-full px-4 py-2 rounded-lg border border-border bg-surface text-text-primary focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                    />
                    <button
                      onClick={() => updatePasswordMutation.mutate()}
                      disabled={updatePasswordMutation.isPending}
                      className="px-4 py-2 border border-border text-text-primary rounded-lg hover:bg-bg-secondary transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {updatePasswordMutation.isPending ? "Updating..." : "Update Password"}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Billing & Subscription Section */}
            <div className="bg-surface border border-border rounded-lg p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-success-light">
                  <CreditCard className="h-5 w-5 text-success" />
                </div>
                <h2 className="text-xl font-semibold text-text-primary">
                  Billing & Subscription
                </h2>
              </div>

              {billingLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Loader2 className="h-6 w-6 animate-spin text-primary" />
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Current Plan */}
                  <div>
                    <h3 className="text-sm font-medium text-text-secondary mb-2">
                      Current Plan
                    </h3>
                    <div className="flex items-center justify-between p-4 bg-bg-secondary rounded-lg">
                      <div>
                        <p className="font-semibold text-text-primary">
                          {quotaSummary?.plan_name || 'Free'}
                        </p>
                        {subscription?.has_subscription && (
                          <p className="text-sm text-text-secondary">
                            {subscription.status === 'active' ? 'Active' : subscription.status}
                            {subscription.ends_at && ` • Renews ${new Date(subscription.ends_at).toLocaleDateString()}`}
                          </p>
                        )}
                      </div>
                      {subscription?.has_subscription && subscription.status === 'active' && (
                        <button
                          onClick={handleCancelSubscription}
                          disabled={cancelSubscriptionMutation.isPending}
                          className="px-4 py-2 text-sm text-error hover:bg-error-light rounded-lg transition-colors"
                        >
                          {cancelSubscriptionMutation.isPending ? 'Cancelling...' : 'Cancel Subscription'}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Quota Usage */}
                  {quotaSummary && (
                    <div>
                      <h3 className="text-sm font-medium text-text-secondary mb-2">
                        Usage This Month
                      </h3>
                      <div className="space-y-3">
                        <div>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-text-secondary">AI Calls</span>
                            <span className="font-medium text-text-primary">
                              {quotaSummary.monthly.used} / {quotaSummary.monthly.limit}
                            </span>
                          </div>
                          <div className="h-2 bg-bg-secondary rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full transition-all"
                              style={{ width: `${quotaSummary.monthly.percentage}%` }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="flex justify-between text-sm mb-1">
                            <span className="text-text-secondary">Daily Calls</span>
                            <span className="font-medium text-text-primary">
                              {quotaSummary.daily.used} / {quotaSummary.daily.limit}
                            </span>
                          </div>
                          <div className="h-2 bg-bg-secondary rounded-full overflow-hidden">
                            <div
                              className="h-full bg-primary rounded-full transition-all"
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
                      <h3 className="text-sm font-medium text-text-secondary mb-3">
                        Upgrade Plan
                      </h3>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {Object.entries(billingInfo.available_plans).map(([planKey, plan]) => {
                          if (plan.is_current) return null;
                          if (planKey === 'free') return null;

                          return (
                            <div
                              key={planKey}
                              className="p-4 border border-border rounded-lg hover:border-primary transition-colors"
                            >
                              <h4 className="font-semibold text-text-primary mb-1">
                                {plan.name}
                              </h4>
                              <p className="text-sm text-text-secondary mb-3">
                                {plan.description}
                              </p>
                              <button
                                onClick={() => handleUpgrade(planKey as 'pro' | 'demo')}
                                disabled={checkoutMutation.isPending}
                                className="w-full px-4 py-2 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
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
            <div className="bg-surface border border-border rounded-lg p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-primary-light">
                  <Bell className="h-5 w-5 text-primary" />
                </div>
                <h2 className="text-xl font-semibold text-text-primary">
                  Preferences
                </h2>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-text-primary">
                      Notifications
                    </h3>
                    <p className="text-sm text-text-secondary">
                      Receive email notifications for updates
                    </p>
                  </div>
                  <button
                    onClick={() => setNotifications(!notifications)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      notifications
                        ? "bg-primary"
                        : "bg-bg-secondary"
                    }`}
                    role="switch"
                    aria-checked={notifications}
                  >
                    <span className="sr-only">Toggle notifications</span>
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform ${
                        notifications ? "translate-x-2" : "translate-x-[-10px]"
                      }`}
                    ></span>
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-text-primary">
                      Auto Updates
                    </h3>
                    <p className="text-sm text-text-secondary">
                      Automatically update the app
                    </p>
                  </div>
                  <button
                    onClick={() => setAutoUpdates(!autoUpdates)}
                    className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
                      autoUpdates
                        ? "bg-primary"
                        : "bg-bg-secondary"
                    }`}
                    role="switch"
                    aria-checked={autoUpdates}
                  >
                    <span className="sr-only">Toggle auto updates</span>
                    <span
                      className={`inline-block h-4 w-4 transform rounded-full bg-surface transition-transform bg-white ${
                        autoUpdates ? "translate-x-2" : "translate-x-[-10px]"
                      }`}
                    />
                  </button>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-text-primary">
                      Dark Mode
                    </h3>
                    <p className="text-sm text-text-secondary">
                      {darkMode ? "Currently dark" : "Currently light"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <ThemeToggleCompact />
                  </div>
                </div>
              </div>
            </div>

            {/* Danger Zone */}
            <div className="bg-surface border border-error-light rounded-lg p-6">
              <div className="flex items-center gap-3 mb-6">
                <div className="p-2 rounded-lg bg-error-light">
                  <Shield className="h-5 w-5 text-error" />
                </div>
                <h2 className="text-xl font-semibold text-text-primary">
                  Data Management
                </h2>
              </div>

              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-medium text-text-primary">
                      Export Data
                    </h3>
                    <p className="text-sm text-text-secondary">
                      Download all your data as CSV
                    </p>
                  </div>
                  <button
                    onClick={handleExportData}
                    className="px-4 py-2 border border-border text-text-primary rounded-lg hover:bg-bg-secondary transition-colors flex items-center gap-2"
                  >
                    <Download className="h-4 w-4" />
                    Export
                  </button>
                </div>

                <div className="pt-4 border-t border-border">
                  <div className="flex items-center justify-between">
                    <div>
                      <h3 className="font-medium text-error">
                        Delete Account
                      </h3>
                      <p className="text-sm text-text-secondary">
                        Permanently delete your account and all data
                      </p>
                    </div>
                    <button
                      onClick={handleDeleteAccount}
                      className="px-4 py-2 bg-error text-white rounded-lg hover:bg-error-dark transition-colors"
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
            <div className="bg-surface border border-border rounded-lg p-6">
              <h3 className="font-semibold text-text-primary mb-4">
                Account Summary
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-text-secondary">
                    Plan
                  </span>
                  <span className="font-medium text-text-primary">
                    {quotaSummary?.plan_name || 'Free'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-text-secondary">
                    Workspaces
                  </span>
                  <span className="font-medium text-text-primary">
                    1
                  </span>
                </div>
                {quotaSummary && (
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-text-secondary">
                      AI Calls Today
                    </span>
                    <span className="font-medium text-text-primary">
                      {quotaSummary.daily.used} / {quotaSummary.daily.limit}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between">
                  <span className="text-sm text-text-secondary">
                    Member Since
                  </span>
                  <span className="font-medium text-text-primary">
                    {new Date().toLocaleDateString()}
                  </span>
                </div>
              </div>
            </div>

            {/* App Info */}
            <div className="bg-surface border border-border rounded-lg p-6">
              <h3 className="font-semibold text-text-primary mb-4">
                About Feedback Radar
              </h3>
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-sm text-text-secondary">
                    Version
                  </span>
                  <span className="font-medium text-text-primary">
                    1.0.0
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-text-secondary">
                    Last Updated
                  </span>
                  <span className="font-medium text-text-primary">
                    Today
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-sm text-text-secondary">
                    Language
                  </span>
                  <div className="flex items-center gap-2">
                    <Globe className="h-4 w-4 text-text-tertiary" />
                    <span className="font-medium text-text-primary">
                      English
                    </span>
                  </div>
                </div>
              </div>

              <button
                onClick={handleSave}
                disabled={saveWorkspaceSettingsMutation.isPending}
                className="w-full mt-6 px-4 py-3 bg-primary text-white rounded-lg hover:bg-primary-hover transition-colors"
              >
                {saveWorkspaceSettingsMutation.isPending ? "Saving..." : "Save Changes"}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Settings;
