import "server-only";

import { cache } from "react";

import { apiRequest, ApiError } from "@/lib/api";
import type {
  MarkAllReadResult,
  MonitorStatusResponse,
  NotificationItem,
  NotificationStatus,
  PageResponse,
  UnreadCount,
} from "@/lib/api-types";

export interface NotificationListParams {
  status?: NotificationStatus;
  page?: number;
  size?: number;
}

function buildNotificationQuery(params: NotificationListParams): URLSearchParams {
  const query = new URLSearchParams();
  if (params.status !== undefined) {
    query.set("status", params.status);
  }
  if (params.page !== undefined) {
    query.set("page", String(params.page));
  }
  if (params.size !== undefined) {
    query.set("size", String(params.size));
  }
  return query;
}

/** Lists persisted alerts newest first, optionally filtered by read state. */
export async function listNotifications(
  params: NotificationListParams,
  token: string,
): Promise<PageResponse<NotificationItem>> {
  const queryString = buildNotificationQuery(params).toString();
  return apiRequest<PageResponse<NotificationItem>>(
    queryString ? `/api/notifications?${queryString}` : "/api/notifications",
    { token },
  );
}

export async function getUnreadNotificationCount(token: string): Promise<number> {
  const result = await apiRequest<UnreadCount>("/api/notifications/unread-count", { token });
  return result.count;
}

/**
 * Shell badge helper: the unread count is supplementary chrome, so an outage in
 * the notifications endpoint must not stop signed-in pages from rendering.
 */
export async function getUnreadNotificationCountSafe(token: string): Promise<number> {
  try {
    return await getUnreadNotificationCount(token);
  } catch (error) {
    if (!(error instanceof ApiError && error.status === 401)) {
      console.error(
        "Unread notification count failed",
        error instanceof Error ? error.message : error,
      );
    }
    return 0;
  }
}

/** Deduplicates the shell unread badge across desktop and mobile navigation. */
export const getUnreadNotificationCountForShell = cache(
  async (token: string): Promise<number> => getUnreadNotificationCountSafe(token),
);

export async function markNotificationRead(
  id: number,
  token: string,
): Promise<NotificationItem> {
  return apiRequest<NotificationItem>(`/api/notifications/${id}/read`, {
    method: "POST",
    token,
  });
}

export async function markAllNotificationsRead(token: string): Promise<MarkAllReadResult> {
  return apiRequest<MarkAllReadResult>("/api/notifications/read-all", {
    method: "POST",
    token,
  });
}

/** Admin-only stock monitor configuration and latest in-memory run outcome. */
export async function getMonitorStatus(token: string): Promise<MonitorStatusResponse> {
  return apiRequest<MonitorStatusResponse>("/api/admin/monitor/status", { token });
}

/**
 * Supplementary admin panel: a monitor status failure must never block the
 * alert feed, so the card renders an unavailable state instead of throwing.
 */
export async function getMonitorStatusSafe(
  token: string,
): Promise<MonitorStatusResponse | null> {
  try {
    return await getMonitorStatus(token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      throw error;
    }
    console.error(
      "Monitor status failed",
      error instanceof Error ? error.message : error,
    );
    return null;
  }
}
