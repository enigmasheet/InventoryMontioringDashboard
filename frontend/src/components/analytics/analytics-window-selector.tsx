import Link from "next/link";

import { ANALYTICS_WINDOWS, type AnalyticsWindow } from "@/lib/analytics";
import { cn } from "@/lib/utils";

interface AnalyticsWindowSelectorProps {
  value: AnalyticsWindow;
}

const WINDOW_LABELS: Record<AnalyticsWindow, string> = {
  30: "30 days",
  90: "90 days",
  365: "365 days",
};

/**
 * Analytics window is a server-driven URL filter so each view is shareable,
 * bookmarkable, and recalculated by the backend on navigation.
 */
export function AnalyticsWindowSelector({ value }: AnalyticsWindowSelectorProps) {
  return (
    <nav aria-label="Analytics window" className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground">Window</span>
      <ul className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
        {ANALYTICS_WINDOWS.map((windowDays) => {
          const active = windowDays === value;
          return (
            <li key={windowDays}>
              <Link
                href={`/analytics?window=${windowDays}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex items-center rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {WINDOW_LABELS[windowDays]}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
