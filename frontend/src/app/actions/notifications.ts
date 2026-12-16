"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { ApiError, ApiUnavailableError } from "@/lib/api";
import { requireSessionToken } from "@/lib/auth";
import {
  markAllNotificationsRead,
  markNotificationRead,
} from "@/lib/notifications";
import { destroySession } from "@/lib/session";

export type NotificationActionState = {
  status: "idle" | "error" | "success";
  message?: string;
  completedAt?: number;
};

const UNAVAILABLE_MESSAGE =
  "Unable to reach the inventory API. Check that the backend is running and try again.";

export async function markNotificationReadAction(
  _previousState: NotificationActionState,
  formData: FormData,
): Promise<NotificationActionState> {
  const rawId = formData.get("id");
  const id = typeof rawId === "string" && /^[1-9]\d*$/.test(rawId) ? Number(rawId) : NaN;
  if (!Number.isSafeInteger(id)) {
    return { status: "error", message: "This notification reference is invalid. Refresh and try again." };
  }

  const token = await requireSessionToken();
  try {
    await markNotificationRead(id, token);
    revalidateNotificationViews();
    return { status: "success", message: "Notification marked as read.", completedAt: Date.now() };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    if (error instanceof ApiError && error.status === 404) {
      return {
        status: "error",
        message: "This notification no longer exists. Refresh the page to see the latest alerts.",
      };
    }
    if (error instanceof ApiUnavailableError) {
      console.error("Mark notification read failed: the inventory API is unavailable");
      return { status: "error", message: UNAVAILABLE_MESSAGE };
    }
    console.error(
      "Mark notification read failed",
      error instanceof Error ? error.message : error,
    );
    return {
      status: "error",
      message: "Something went wrong while updating the notification. Try again.",
    };
  }
}

export async function markAllNotificationsReadAction(
  _previousState: NotificationActionState,
  _formData: FormData,
): Promise<NotificationActionState> {
  // The action reads no form fields; the parameters exist for useActionState's signature.
  void _previousState;
  void _formData;
  const token = await requireSessionToken();
  try {
    const result = await markAllNotificationsRead(token);
    revalidateNotificationViews();
    return {
      status: "success",
      message:
        result.updated === 1
          ? "1 notification marked as read."
          : `${result.updated} notifications marked as read.`,
      completedAt: Date.now(),
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    if (error instanceof ApiUnavailableError) {
      console.error("Mark all notifications read failed: the inventory API is unavailable");
      return { status: "error", message: UNAVAILABLE_MESSAGE };
    }
    console.error(
      "Mark all notifications read failed",
      error instanceof Error ? error.message : error,
    );
    return {
      status: "error",
      message: "Something went wrong while updating notifications. Try again.",
    };
  }
}

/**
 * Refreshes the alert list and the authenticated layout so the shell's unread
 * badge reflects the new state.
 */
function revalidateNotificationViews(): void {
  revalidatePath("/notifications");
  revalidatePath("/", "layout");
}

async function expireSession(): Promise<never> {
  await destroySession();
  redirect("/login");
}
