import { useState, useEffect, useRef } from 'react';
import { useQuery } from '@tanstack/react-query';
import axiosInstance from '../lib/axiosInstance';
import { useWorkspaceStore } from '../stores/useWorkspaceStore';

export interface CsvUploadStatus {
  csv_upload_id: number;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  stage: string;
  progress: number;
  processed_rows: number;
  total_rows: number;
  failed_rows: number;
  file_name: string;
  estimated_completion: string | null;
  created_at: string;
  updated_at: string;
  metadata?: Record<string, any>;
}

interface UseCsvUploadStatusOptions {
  csvUploadId: number | null;
  enabled?: boolean;
  pollInterval?: number;
  onStatusChange?: (status: CsvUploadStatus) => void;
}

export const useCsvUploadStatus = ({
  csvUploadId,
  enabled = true,
  pollInterval = 2000, // Poll every 2 seconds
  onStatusChange,
}: UseCsvUploadStatusOptions) => {
  const { currentWorkspace } = useWorkspaceStore();
  const previousStatusRef = useRef<string | null>(null);
  const previousStageRef = useRef<string | null>(null);

  const {
    data: status,
    isLoading,
    error,
    refetch,
  } = useQuery<CsvUploadStatus>({
    queryKey: ['csv-upload-status', currentWorkspace?.id, csvUploadId],
    queryFn: async () => {
      if (!currentWorkspace || !csvUploadId) {
        throw new Error('Workspace or CSV upload ID missing');
      }

      const response = await axiosInstance.get(
        `/workspaces/${currentWorkspace.id}/upload-status/${csvUploadId}`
      );
      return response.data;
    },
    enabled: enabled && !!csvUploadId && !!currentWorkspace,
    refetchInterval: (query) => {
      const data = query.state.data;
      // Stop polling if completed or failed
      if (data?.status === 'completed' || data?.status === 'failed') {
        return false;
      }
      // Continue polling while processing
      return pollInterval;
    },
    refetchIntervalInBackground: true,
  });

  // Track status and stage changes for callbacks
  useEffect(() => {
    if (!status) return;

    const currentStatus = status.status;
    const currentStage = status.stage;

    // Check if status changed
    if (previousStatusRef.current !== currentStatus) {
      previousStatusRef.current = currentStatus;
      onStatusChange?.(status);
    }

    // Check if stage changed
    if (previousStageRef.current !== currentStage) {
      previousStageRef.current = currentStage;
      onStatusChange?.(status);
    }
  }, [status, onStatusChange]);

  return {
    status,
    isLoading,
    error,
    refetch,
    isCompleted: status?.status === 'completed',
    isFailed: status?.status === 'failed',
    isProcessing: status?.status === 'processing',
    isPending: status?.status === 'pending',
  };
};
