import React from "react";
import { Loader2 } from "lucide-react";
import axiosInstance from "../lib/axiosInstance";
import { useNotifications, useUnreadNotificationCount } from "../hooks/useNotifications";
import { useQueryClient } from "@tanstack/react-query";

const Notifications: React.FC = () => {
  const queryClient = useQueryClient();
  const { data, isLoading, error } = useNotifications(25, true);
  const { data: unreadData } = useUnreadNotificationCount(true);

  const items = (data?.data ?? []) as any[];
  const unreadCount = unreadData?.unread_count ?? 0;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-bg-primary flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-bg-primary p-8">
        <div className="max-w-3xl mx-auto bg-surface border border-border rounded-lg p-6">
          <p className="text-error">Failed to load notifications.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-bg-primary pb-20 md:pb-0">
      <div className="max-w-3xl mx-auto p-4 md:p-6 lg:p-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl md:text-3xl font-bold text-text-primary">
              Notifications
            </h1>
            <p className="text-text-secondary mt-1">{unreadCount} unread</p>
          </div>
          <button
            onClick={async () => {
              await axiosInstance.post("/notifications/read-all");
              queryClient.invalidateQueries({ queryKey: ["notifications-unread-count"] });
              queryClient.invalidateQueries({ queryKey: ["notifications"] });
            }}
            className="px-4 py-2 border border-border text-text-primary rounded-lg hover:bg-bg-secondary transition-colors"
          >
            Mark all read
          </button>
        </div>

        <div className="bg-surface border border-border rounded-lg overflow-hidden">
          {items.length === 0 ? (
            <div className="p-6 text-text-secondary">No notifications yet.</div>
          ) : (
            items.map((n: any) => (
              <div
                key={n.id}
                className={`p-4 border-b border-border last:border-0 ${
                  n.read_at ? "" : "bg-primary-light/30"
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-medium text-text-primary">
                      {n.data?.title || "Notification"}
                    </p>
                    {n.data?.message && (
                      <p className="text-sm text-text-secondary mt-1">{n.data.message}</p>
                    )}
                    <p className="text-xs text-text-tertiary mt-2">
                      {n.created_at ? new Date(n.created_at).toLocaleString() : ""}
                    </p>
                  </div>

                  {!n.read_at && (
                    <button
                      onClick={async () => {
                        await axiosInstance.post(`/notifications/${n.id}/read`);
                        queryClient.invalidateQueries({ queryKey: ["notifications-unread-count"] });
                        queryClient.invalidateQueries({ queryKey: ["notifications"] });
                      }}
                      className="shrink-0 px-3 py-2 text-sm text-primary hover:text-primary-hover"
                    >
                      Mark read
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};

export default Notifications;

