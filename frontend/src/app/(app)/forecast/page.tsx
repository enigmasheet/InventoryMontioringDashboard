import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { FileSpreadsheet, FileUp, TrendingUp } from "lucide-react";

import { ForecastExplorer } from "@/components/forecast/forecast-explorer";
import { ForecastExportButton } from "@/components/forecast/forecast-export-button";
import { ForecastGranularitySelector } from "@/components/forecast/forecast-granularity-selector";
import { ForecastInsights } from "@/components/forecast/forecast-insights";
import { ForecastMethodologyCard } from "@/components/forecast/forecast-methodology-card";
import { PageHeader } from "@/components/layout/page-header";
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

export const metadata: Metadata = {
  title: "Demand forecast",
};

const FORECAST_HORIZON_MONTHS = 12;

interface ForecastPageProps {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function ForecastPage({ searchParams }: ForecastPageProps) {
  const params = await searchParams;
  const granularity = parseForecastGranularity(params.granularity);
  const [token] = await Promise.all([requireSessionToken()]);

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
      <PageHeader
        title="Demand forecast"
        description={`Review the next ${forecast.forecastMonths} months of forecast demand across ${granularityAdjective(granularity)} periods. Forecasts are computed on request from stored monthly history and are never saved as predictions.`}
        actions={
          <Badge variant="outline">
            <TrendingUp aria-hidden="true" />
            {forecast.products.length} {productWord} · {forecast.forecastMonths}-month horizon
          </Badge>
        }
      />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <ForecastGranularitySelector value={granularity} />
        <div className="flex flex-wrap items-center gap-2">
          <Link href="/forecast/import" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <FileUp aria-hidden="true" />
            Import CSV
          </Link>
          <Link href="/forecast/generate" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <FileSpreadsheet aria-hidden="true" />
            Generate demo data
          </Link>
          {hasProducts && <ForecastExportButton forecast={forecast} />}
        </div>
      </div>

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
                One row per SKU with stored demand history, aggregated into{" "}
                {granularityAdjective(granularity)} periods. Totals cover the next{" "}
                {forecast.forecastMonths} months ({forecast.forecastMonths >= granularityMonths(granularity) ? `${periodNoun(granularity, Math.ceil(forecast.forecastMonths / granularityMonths(granularity)))}` : ""}).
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
            Showing {forecast.products.length} {productWord} over {forecast.forecastMonths}{" "}
            months reported as {forecast.forecastMonths === 1 ? "" : ""}
            {forecast.products[0]?.forecast.length ?? 0} {periodWord} per SKU.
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
                  nine-SKU sample dataset. Rows are validated before any data is saved, and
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

function granularityMonths(granularity: "WEEKLY" | "MONTHLY" | "QUARTERLY" | "YEARLY"): number {
  switch (granularity) {
    case "QUARTERLY":
      return 3;
    case "YEARLY":
      return 12;
    case "WEEKLY":
    case "MONTHLY":
    default:
      return 1;
  }
}
