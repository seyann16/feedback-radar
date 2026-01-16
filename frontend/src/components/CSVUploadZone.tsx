import React, { useCallback, useState } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, FileText, X, Check, AlertCircle } from "lucide-react";
import Papa from "papaparse";
import { useUIStore } from "../stores/useUIStore";
import { useWorkspaceStore } from "../stores/useWorkspaceStore";
import axiosInstance from "../lib/axiosInstance";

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
  const [isUploading, setIsUploading] = useState(false);
  const [preview, setPreview] = useState<CSVPreview | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  const { addToast } = useUIStore();
  const { currentWorkspace } = useWorkspaceStore();

  const validateCSV = (file: File): string | null => {
    // Validate file type
    if (!["text/csv", "application/vnd.ms-excel"].includes(file.type)) {
      return "File must be a CSV";
    }

    // Validate file size (5MB max)
    const maxSize = 5 * 1024 * 1024; // 5MB in Bytes
    if (file.size > maxSize) {
      return "File size must be less than 5MB";
    }

    return null;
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

    setIsUploading(true);
    setError(null);

    const formData = new FormData();
    formData.append("csv_file", selectedFile);

    try {
      const response = await axiosInstance.post(`/workspaces/${currentWorkspace.id}/upload-csv`, formData
        // Note: Do not set Content-Type manually - axios sets it automatically with boundary for FormData
      );

      const jobId = response.data.job_id;

      addToast({
        type: "success",
        title: "CSV Upload Started",
        message: `Processing ${preview.rowCount} rows in background`,
        duration: 5000,
      });

      onUploadSuccess?.(jobId);

      // Reset preview
      setPreview(null);
    } catch (error: any) {
      const errorMessage = error.response?.data?.message || "Upload failed";
      addToast({
        type: "error",
        title: "Upload Failed",
        message: errorMessage,
        duration: 5000,
      });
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
        className="fixed bottom-8 right-8 p-6 bg-primary-600 text-white rounded-full shadow-clay-positive hover:bg-primary-700 active:scale-95 active:shadow-clay-pressed transition-all z-50"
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
        className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all duration-300 ${
          isDragActive || isDragging
            ? "border-primary-500 bg-primary-50 dark:bg-primary-900/20 border-4 scale-[1.02]"
            : "border-slate-300 dark:border-slate-700 hover:border-primary-400 dark:hover:border-primary-500"
        } ${isUploading ? "opacity-50 cursor-not-allowed" : ""}`}
         data-testid="csv-upload-zone" 
      >
        <input {...getInputProps()} data-testid="csv-upload-input" />

        <div className="flex flex-col items-center justify-center space-y-4">
          <div
            className={`p-4 rounded-full ${
              isDragActive
                ? "bg-primary-100 dark:bg-primary-900"
                : "bg-slate-100 dark:bg-slate-800"
            }`}
          >
            <Upload
              className={`h-8 w-8 ${
                isDragActive
                  ? "text-primary-600 dark:text-primary-400"
                  : "text-slate-600 dark:text-slate-400"
              }`}
            />
          </div>

          <div>
            <p className="text-lg font-medium text-slate-900 dark:text-white mb-2">
              {isDragActive ? "Drop your CSV file here" : "Upload CSV file"}
            </p>
            <p className="text-xs text-slate-600 dark:text-slate-400 mt-2">
              Drag & drop or click to browse
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-500 mt-2">
              Supports .csv files up to 5MB
            </p>
          </div>

          {isDragging && (
            <div className="animate-pulse text-primary-600 dark:text-primary-400">
              Release to upload
            </div>
          )}
        </div>
      </div>

      {/* Error Display */}
      {error && (
        <div className="mt-8 p-6 bg-coral-50 rounded-3xl shadow-clay-negative flex items-start gap-4">
          <AlertCircle className="h-5 w-5 text-coral-600 shrink-0 mt-0.5" />
          <div className="flex-1">
            <p className="text-sm font-medium text-coral-800">
              {error}
            </p>
          </div>
          <button
            onClick={() => setError(null)}
            className="p-2 hover:bg-coral-100 rounded-3xl transition-all active:scale-95"
            aria-label="Dismiss error"
          >
            <X className="h-4 w-4 text-coral-600" />
          </button>
        </div>
      )}

      {/* CSV Preview */}
      {preview && (
        <div className="mt-6 bg-white dark:bg-slate-800 rounded-xl shadow-lg border border-slate-200 dark:border-slate-700">
          {/* Preview Header */}
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-700 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <FileText className="h-6 w-6 text-primary-600 dark:text-primary-400" />
              <div>
                <h3 className="font-medium text-slate-900 dark:text-white">
                  {preview.fileName}
                </h3>
                <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400 mt-2">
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
              className="p-3 hover:bg-slate-cool-100 rounded-3xl shadow-clay active:scale-95 active:shadow-clay-pressed transition-all"
              aria-label="Remove file"
            >
              <X className="h-5 w-5 text-slate-cool-500" />
            </button>
          </div>

          {/* Preview Table */}
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-slate-50 dark:bg-slate-900/50">
                  {preview.headers.map((header, index) => (
                    <th
                      key={index}
                      className="px-4 py-3 text-left font-medium text-slate-700 dark:text-slate-300 border-b border-slate-200 dark:border-slate-700"
                    >
                      {header || `Column ${index + 1}`}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row, rowIndex) => {
                  // FIX: Check if row is an array (from Papaparse) or a string
                  const rowData = Array.isArray(row) ? row : [];
            
                  // Fix: Skip this iteration if row is invalid
                  if (rowData.length === 0) {
                    return null;
                  }

                  return (
                    <tr
                      key={rowIndex}
                      className="hover:bg-slate-50 dark:hover:bg-slate-900/30 border-b border-slate-100 dark:border-slate-800 last:border-0"
                    >
                      {rowData.map((cell: string, cellIndex: number) => (
                        <td
                          key={cellIndex}
                          className="px-4 py-3 text-slate-600 dark:text-slate-400 max-w-xs"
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
          <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 border-t border-slate-200 dark:border-slate-700">
            <div className="flex items-center justify-between">
              <div className="text-sm text-slate-600 dark:text-slate-400">
                Showing first 5 rows of {preview.rowCount}
              </div>
              <div className="flex gap-3">
                <button
                  onClick={clearPreview}
                  className="px-4 py-2 border border-slate-300 dark:border-slate-600 text-slate-700 dark:text-slate-300 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-700 transition-colors"
                  disabled={isUploading}
                >
                  Cancel
                </button>
                <button
                  onClick={handleUpload}
                  disabled={isUploading || !currentWorkspace}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
                >
                  {isUploading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Uploading...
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
        <div className="mt-8 p-6 bg-slate-cool-50 rounded-3xl shadow-clay-neutral">
          <h4 className="font-medium text-slate-cool-900 mb-4">
            CSV Requirements
          </h4>
          <ul className="text-sm text-slate-cool-600 space-y-2">
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              Maximum file size: 5MB
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              Supported format: .csv (text/csv)
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              First row should contain column headers
            </li>
            <li className="flex items-center gap-2">
              <Check className="h-4 w-4 text-green-500" />
              Each row represents one feedback item
            </li>
          </ul>
        </div>
      )}
    </div>
  );
};

export default CSVUploadZone;
