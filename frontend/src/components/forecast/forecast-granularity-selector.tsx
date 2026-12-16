import Link from "next/link";

import type { ForecastGranularity } from "@/lib/api-types";
import { FORECAST_GRANULARITIES, granularityLabel } from "@/lib/forecast-format";
import { cn } from "@/lib/utils";

interface ForecastGranularitySelectorProps {
  value: ForecastGranularity;
}

/**
 * Granularity is a server-driven URL filter so each view is shareable,
 * bookmarkable, and recalculated by the backend on navigation.
 */
export function ForecastGranularitySelector({ value }: ForecastGranularitySelectorProps) {
  return (
    <nav aria-label="Forecast granularity" className="flex flex-wrap items-center gap-2">
      <span className="text-xs font-medium text-muted-foreground">Granularity</span>
      <ul className="flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
        {FORECAST_GRANULARITIES.map((granularity) => {
          const active = granularity === value;
          return (
            <li key={granularity}>
              <Link
                href={`/forecast?granularity=${granularity}`}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex items-center rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  active
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {granularityLabel(granularity)}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
