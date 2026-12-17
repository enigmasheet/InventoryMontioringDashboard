import Link from "next/link";

import { DASHBOARD_TREND_DAYS, type DashboardTrendDays } from "@/lib/dashboard";
import { cn } from "@/lib/utils";

interface DashboardTrendWindowSelectorProps {
  value: DashboardTrendDays;
}

/**
 * Trend window is a server-driven URL filter so each dashboard view is
 * shareable and refetched from the backend on navigation.
 */
export function DashboardTrendWindowSelector({ value }: DashboardTrendWindowSelectorProps) {
  return (
    <nav aria-label="Trend window" className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground">Trend window</span>
      <ul className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
        {DASHBOARD_TREND_DAYS.map((days) => {
          const active = days === value;
          return (
            <li key={days}>
              <Link
                href={`/dashboard?days=${days}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex items-center rounded-md px-2.5 py-1 text-xs font-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {days}d
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
