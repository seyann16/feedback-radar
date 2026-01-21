import { useQuery } from "@tanstack/react-query";
import axiosInstance from "../lib/axiosInstance";

export interface AppNotification {
  id: string;
  type: string;
  read_at: string | null;
  created_at: string;
  data: {
    type?: string;
    title?: string;
    message?: string;
    workspace_id?: number;
    csv_upload_id?: number;
    file_name?: string;
    [key: string]: any;
  };
}

export function useUnreadNotificationCount(enabled = true) {
  return useQuery<{ unread_count: number }>({
    queryKey: ["notifications-unread-count"],
    queryFn: async () => {
      const { data } = await axiosInstance.get("/notifications/unread-count");
      return data;
    },
    enabled,
    refetchInterval: 10000,
    refetchIntervalInBackground: true,
  });
}

export function useNotifications(perPage = 20, enabled = true) {
  return useQuery<any>({
    queryKey: ["notifications", perPage],
    queryFn: async () => {
      const { data } = await axiosInstance.get("/notifications", {
        params: { per_page: perPage },
      });
      return data;
    },
    enabled,
    refetchInterval: 15000,
    refetchIntervalInBackground: true,
  });
}

