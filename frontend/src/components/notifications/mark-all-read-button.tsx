"use client";

import { useActionState } from "react";
import { CheckCheck, LoaderCircle } from "lucide-react";

import {
  markAllNotificationsReadAction,
  type NotificationActionState,
} from "@/app/actions/notifications";
import { Button } from "@/components/ui/button";

const initialState: NotificationActionState = { status: "idle" };

export function MarkAllReadButton({ unreadCount }: { unreadCount: number }) {
  const [state, formAction, pending] = useActionState(
    markAllNotificationsReadAction,
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col items-start gap-1.5 sm:items-end">
      <Button type="submit" variant="outline" size="sm" disabled={pending || unreadCount === 0}>
        {pending ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <CheckCheck aria-hidden="true" />
        )}
        {pending ? "Marking all read…" : `Mark all read (${unreadCount})`}
      </Button>
      {state.status === "error" && (
        <p role="alert" className="max-w-60 text-xs text-destructive">
          {state.message}
        </p>
      )}
    </form>
  );
}
