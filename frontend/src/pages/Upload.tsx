import React, { useMemo } from "react";
import { HelpCircle, FileText, CheckCircle, AlertCircle, Loader2 } from "lucide-react";
import CSVUploadZone from "../components/CSVUploadZone";
import { useUIStore } from "../stores/useUIStore";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";
import { useQuery } from "@tanstack/react-query";
import axiosInstance from "../lib/axiosInstance";

type UploadStatus = "pending" | "processing" | "completed" | "failed";

interface RecentUpload {
  id: number;
  original_name: string;
  status: UploadStatus;
  processed_rows: number;
  total_rows: number;
  failed_rows: number;
  created_at: string | null;
  updated_at: string | null;
  metadata?: Record<string, any>;
}

interface RecentUploadsResponse {
  workspace_id: number;
  uploads: RecentUpload[];
}

const Upload: React.FC = () => {
  const { addToast } = useUIStore();
  const { currentWorkspace, fetchWorkspaces } = useWorkspaceStore();

  const handleUploadSuccess = (uploadId: string | number) => {
    // The CSVUploadZone component now handles all notifications via status polling
    // This callback is kept for backwards compatibility
    // Refresh workspace quota display after upload
    fetchWorkspaces().catch(() => {
      // non-blocking
    });
  };

  const {
    data: recentUploadsData,
    isLoading: isRecentUploadsLoading,
    error: recentUploadsError,
  } = useQuery<RecentUploadsResponse>({
    queryKey: ["recent-uploads", currentWorkspace?.id],
    queryFn: async () => {
      if (!currentWorkspace) throw new Error("No workspace selected");
      const { data } = await axiosInstance.get(
        `/workspaces/${currentWorkspace.id}/recent-uploads`,
        { params: { limit: 10 } },
      );
      return data;
    },
    enabled: !!currentWorkspace?.id,
    refetchInterval: (query) => {
      const uploads = (query.state.data as RecentUploadsResponse | undefined)?.uploads ?? [];
      const hasProcessing = uploads.some((u) => u.status === "processing" || u.status === "pending");
      return hasProcessing ? 3000 : false;
    },
    refetchIntervalInBackground: true,
  });

  const uploads = recentUploadsData?.uploads ?? [];
  const hasUploads = uploads.length > 0;

  const statusBadge = (status: UploadStatus) => {
    switch (status) {
      case "completed":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-success-light text-success border border-success/20">
            <CheckCircle className="h-3.5 w-3.5" />
            Completed
          </span>
        );
      case "failed":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-error-light text-error border border-error/20">
            <AlertCircle className="h-3.5 w-3.5" />
            Failed
          </span>
        );
      case "processing":
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-primary-light text-primary border border-primary/20">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Processing
          </span>
        );
      case "pending":
      default:
        return (
          <span className="inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs bg-bg-secondary text-text-secondary border border-border">
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            Pending
          </span>
        );
    }
  };

  return (
    <div className="min-h-screen bg-bg-primary pb-2 md:pb-0">
      <div className="max-w-8xl mx-auto p-1">
        {/* Header */}
        <div className="mb-6 md:mb-8">
          <div className="flex items-start justify-between">
            <div>
              <h1 className="text-2xl md:text-3xl font-bold text-text-primary">
                Upload Feedback CSV
              </h1>
              <p className="text-text-secondary mt-1">
                Upload a CSV file to analyze feedback with AI
              </p>
            </div>

            <button
              onClick={() => addToast({
                type: 'info',
                title: 'CSV Format Help',
                message: 'Your CSV should have columns like: feedback_text, source, timestamp',
                duration: 5000,
              })}
              className="p-2 text-text-secondary hover:text-primary transition-colors"
              aria-label="Show help"
            >
              <HelpCircle className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Upload Zone */}
          <div className="lg:col-span-2">
            <div className="bg-surface border border-border rounded-lg p-6">
              <h2 className="text-xl font-semibold text-text-primary mb-4">
                Upload a CSV File
              </h2>
              <CSVUploadZone onUploadSuccess={handleUploadSuccess} />
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* AI Quota */}
            <div className="bg-surface border border-border rounded-lg p-6">
              <h3 className="font-semibold text-text-primary mb-4">
                AI Processing Quota
              </h3>
              <div className="space-y-4">
                {currentWorkspace?.quota_summary ? (
                  <>
                    {/* Daily Quota */}
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-text-secondary">
                          Daily Usage
                        </span>
                        <span className="font-medium text-text-primary">
                          {currentWorkspace.quota_summary.daily.used} / {currentWorkspace.quota_summary.daily.limit}
                        </span>
                      </div>
                      <div className="h-2 bg-bg-secondary rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all"
                          style={{
                            width: `${Math.min(currentWorkspace.quota_summary.daily.percentage, 100)}%`,
                          }}
                        />
                      </div>
                      <div className="text-xs text-text-tertiary mt-1">
                        {currentWorkspace.quota_summary.daily.remaining} remaining today
                      </div>
                    </div>
                    
                    {/* Monthly Quota */}
                    <div>
                      <div className="flex justify-between text-sm mb-1">
                        <span className="text-text-secondary">
                          Monthly Usage
                        </span>
                        <span className="font-medium text-text-primary">
                          {currentWorkspace.quota_summary.monthly.used} / {currentWorkspace.quota_summary.monthly.limit}
                        </span>
                      </div>
                      <div className="h-2 bg-bg-secondary rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all"
                          style={{
                            width: `${Math.min(currentWorkspace.quota_summary.monthly.percentage, 100)}%`,
                          }}
                        />
                      </div>
                      <div className="text-xs text-text-tertiary mt-1">
                        {currentWorkspace.quota_summary.monthly.remaining} remaining this month
                      </div>
                    </div>
                  </>
                ) : (
                  <div>
                    <div className="flex justify-between text-sm mb-1">
                      <span className="text-text-secondary">
                        Daily Usage
                      </span>
                      <span className="font-medium text-text-primary">
                        {currentWorkspace?.ai_calls_today || 0} / {currentWorkspace?.daily_limit ?? '—'}
                      </span>
                    </div>
                    <div className="h-2 bg-bg-secondary rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all"
                        style={{
                          width: `${Math.min(
                            currentWorkspace?.daily_limit 
                              ? ((currentWorkspace.ai_calls_today || 0) / currentWorkspace.daily_limit) * 100
                              : 0,
                            100,
                          )}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
                <p className="text-sm text-text-secondary">
                  Each row uses 1 AI call. Quota resets daily at midnight.
                </p>
                {currentWorkspace?.quota_summary && (
                  <p className="text-xs text-text-tertiary">
                    Plan: {currentWorkspace.quota_summary.plan_name}
                  </p>
                )}
              </div>
            </div>

            {/* CSV Template */}
            <div className="bg-surface border border-border rounded-lg p-6">
              <h3 className="font-semibold text-text-primary mb-4">
                CSV Template
              </h3>
              <div className="space-y-3">
                <div className="text-sm">
                  <p className="text-text-secondary mb-2">
                    Download a template to ensure proper formatting:
                  </p>
                  <a 
                    href="#" 
                    onClick={(e) => {
                      e.preventDefault();
                      addToast({
                        type: 'info',
                        title: 'Template Download',
                        message: 'Template CSV will be implemented in production',
                        duration: 3000,
                      });
                    }}  
                    className="inline-flex items-center gap-2 text-primary hover:text-primary-hover transition-colors"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Download Template
                  </a>
                </div>

                <div className="border border-border rounded-lg overflow-hidden">
                  <div className="bg-bg-secondary px-3 py-2 border-b border-border">
                    <code className="text-xs text-text-secondary">
                      feedback_template.csv
                    </code>
                  </div>
                  <div className="p-3 font-mono text-xs">
                    <div className="text-text-primary">
                      feedback_text,timestamp,source
                    </div>
                    <div className="text-text-secondary mt-1">
                      "Great product, love the new features!",2024-01-15,app_store
                    </div>
                    <div className="text-text-secondary mt-1">
                      "Having issues with login",2024-01-14,support_ticket
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tips */}
            <div className="bg-surface border border-border rounded-lg p-6">
              <h3 className="font-semibold text-text-primary mb-4">
                Upload Tips
              </h3>
              <ul className="space-y-3 text-sm text-text-secondary">
                <li className="flex items-start gap-2">
                  <div className="h-2 w-2 mt-1.5 rounded-full bg-primary shrink-0" />
                  <span>Include a header row with column names</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="h-2 w-2 mt-1.5 rounded-full bg-primary shrink-0" />
                  <span>Use UTF-8 encoding for special characters</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="h-2 w-2 mt-1.5 rounded-full bg-primary shrink-0" />
                  <span>Large files may take several minutes to process</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="h-2 w-2 mt-1.5 rounded-full bg-primary shrink-0" />
                  <span>You'll receive email notification when processing completes</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Recent Uploads */}
        <div className="mt-8 bg-surface border border-border rounded-lg p-6">
          <h3 className="text-lg font-semibold text-text-primary mb-4">
            Recent Uploads
          </h3>
          {isRecentUploadsLoading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 className="h-6 w-6 animate-spin text-primary" />
            </div>
          ) : recentUploadsError ? (
            <div className="py-6 text-sm text-error">
              Failed to load uploads.
            </div>
          ) : !hasUploads ? (
            <div className="text-center py-8">
              <p className="text-text-secondary">
                No recent uploads yet. Upload a CSV to get started.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {uploads.map((u) => {
                const total = u.total_rows || 0;
                const processed = u.processed_rows || 0;
                const progress = total > 0 ? Math.min(100, Math.round((processed / total) * 100)) : 0;
                const stage = u.metadata?.stage as string | undefined;

                return (
                  <div
                    key={u.id}
                    className="p-4 border border-border rounded-lg bg-bg-secondary/40"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <FileText className="h-4 w-4 text-text-tertiary shrink-0" />
                          <p className="font-medium text-text-primary truncate">
                            {u.original_name}
                          </p>
                        </div>
                        <p className="text-xs text-text-tertiary mt-1">
                          {u.created_at ? new Date(u.created_at).toLocaleString() : "—"}
                          {stage ? ` • ${stage}` : ""}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {statusBadge(u.status)}
                      </div>
                    </div>

                    <div className="mt-3">
                      <div className="flex items-center justify-between text-xs text-text-secondary mb-2">
                        <span>
                          {processed}/{total || "—"} processed
                          {u.failed_rows > 0 ? ` • ${u.failed_rows} failed` : ""}
                        </span>
                        <span>{total > 0 ? `${progress}%` : ""}</span>
                      </div>
                      <div className="h-2 bg-bg-primary rounded-full overflow-hidden">
                        <div
                          className="h-full bg-primary rounded-full transition-all"
                          style={{ width: `${progress}%` }}
                        />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export default Upload;
