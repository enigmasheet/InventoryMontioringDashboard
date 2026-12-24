import Link from "next/link";
import { redirect } from "next/navigation";
import { FileSpreadsheet, FileUp, TrendingUp } from "lucide-react";

import { ForecastExplorer } from "@/components/forecast/forecast-explorer";
import { ForecastExportButton } from "@/components/forecast/forecast-export-button";
import { ForecastGranularitySelector } from "@/components/forecast/forecast-granularity-selector";
import { ForecastInsights } from "@/components/forecast/forecast-insights";
import { ForecastMethodologyCard } from "@/components/forecast/forecast-methodology-card";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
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
import { requireSessionToken } from "@/lib/auth";
import { getDemandForecast } from "@/lib/forecast";
import {
  formatForecastPeriod,
  formatMetric,
  formatPeriodRange,
  formatUnits,
  granularityAdjective,
  modelLabel,
  parseForecastGranularity,
  periodNoun,
} from "@/lib/forecast-format";

const FORECAST_HORIZON_MONTHS = 12;

export type ForecastSearchParams = Promise<Record<string, string | string[] | undefined>>;

interface ForecastContentProps {
  searchParams: ForecastSearchParams;
}

/** Deterministic placeholder matching the forecast controls and charts. */
export function ForecastSkeleton() {
  return (
    <div
      className="space-y-6"
      aria-busy="true"
      aria-live="polite"
      data-testid="forecast-skeleton"
    >
      <span className="sr-only">Loading demand forecast…</span>
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Skeleton className="h-9 w-64 rounded-lg" />
        <Skeleton className="h-8 w-44 rounded-md" />
      </div>
      <div className="grid gap-4 md:grid-cols-3">
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </div>
      <Skeleton className="h-72 w-full rounded-xl" />
      <Skeleton className="h-64 w-full rounded-xl" />
    </div>
  );
}

/**
 * Streamed forecast data region. Reading searchParams, verifying the session,
 * and calling Spring Boot all happen inside this component so the surrounding
 * page shell can prerender instantly.
 */
export async function ForecastContent({ searchParams }: ForecastContentProps) {
  const params = await searchParams;
  const granularity = parseForecastGranularity(params.granularity);
  const token = await requireSessionToken();

  let forecast;
  try {
    forecast = await getDemandForecast(token, FORECAST_HORIZON_MONTHS, granularity);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/login");
    }
    throw error;
  }

  const hasProducts = forecast.products.length > 0;
  const productWord = forecast.products.length === 1 ? "SKU" : "SKUs";
  const periodWord = periodNoun(granularity, forecast.forecastMonths);

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <ForecastGranularitySelector value={granularity} />
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="outline">
            <TrendingUp aria-hidden="true" />
            {forecast.products.length} {productWord} · {forecast.forecastMonths}-month horizon
          </Badge>
          {hasProducts && <ForecastExportButton forecast={forecast} />}
        </div>
      </div>

      <p className="text-sm text-muted-foreground">
        Review the next {forecast.forecastMonths} months across{" "}
        {granularityAdjective(granularity)} periods. Forecasts are computed on request from
        stored monthly history and are never saved as predictions.
      </p>

      {hasProducts ? (
        <>
          <ForecastInsights forecast={forecast} />

          <ForecastExplorer
            products={forecast.products}
            granularity={granularity}
            forecastMonths={forecast.forecastMonths}
          />

          <Card>
            <CardHeader>
              <CardTitle>Forecast summary by SKU</CardTitle>
              <CardDescription>
                One row per SKU with stored demand history. Totals cover the next{" "}
                {forecast.forecastMonths} months, reported as{" "}
                {granularityAdjective(granularity)} periods. Seasonal + trend uses 12-month
                seasonal indices plus linear regression; series shorter than 24 months use a recent
                6-month moving average instead.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              <div className="overflow-x-auto border-t">
                <table className="w-full min-w-[58rem] text-sm">
                  <caption className="sr-only">
                    Demand forecast summary for every SKU with stored history
                  </caption>
                  <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
                    <tr>
                      <th scope="col" className="px-4 py-2.5 font-medium">
                        SKU / product
                      </th>
                      <th scope="col" className="px-4 py-2.5 font-medium">
                        Category
                      </th>
                      <th scope="col" className="px-4 py-2.5 font-medium">
                        Model
                      </th>
                      <th scope="col" className="px-4 py-2.5 font-medium">
                        History
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-right font-medium">
                        Avg monthly
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-right font-medium">
                        Forecast total
                      </th>
                      <th scope="col" className="px-4 py-2.5 text-right font-medium">
                        Holdout accuracy
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {forecast.products.map((product) => (
                      <tr key={product.productId}>
                        <th scope="row" className="px-4 py-3 text-left font-normal">
                          <span className="block font-mono text-xs text-muted-foreground">
                            {product.sku}
                          </span>
                          <span className="block font-medium">{product.name}</span>
                        </th>
                        <td className="px-4 py-3 text-muted-foreground">
                          <span className="block">{product.category}</span>
                          {product.supplier && (
                            <span className="block text-xs">{product.supplier}</span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant="secondary">{modelLabel(product.model)}</Badge>
                        </td>
                        <td className="px-4 py-3 text-xs text-muted-foreground">
                          <span className="block text-sm text-foreground">
                            {product.historyMonths}{" "}
                            {product.historyMonths === 1 ? "month" : "months"}
                          </span>
                          <span className="block">
                            {formatPeriodRange(
                              product.historyStart,
                              product.historyEnd,
                              granularity,
                            )}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right tabular-nums">
                          {formatUnits(product.averageMonthlyDemand)}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <span className="block font-medium tabular-nums">
                            {formatUnits(product.forecastTotal)}
                          </span>
                          {product.forecast[0] && (
                            <span className="block text-xs text-muted-foreground">
                              from {formatForecastPeriod(product.forecast[0].period, granularity)}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right text-xs text-muted-foreground">
                          <span className="block text-sm text-foreground tabular-nums">
                            {product.backtestMape === null
                              ? "MAPE n/a"
                              : `MAPE ${formatMetric(product.backtestMape)}%`}
                          </span>
                          <span className="block">
                            MAE {formatMetric(product.backtestMae)} units · last{" "}
                            {product.backtestHoldoutMonths} months
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <ForecastMethodologyCard />

          <p className="text-xs text-muted-foreground">
            Showing {forecast.products.length} {productWord} over {forecast.forecastMonths} months
            reported as {forecast.products[0]?.forecast.length ?? 0} {periodWord} per SKU.
            {granularity === "WEEKLY" &&
              " Weekly points are a derived day-weighted allocation of stored monthly history and forecast."}
          </p>
        </>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>No demand history yet</CardTitle>
            <CardDescription>
              Import a CSV with at least 12 consecutive months per SKU, or generate sample data, to
              see forecasts here.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <Alert>
              <TrendingUp aria-hidden="true" />
              <AlertTitle>Forecasts appear after the first import</AlertTitle>
              <AlertDescription className="space-y-3">
                <p>
                  Upload your own SKU-level monthly demand history or start with the repeatable
                  fourteen-SKU sample dataset. Rows are validated before any data is saved, and
                  importing the same SKU again replaces its earlier monthly history.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Link href="/forecast/import" className={buttonVariants({ size: "sm" })}>
                    <FileUp aria-hidden="true" />
                    Import a CSV
                  </Link>
                  <Link
                    href="/forecast/generate"
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    <FileSpreadsheet aria-hidden="true" />
                    Generate sample data
                  </Link>
                  <a
                    href="/sample-demand-history.csv"
                    download
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Download the sample CSV
                  </a>
                </div>
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
