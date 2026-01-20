import React, { useCallback, useState, useEffect } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, FileText, X, Check, AlertCircle } from "lucide-react";
import Papa from "papaparse";
import { useQueryClient } from "@tanstack/react-query";
import { useUIStore } from "../stores/useUIStore";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";
import axiosInstance from "../lib/axiosInstance";
import { useCsvUploadStatus } from "../hooks/useCsvUploadStatus";
import { validateCsvFile } from "../lib/validation";

interface CSVPreview {
  headers: string[];
  rows: string[];
  fileName: string;
  fileSize: number;
  rowCount: number;
}

interface CSVUploadZoneProps {
  onUploadSuccess?: (jobId: string) => void;
  compact?: boolean;
}

const CSVUploadZone: React.FC<CSVUploadZoneProps> = ({
  onUploadSuccess,
  compact = false,
}) => {
  const [isDragging, setIsDragging] = useState(false);
  // isUploading = the HTTP upload request in-flight
  const [isUploading, setIsUploading] = useState(false);
  // isProcessing = backend job is running; drives polling + UI state
  const [isProcessing, setIsProcessing] = useState(false);
  const [preview, setPreview] = useState<CSVPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [csvUploadId, setCsvUploadId] = useState<number | null>(null);
  const [lastNotifiedStage, setLastNotifiedStage] = useState<string | null>(null);

  const { addToast } = useUIStore();
  const { currentWorkspace, fetchWorkspaces } = useWorkspaceStore();
  const queryClient = useQueryClient();

  // Poll for upload status when csvUploadId is set
  const { status: uploadStatus } = useCsvUploadStatus({
    csvUploadId,
    enabled: !!csvUploadId && isProcessing,
    pollInterval: 2000,
    onStatusChange: (status) => {
      // Handle status change notifications
      const stage = status.stage;
      
      // Only notify if stage changed
      if (stage !== lastNotifiedStage) {
        setLastNotifiedStage(stage);
        
        switch (stage) {
          case 'parsing':
            addToast({
              type: "info",
              title: "Parsing CSV",
              message: `Reading ${status.total_rows} rows from your CSV file...`,
              duration: 3000,
            });
            break;
          case 'parsing_complete':
            addToast({
              type: "success",
              title: "CSV Parsed",
              message: `Successfully parsed ${status.total_rows} rows. Starting sentiment analysis...`,
              duration: 4000,
            });
            break;
          case 'analyzing_sentiment':
            addToast({
              type: "info",
              title: "Analyzing Sentiment",
              message: `Processing ${status.processed_rows}/${status.total_rows} feedback items...`,
              duration: 3000,
            });
            break;
          case 'extracting_themes':
            addToast({
              type: "info",
              title: "Extracting Themes",
              message: "Identifying common themes and patterns in your feedback...",
              duration: 4000,
            });
            break;
          case 'completed':
            // Invalidate all dashboard queries to refresh data automatically
            queryClient.invalidateQueries({ queryKey: ["dashboard-summary"] });
            queryClient.invalidateQueries({ queryKey: ["dashboard-themes"] });
            queryClient.invalidateQueries({ queryKey: ["sentiment-trend"] });
            // Refresh feedback list pages too (no manual refresh)
            queryClient.invalidateQueries({ queryKey: ["feedback"] });
            
            addToast({
              type: "success",
              title: "Processing Complete!",
              message: `Successfully processed ${status.processed_rows} feedback items. Dashboard data has been refreshed automatically. ${status.failed_rows > 0 ? `${status.failed_rows} items failed.` : ''}`,
              duration: 6000,
            });
            setIsProcessing(false);
            setCsvUploadId(null);
            setLastNotifiedStage(null);
            fetchWorkspaces().catch(() => {
              // non-blocking
            });
            break;
          case 'failed':
            addToast({
              type: "error",
              title: "Processing Failed",
              message: status.metadata?.error || "An error occurred while processing your CSV file.",
              duration: 7000,
            });
            setIsProcessing(false);
            setCsvUploadId(null);
            setLastNotifiedStage(null);
            break;
        }
      }

      // Show progress updates for processing stages (only at major milestones)
      if (status.status === 'processing' && status.total_rows > 0 && status.stage === 'analyzing_sentiment') {
        const progress = Math.floor(status.progress);
        // Notify at 25%, 50%, 75% milestones (only once per milestone)
        const milestones = [25, 50, 75];
        const currentMilestone = milestones.find(m => progress >= m && (progress - status.progress) < 1);
        
        if (currentMilestone && lastNotifiedStage !== `progress_${currentMilestone}`) {
          setLastNotifiedStage(`progress_${currentMilestone}`);
          addToast({
            type: "info",
            title: "Processing Progress",
            message: `${currentMilestone}% complete (${status.processed_rows}/${status.total_rows} rows processed)`,
            duration: 3000,
          });
        }
      }
    },
  });

  const validateCSV = (file: File): string | null => {
    const validation = validateCsvFile(file);
    return validation.isValid ? null : validation.error || "Invalid CSV file";
  };

  const parseCSV = (
    file: File,
    onComplete: (results: Papa.ParseResult<any>) => void
  ) => {
    Papa.parse(file, {
      header: false,
      skipEmptyLines: true,
      preview: 6, // Preview first 5 rows + header
      complete: onComplete,
      error: (error: any) => {
        setError(`CSV parsing error: ${error.message}`);
      },
    });
  };

  const onDrop = useCallback((acceptedFiles: File[], rejectedFiles: any[]) => {
    setError(null);
    setIsDragging(false);

    // Handle rejected files
    if (rejectedFiles.length > 0) {
      const rejection = rejectedFiles[0];
      if (rejection.errors[0].code === "file-too-large") {
        setError("File is too large. Maximum size is 5MB.");
      } else if (rejection.errors[0].code === "file-invalid-type") {
        setError("Invalid file type. Please upload a CSV file.");
      }
      return;
    }

    const file = acceptedFiles[0];
    setSelectedFile(file);
    const validationError = validateCSV(file);

    if (validationError) {
      setError(validationError);
      return;
    }

    // Parse and preview CSV
    parseCSV(file, (results) => {
      const headers = results.data[0] || [];
      const rows = results.data.slice(1, 6); // First 5 rows

      setPreview({
        headers,
        rows,
        fileName: file.name,
        fileSize: file.size,
        rowCount: results.data.length - 1,
      });

    });
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    onDragEnter: () => setIsDragging(true),
    onDragLeave: () => setIsDragging(false),
    accept: {
      "text/csv": [".csv"],
      "application/vnd.ms-excel": [".csv"],
    },
    maxSize: 5 * 1024 * 1024,
    multiple: false,
    disabled: isUploading,
  });

  const handleUpload = async () => {
    if (!preview || !currentWorkspace || !selectedFile) return;

    // Smart quota check: Warn user if they don't have enough quota
    if (currentWorkspace.quota_summary) {
      const requiredQuota = preview.rowCount;
      const dailyRemaining = currentWorkspace.quota_summary.daily.remaining;
      const monthlyRemaining = currentWorkspace.quota_summary.monthly.remaining;
      const availableQuota = Math.min(dailyRemaining, monthlyRemaining);

      if (requiredQuota > availableQuota) {
        const quotaType = dailyRemaining < monthlyRemaining ? 'daily' : 'monthly';
        const limit = quotaType === 'daily' 
          ? currentWorkspace.quota_summary.daily.limit 
          : currentWorkspace.quota_summary.monthly.limit;
        const used = quotaType === 'daily'
          ? currentWorkspace.quota_summary.daily.used
          : currentWorkspace.quota_summary.monthly.used;

        setError(
          `Insufficient ${quotaType} quota. You need ${requiredQuota} AI calls but only have ${availableQuota} remaining (${used}/${limit} used). Please upgrade your plan or wait for quota reset.`
        );
        addToast({
          type: "warning",
          title: "Quota Insufficient",
          message: `You need ${requiredQuota} AI calls but only have ${availableQuota} remaining. Consider upgrading your plan.`,
          duration: 7000,
        });
        return;
      }

      // Warn if approaching limit (80% or more)
      if (requiredQuota > availableQuota * 0.2) {
        addToast({
          type: "info",
          title: "Quota Warning",
          message: `This upload will use ${requiredQuota} AI calls. You'll have ${availableQuota - requiredQuota} remaining after this upload.`,
          duration: 5000,
        });
      }
    }

    setIsUploading(true);
    setIsProcessing(false);
    setError(null);

    const formData = new FormData();
    formData.append("csv_file", selectedFile);

    try {
      const response = await axiosInstance.post(`/workspaces/${currentWorkspace.id}/upload-csv`, formData
        // Note: Do not set Content-Type manually - axios sets it automatically with boundary for FormData
      );

      const uploadId = response.data.csv_upload_id;

      if (uploadId) {
        setCsvUploadId(uploadId);
        setIsProcessing(true);
        
        addToast({
          type: "success",
          title: "CSV Uploaded Successfully",
          message: `File uploaded. Processing ${preview.rowCount} rows...`,
          duration: 4000,
        });
      } else {
        // Fallback for backwards compatibility
        const jobId = response.data.job_id;
        addToast({
          type: "success",
          title: "CSV Upload Started",
          message: `Processing ${preview.rowCount} rows in background`,
          duration: 5000,
        });
        onUploadSuccess?.(jobId);
      }

      // Refresh workspace quota numbers (ai_calls_today / daily_limit)
      fetchWorkspaces().catch(() => {
        // non-blocking
      });

      // Reset preview
      setPreview(null);
    } catch (error: any) {
      let errorMessage = "Upload failed";
      
      // Handle validation errors from Laravel
      if (error.response?.data?.errors) {
        const errors = error.response.data.errors;
        const errorMessages = Object.values(errors).flat();
        errorMessage = errorMessages.join(", ");
      } else if (error.response?.data?.message) {
        errorMessage = error.response.data.message;
      } else if (error.message) {
        errorMessage = error.message;
      }
      
      setError(errorMessage);
      addToast({
        type: "error",
        title: "Upload Failed",
        message: errorMessage,
        duration: 5000,
      });
      setIsProcessing(false);
    } finally {
      setIsUploading(false);
    }
  };

  const clearPreview = () => {
    setPreview(null);
    setError(null);
    setSelectedFile(null);
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 Bytes";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + "" + sizes[i];
  };

  if (compact) {
    return (
      <button
        onClick={() => document.getElementById("csv-upload-input")?.click()}
        className="fixed bottom-8 right-8 p-6 bg-primary text-white rounded-full hover:bg-primary-hover transition-colors z-50 shadow-md"
        aria-label="Upload CSV"
        disabled={isUploading}
      >
        {isUploading ? (
          <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
        ) : (
          <Upload className="h-6 w-6" />
        )}
        <input
          id="csv-upload-input"
          type="file"
          accept=".csv"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (file) onDrop([file], []);
          }}
          className="hidden"
          data-testid="csv-upload-input"
        />
      </button>
    );
  }

  return (
    <div className="w-full">
      {/* Drop Zone */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-all ${
          isDragActive || isDragging
            ? "border-primary bg-primary-light scale-[1.01]"
            : "border-border hover:border-primary"
        } ${isUploading ? "opacity-50 cursor-not-allowed" : ""}`}
         data-testid="csv-upload-zone" 
      >
        <input {...getInputProps()} data-testid="csv-upload-input" />

        <div className="flex flex-col items-center justify-center space-y-4">
          <div
            className={`p-4 rounded-full ${
              isDragActive
                ? "bg-primary-light"
                : "bg-bg-secondary"
            }`}
          >
            <Upload
              className={`h-8 w-8 ${
                isDragActive
                  ? "text-primary"
                  : "text-text-secondary"
              }`}
            />
          </div>

          <div>
            <p className="text-lg font-medium text-text-primary mb-2">
              {isDragActive ? "Drop your CSV file here" : "Upload CSV file"}
            </p>
            <p className="text-xs text-text-secondary mt-2">
              Drag & drop or click to browse
            </p>
            <p className="text-xs text-text-tertiary mt-2">
              Supports .csv files up to 5MB
            </p>
          </div>

          {isDragging && (
            <div className="animate-pulse text-primary">
              Release to upload
            </div>
          )}
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="mt-6 p-6 bg-error-light border border-border rounded-lg flex items-start gap-4">
          <AlertCircle className="h-5 w-5 text-error shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium text-error">
              {error}
            </p>
          </div>
          <button
            onClick={() => setError(null)}
            className="p-2 hover:bg-bg-secondary rounded-md transition-colors"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4 text-error" />
          </button>
        </div>
      )}

      {/* CSV Preview */}
      {preview && (
        <div className="mt-6 bg-surface border border-border rounded-lg">
          {/* Preview Header */}
          <div className="px-6 py-4 border-b border-border flex items-center justify-between">
            <div className="flex items-center gap-3">
              <FileText className="h-6 w-6 text-primary" />
              <div>
                <h3 className="font-medium text-text-primary">
                  {preview.fileName}
                </h3>
                <div className="flex items-center gap-2 text-sm text-text-secondary mt-2">
                  <span className="whitespace-nowrap">
                    {formatFileSize(preview.fileSize)}
                  </span>
                  <span>•</span>
                  <span className="whitespace-nowrap">
                    {preview.rowCount} rows
                  </span>
                </div>
              </div>
            </div>
            <button
              onClick={clearPreview}
              className="p-2 hover:bg-bg-secondary rounded-md transition-colors"
              aria-label="Remove file"
            >
              <X className="h-5 w-5 text-text-secondary" />
            </button>
          </div>

          {/* Preview Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-bg-secondary">
                  {preview.headers.map((header, index) => (
                    <th
                      key={index}
                      className="px-4 py-3 text-left font-medium text-text-primary border-b border-border"
                    >
                      {header || `Column ${index + 1}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row, rowIndex) => {
                  const rowData = Array.isArray(row) ? row : [];
            
                  if (rowData.length === 0) {
                    return null;
                  }

                  return (
                    <tr
                      key={rowIndex}
                      className="hover:bg-bg-secondary border-b border-border last:border-0 transition-colors"
                    >
                      {rowData.map((cell: string, cellIndex: number) => (
                        <td
                          key={cellIndex}
                          className="px-4 py-3 text-text-secondary max-w-xs"
                          title={cell}
                        >
                          {cell || "-"}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Preview Footer */}
          <div className="px-6 py-4 bg-bg-secondary border-t border-border">
            {/* Processing Status */}
            {isProcessing && uploadStatus && (
              <div className="mb-4 space-y-2">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-text-secondary">
                    {uploadStatus.stage === 'parsing' && 'Parsing CSV file...'}
                    {uploadStatus.stage === 'parsing_complete' && 'CSV parsed, starting analysis...'}
                    {uploadStatus.stage === 'analyzing_sentiment' && 'Analyzing sentiment...'}
                    {uploadStatus.stage === 'extracting_themes' && 'Extracting themes...'}
                    {uploadStatus.stage === 'completed' && 'Processing complete!'}
                    {uploadStatus.stage === 'failed' && 'Processing failed'}
                    {!uploadStatus.stage && 'Processing...'}
                  </span>
                  <span className="font-medium text-text-primary">
                    {uploadStatus.progress.toFixed(0)}%
                  </span>
                </div>
                <div className="h-2 bg-bg-primary rounded-full overflow-hidden">
                  <div
                    className="h-full bg-primary rounded-full transition-all duration-300"
                    style={{ width: `${uploadStatus.progress}%` }}
                  />
                </div>
                {uploadStatus.total_rows > 0 && (
                  <div className="text-xs text-text-tertiary">
                    {uploadStatus.processed_rows} / {uploadStatus.total_rows} rows processed
                    {uploadStatus.failed_rows > 0 && ` • ${uploadStatus.failed_rows} failed`}
                  </div>
                )}
              </div>
            )}
            
            <div className="flex items-center justify-between">
              <div className="text-sm text-text-secondary">
                {isProcessing && uploadStatus ? (
                  <span>Processing your CSV file...</span>
                ) : (
                  <span>Showing first 5 rows of {preview.rowCount}</span>
                )}
              </div>
              <div className="flex gap-3">
                <button
                  onClick={clearPreview}
                  className="px-4 py-2 border border-border text-text-primary rounded-lg hover:bg-bg-secondary transition-colors"
                  disabled={isUploading}
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpload}
                  disabled={isUploading || isProcessing || !currentWorkspace}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                >
                  {isUploading || isProcessing ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      {uploadStatus?.status === 'completed' ? 'Complete' : 'Processing...'}
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4" />
                      Upload & Process
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Instructions */}
      {!preview && !error && (
        <div className="mt-6 p-6 bg-bg-secondary border border-border rounded-lg">
          <h4 className="font-medium text-text-primary mb-4">
            CSV Requirements
          </h4>
          <ul className="text-sm text-text-secondary space-y-2">
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-success" />
              Maximum file size: 5MB
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-success" />
              Supported format: .csv (text/csv)
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-success" />
              First row should contain column headers
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-success" />
              Each row represents one feedback item
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};

export default CSVUploadZone;
