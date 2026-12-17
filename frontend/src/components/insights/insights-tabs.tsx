import Link from "next/link";
import { ChartColumn, TrendingUp, type LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

export type InsightsTab = "analytics" | "forecast";

interface InsightsTabDefinition {
  id: InsightsTab;
  href: string;
  label: string;
  icon: LucideIcon;
}

const INSIGHTS_TABS: InsightsTabDefinition[] = [
  { id: "analytics", href: "/analytics", label: "Inventory health", icon: ChartColumn },
  { id: "forecast", href: "/forecast", label: "Demand forecast", icon: TrendingUp },
];

/**
 * Switches between the two server-rendered Insights views. Each tab keeps its
 * own URL, filters, and data loading contract.
 */
export function InsightsTabs({ active }: { active: InsightsTab }) {
  return (
    <nav aria-label="Insights views">
      <ul className="inline-flex flex-wrap gap-1 rounded-lg border bg-muted/40 p-1">
        {INSIGHTS_TABS.map((tab) => {
          const current = tab.id === active;
          const Icon = tab.icon;
          return (
            <li key={tab.id}>
              <Link
                href={tab.href}
                aria-current={current ? "page" : undefined}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                  current
                    ? "bg-background text-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {tab.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
