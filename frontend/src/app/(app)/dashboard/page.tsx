import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, ChartColumn } from "lucide-react";

import { CategoryStockChart, MovementTrendChart } from "@/components/dashboard/charts";
import { ForecastOverviewCard } from "@/components/dashboard/forecast-overview-card";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { LowStockTable } from "@/components/dashboard/low-stock-table";
import { RecentMovementsCard } from "@/components/dashboard/recent-movements-card";
import { DashboardTrendWindowSelector } from "@/components/dashboard/trend-window-selector";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ApiError } from "@/lib/api";
import type { DashboardSummary } from "@/lib/api-types";
import { requireSessionToken, requireUser } from "@/lib/auth";
import { getDashboardSummary, parseDashboardTrendDays } from "@/lib/dashboard";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage(props: PageProps<"/dashboard">) {
  const [user, token] = await Promise.all([requireUser(), requireSessionToken()]);
  const params = await props.searchParams;
  const trendDays = parseDashboardTrendDays(params.days);
  const firstName = user.fullName.split(/\s+/)[0] || user.username;

  let summary: DashboardSummary;
  try {
    summary = await getDashboardSummary(token, trendDays);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/login");
    }
    throw error;
  }

  const hasTrendActivity = summary.movementTrend.some(
    (point) => point.unitsIn + point.unitsOut + point.adjustmentUnits > 0,
  );
  const trendTotal = summary.movementTrend.reduce(
    (totals, point) => ({
      unitsIn: totals.unitsIn + point.unitsIn,
      unitsOut: totals.unitsOut + point.unitsOut,
      adjustmentUnits: totals.adjustmentUnits + point.adjustmentUnits,
    }),
    { unitsIn: 0, unitsOut: 0, adjustmentUnits: 0 },
  );
  const hasCategoryStock = summary.stockByCategory.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory dashboard"
        description={`Welcome back, ${firstName}. Live stock levels, valuation, low-stock alerts, and movement activity from the Spring Boot API.`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <DashboardTrendWindowSelector value={trendDays} />
            <Badge variant="outline">Live overview</Badge>
          </div>
        }
      />

      <KpiCards summary={summary} />

      <div className="grid gap-4 xl:grid-cols-[1.5fr_1fr]">
        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Stock movement trend</CardTitle>
            <CardDescription>
              Units moved per UTC day over the last {summary.trendDays} days. Adjustments count
              the absolute units changed.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {hasTrendActivity ? (
              <>
                <MovementTrendChart data={summary.movementTrend} days={summary.trendDays} />
                <p className="mt-3 text-xs text-muted-foreground">
                  Last {summary.trendDays} days: {trendTotal.unitsIn} units in,{" "}
                  {trendTotal.unitsOut} units out, {trendTotal.adjustmentUnits} units adjusted.
                </p>
              </>
            ) : (
              <div className="flex h-72 flex-col items-center justify-center gap-3 rounded-lg border border-dashed text-center">
                <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
                  <ChartColumn className="size-5" aria-hidden="true" />
                </span>
                <div className="space-y-1 px-4">
                  <p className="font-medium">No movements in the last {summary.trendDays} days</p>
                  <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                    Record stock in, stock out, or an adjustment to see daily activity here.
                  </p>
                </div>
                <Link href="/stock" className={buttonVariants({ variant: "outline", size: "sm" })}>
                  Record a movement
                </Link>
              </div>
            )}
          </CardContent>
          <CardFooter>
            <Link
              href="/stock"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
            >
              Open the movement ledger
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </CardFooter>
        </Card>

        <Card className="min-w-0">
          <CardHeader>
            <CardTitle>Stock by category</CardTitle>
            <CardDescription>
              Units currently on hand in each category that has products.
            </CardDescription>
          </CardHeader>
          <CardContent>
            {hasCategoryStock ? (
              <>
                <CategoryStockChart data={summary.stockByCategory} />
                <p className="mt-3 text-xs text-muted-foreground">
                  {summary.stockByCategory.length}{" "}
                  {summary.stockByCategory.length === 1 ? "category" : "categories"} holding{" "}
                  {summary.stockByCategory
                    .reduce((total, row) => total + row.unitsOnHand, 0)
                    .toLocaleString("en-US")}{" "}
                  units.
                </p>
              </>
            ) : (
              <div className="flex h-72 flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-4 text-center">
                <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
                  <ChartColumn className="size-5" aria-hidden="true" />
                </span>
                <div className="space-y-1">
                  <p className="font-medium">No category stock yet</p>
                  <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                    Products appear here once they are assigned to a category.
                  </p>
                </div>
                <Link href="/products" className={buttonVariants({ variant: "outline", size: "sm" })}>
                  View products
                </Link>
              </div>
            )}
          </CardContent>
          <CardFooter>
            <Link
              href="/categories"
              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
            >
              Manage categories
              <ArrowRight className="size-3.5" aria-hidden="true" />
            </Link>
          </CardFooter>
        </Card>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <LowStockTable summary={summary} />
        <RecentMovementsCard summary={summary} />
      </div>

      <ForecastOverviewCard token={token} />
    </div>
  );
}
