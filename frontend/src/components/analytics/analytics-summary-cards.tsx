import {
  ArrowLeftRight,
  Boxes,
  CircleDollarSign,
  Gauge,
  Package,
  TriangleAlert,
} from "lucide-react";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { InventoryAnalytics } from "@/lib/api-types";
import {
  formatAnalyticsInteger,
  formatAnalyticsMoney,
  formatAnalyticsUnits,
  formatDaysOfCover,
  formatSignedUnits,
} from "@/lib/analytics-format";
import { cn } from "@/lib/utils";

interface AnalyticsSummaryCardsProps {
  analytics: InventoryAnalytics;
}

/** Top-line inventory health and movement KPIs for the selected window. */
export function AnalyticsSummaryCards({ analytics }: AnalyticsSummaryCardsProps) {
  const { inventory, movement, windowDays } = analytics;
  const cards = [
    {
      label: "Stock value",
      value: formatAnalyticsMoney(inventory.stockValue),
      detail: `${formatAnalyticsInteger(inventory.skuCount)} ${inventory.skuCount === 1 ? "SKU" : "SKUs"} · ${formatAnalyticsInteger(inventory.unitsOnHand)} units on hand`,
      icon: CircleDollarSign,
      tone: "text-violet-700 bg-violet-600/10 dark:text-violet-400",
    },
    {
      label: "Units on hand",
      value: formatAnalyticsInteger(inventory.unitsOnHand),
      detail: `${formatAnalyticsInteger(inventory.lowStockCount)} low stock · ${formatAnalyticsInteger(inventory.outOfStockCount)} out of stock`,
      icon: Boxes,
      tone: "text-emerald-700 bg-emerald-600/10 dark:text-emerald-400",
    },
    {
      label: `Units out (${windowDays}d)`,
      value: formatAnalyticsInteger(movement.unitsOut),
      detail: `${formatAnalyticsUnits(movement.averageDailyOutbound)} average per day · ${formatAnalyticsInteger(movement.unitsIn)} units in`,
      icon: Package,
      tone: "text-sky-700 bg-sky-600/10 dark:text-sky-400",
    },
    {
      label: "Days of cover",
      value: formatDaysOfCover(movement.daysOfCover),
      detail:
        movement.daysOfCover === null || movement.daysOfCover === undefined
          ? "No stock-out movements in this window"
          : "On-hand units divided by average daily outbound",
      icon: Gauge,
      tone: "text-amber-700 bg-amber-600/10 dark:text-amber-400",
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <Card key={card.label} className="gap-3">
              <CardHeader className="flex flex-row items-start justify-between gap-2">
                <div>
                  <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                    {card.label}
                  </p>
                  <CardTitle className="mt-1 text-2xl font-semibold tabular-nums">
                    {card.value}
                  </CardTitle>
                </div>
                <span
                  className={cn(
                    "grid size-9 shrink-0 place-items-center rounded-lg",
                    card.tone,
                  )}
                >
                  <Icon className="size-4.5" aria-hidden="true" />
                </span>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">{card.detail}</p>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base">
            <span className="grid size-7 place-items-center rounded-lg bg-sky-600/10 text-sky-700 dark:text-sky-400">
              <ArrowLeftRight className="size-4" aria-hidden="true" />
            </span>
            Movement summary
          </CardTitle>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border bg-muted/30 p-3">
              <dt className="text-xs text-muted-foreground">Units in</dt>
              <dd className="mt-1 font-medium tabular-nums">
                {formatAnalyticsInteger(movement.unitsIn)}
              </dd>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3">
              <dt className="text-xs text-muted-foreground">Units out</dt>
              <dd className="mt-1 font-medium tabular-nums">
                {formatAnalyticsInteger(movement.unitsOut)}
              </dd>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3">
              <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <TriangleAlert className="size-3.5" aria-hidden="true" />
                Adjustment units (absolute)
              </dt>
              <dd className="mt-1 font-medium tabular-nums">
                {formatAnalyticsInteger(movement.adjustmentUnits)}
              </dd>
            </div>
            <div className="rounded-lg border bg-muted/30 p-3">
              <dt className="text-xs text-muted-foreground">Net change</dt>
              <dd
                className={cn(
                  "mt-1 font-medium tabular-nums",
                  movement.netChange > 0
                    ? "text-emerald-700 dark:text-emerald-400"
                    : movement.netChange < 0
                      ? "text-destructive"
                      : undefined,
                )}
              >
                {formatSignedUnits(movement.netChange)}
              </dd>
            </div>
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
