"use client";

import { useActionState } from "react";
import { Check, LoaderCircle } from "lucide-react";

import {
  markNotificationReadAction,
  type NotificationActionState,
} from "@/app/actions/notifications";
import { Button } from "@/components/ui/button";

const initialState: NotificationActionState = { status: "idle" };

export function MarkReadButton({
  notificationId,
  productName,
}: {
  notificationId: number;
  productName: string;
}) {
  const [state, formAction, pending] = useActionState(
    markNotificationReadAction,
    initialState,
  );

  return (
    <form action={formAction} className="flex flex-col items-start gap-1.5 sm:items-end">
      <input type="hidden" name="id" value={notificationId} />
      <Button
        type="submit"
        variant="outline"
        size="sm"
        disabled={pending}
        aria-label={`Mark as read: ${productName}`}
      >
        {pending ? (
          <LoaderCircle className="animate-spin" aria-hidden="true" />
        ) : (
          <Check aria-hidden="true" />
        )}
        {pending ? "Marking…" : "Mark as read"}
      </Button>
      {state.status === "error" && (
        <p role="alert" className="max-w-60 text-xs text-destructive">
          {state.message}
        </p>
      )}
    </form>
  );
}
