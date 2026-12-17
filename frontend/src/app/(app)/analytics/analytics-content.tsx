import Link from "next/link";
import { redirect } from "next/navigation";
import { ChartColumn, FileSpreadsheet, FileUp } from "lucide-react";

import { AbcAnalysisCard } from "@/components/analytics/abc-analysis-card";
import { AnalyticsConcentration } from "@/components/analytics/analytics-concentration";
import { AnalyticsSummaryCards } from "@/components/analytics/analytics-summary-cards";
import { AnalyticsWindowSelector } from "@/components/analytics/analytics-window-selector";
import { DormantStockCard, ProductRankings } from "@/components/analytics/product-rankings";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { ApiError } from "@/lib/api";
import type { InventoryAnalytics } from "@/lib/api-types";
import { getInventoryAnalytics, parseAnalyticsWindow } from "@/lib/analytics";
import { requireSessionToken } from "@/lib/auth";

export type AnalyticsSearchParams = Promise<Record<string, string | string[] | undefined>>;

interface AnalyticsContentProps {
  searchParams: AnalyticsSearchParams;
}

/** Deterministic placeholder matching the analytics controls and cards. */
export function AnalyticsSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-live="polite"
      data-testid="analytics-skeleton"
    >
      <span className="sr-only">Loading inventory analytics…</span>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-9 w-56 rounded-lg" />
        <Skeleton className="h-7 w-36 rounded-md" />
      </div>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Skeleton className="h-72 w-full rounded-xl" />
        <Skeleton className="h-72 w-full rounded-xl" />
      </div>
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

/**
 * Streamed analytics data region. Reading searchParams, verifying the session,
 * and calling Spring Boot all happen inside this component so the surrounding
 * page shell can prerender instantly.
 */
export async function AnalyticsContent({ searchParams }: AnalyticsContentProps) {
  const params = await searchParams;
  const window = parseAnalyticsWindow(params.window);
  const token = await requireSessionToken();

  let analytics: InventoryAnalytics;
  try {
    analytics = await getInventoryAnalytics(token, window);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/login");
    }
    throw error;
  }

  const hasCatalog = analytics.inventory.skuCount > 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <AnalyticsWindowSelector value={window} />
        <Badge variant="outline">As of {analytics.asOfDate} UTC</Badge>
      </div>

      <p className="text-sm text-muted-foreground">
        Stock valuation, ABC classification, concentration, and movement trends for the last{" "}
        {analytics.windowDays} UTC days, including today.
      </p>

      {hasCatalog ? (
        <>
          <AnalyticsSummaryCards analytics={analytics} />
          <AbcAnalysisCard buckets={analytics.abc} />
          <AnalyticsConcentration
            categories={analytics.categoryConcentration}
            suppliers={analytics.supplierConcentration}
          />
          <ProductRankings
            topValueProducts={analytics.topValueProducts}
            topOutboundProducts={analytics.topOutboundProducts}
          />
          <DormantStockCard dormantStock={analytics.dormantStock} />
          <p className="text-xs text-muted-foreground">
            Showing {analytics.inventory.skuCount}{" "}
            {analytics.inventory.skuCount === 1 ? "SKU" : "SKUs"} over the last{" "}
            {analytics.windowDays} days. Movement metrics use UTC calendar days; dollar amounts and
            percentages are rounded to two decimals. Days of cover is omitted when no units went
            out in the window.
          </p>
        </>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>No inventory analytics yet</CardTitle>
            <CardDescription>
              Analytics are calculated from the product catalog and recorded stock movements. Add
              products or generate demo data to populate this page.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 py-10 text-center">
              <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
                <ChartColumn className="size-5" aria-hidden="true" />
              </span>
              <div className="space-y-1">
                <p className="font-medium">No products to analyse</p>
                <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                  Add a product with stock on hand and a unit price, or load the sample dataset
                  from the demo data tools.
                </p>
              </div>
              <div className="flex flex-wrap justify-center gap-2">
                <Link href="/products" className={buttonVariants({ size: "sm" })}>
                  View products
                </Link>
                <Link
                  href="/forecast/generate"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <FileSpreadsheet aria-hidden="true" />
                  Generate sample data
                </Link>
                <Link
                  href="/forecast/import"
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  <FileUp aria-hidden="true" />
                  Import a CSV
                </Link>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
