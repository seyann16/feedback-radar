import React from "react";
import { ArrowLeft, HelpCircle } from "lucide-react";
import { Link } from "react-router-dom";
import CSVUploadZone from "../components/CSVUploadZone";
import { useUIStore } from "../stores/useUIStore";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";

const Upload: React.FC = () => {
  const { addToast } = useUIStore();
  const { currentWorkspace } = useWorkspaceStore();

  const handleUploadSuccess = (jobId: string) => {
    addToast({
      type: 'success',
      title: 'Processing Started',
      message: `Job ${jobId} is processing your CSV`,
      duration: 7000,
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-900 pb-2 md:pb-0">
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
                Upload Feedback CSV
              </h1>
              <p className="text-slate-600 dark:text-slate-400">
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
              className="p-2 text-slate-600 dark:text-slate-400 hover:text-primary-600 dark:hover:text-primary-400"
              aria-label="Show help"
            >
              <HelpCircle className="h-6 w-6" />
            </button>
          </div>
        </div>

        {/* Main Content */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Upload Zone */}
          <div className="lg:col-span-2">
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 p-6">
              <h2 className="text-xl font-semibold text-slate-900 dark:text-white mb-4">
                Upload a CSV File
              </h2>
              <CSVUploadZone onUploadSuccess={handleUploadSuccess} />
            </div>
          </div>

          {/* Sidebar */}
          <div className="space-y-6">
            {/* AI Quota */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 p-6">
              <h3 className="font-semibold text-slate-900 dark:text-white mb-4">
                AI Processing Quota
              </h3>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm mb-1">
                     <span className="text-slate-600 dark:text-slate-400">
                        Daily Usage
                     </span>
                     <span className="font-medium text-slate-900 dark:text-white">
                        {currentWorkspace?.ai_calls_today} / 100
                     </span>
                  </div>
                  <div className="h-2 bg-slate-200 dark:bg-slate-700 rounded-full overflow-hidden">
                    <div className="h-full bg-primary-600 rounded-full" style={{ width: `${currentWorkspace?.ai_calls_today}%` }} />
                  </div>
                </div>
                <p className="text-sm text-slate-600 dark:text-slate-400">
                  Each row uses 1 AI call. Quota resets daily at midnight.
                </p>
              </div>
            </div>

            {/* CSV Template */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 p-6">
              <h3 className="font-semibold text-slate-900 dark:text-white mb-4">
                CSV Template
              </h3>
              <div className="space-y-3">
                <div className="text-sm">
                  <p className="text-slate-600 dark:text-slate-400 mb-2">
                    Download a template to ensure proper formating:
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
                    className="inline-flex items-center gap-2 text-primary-600 dark:text-primary-400 hover:text-primary-700 dark:hover:text-primary-300"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                    </svg>
                    Download Template
                  </a>
                </div>

                <div className="border border-slate-200 dark:border-slate-700 rounded-lg overflow-hidden">
                  <div className="bg-slate-50 dark:bg-slate-900/50 px-3 py-2 border-b border-slate-200 dark:border-slate-700">
                    <code className="text-xs text-slate-600 dark:text-slate-400">
                      feedback_template.csv
                    </code>
                  </div>
                  <div className="p-3 font-mono text-xs">
                    <div className="text-slate-900 dark:text-slate-300">
                      feedback_text,timestamp,source
                    </div>
                    <div className="text-slate-600 dark:text-slate-500 mt-1">
                      "Great product, love the new features!",2024-01-15,app_store
                    </div>
                    <div className="text-slate-600 dark:text-slate-500 mt-1">
                      "Having issues with login",2024-01-14,support_ticket
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Tips */}
            <div className="bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 p-6">
              <h3 className="font-semibold text-slate-900 dark:text-white mb-4">
                Upload Tips
              </h3>
              <ul className="space-y-3 text-sm text-slate-600 dark:text-slate-400">
                <li className="flex items-start gap-2">
                  <div className="h-2 w-2 mt-1.5 rounded-full bg-primary-600 shrink-0" />
                  <span>Include a header row with column names</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="h-2 w-2 mt-1.5 rounded-full bg-primary-600 shrink-0" />
                  <span>Use UTF-8 encoding for special characters</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="h-2 w-2 mt-1.5 rounded-full bg-primary-600 shrink-0" />
                  <span>Large files may take several minutes to process</span>
                </li>
                <li className="flex items-start gap-2">
                  <div className="h-2 w-2 mt-1.5 rounded-full bg-primary-600 shrink-0" />
                  <span>You'll receive email notification when processing completes</span>
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Recent Uploads */}
        <div className="mt-8 bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700 p-6">
          <h3 className="text-lg font-semibold text-slate-900 dark:text-white mb-4">
            Recent Uploads
          </h3>
          <div className="text-center py-8">
            <p className="text-slate-600 dark:text-slate-400">
              No recent uploads. Your upload history will appear here.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Upload;
