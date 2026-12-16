"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { LoaderCircle } from "lucide-react";

const REFRESH_INTERVAL_MS = 1500;

/**
 * While any report job is PENDING or PROCESSING, refresh the server-rendered
 * history on an interval until every job on the page reaches a terminal state.
 */
export function ReportAutoRefresh({ activeCount }: { activeCount: number }) {
  const router = useRouter();

  useEffect(() => {
    if (activeCount <= 0) {
      return;
    }
    const timer = window.setInterval(() => {
      router.refresh();
    }, REFRESH_INTERVAL_MS);
    return () => window.clearInterval(timer);
  }, [activeCount, router]);

  if (activeCount <= 0) {
    return null;
  }

  return (
    <p role="status" className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
      <LoaderCircle className="size-3.5 animate-spin text-emerald-600" aria-hidden="true" />
      <span>
        {activeCount === 1 ? "1 report is" : `${activeCount} reports are`} being generated — status
        updates automatically.
      </span>
    </p>
  );
}
