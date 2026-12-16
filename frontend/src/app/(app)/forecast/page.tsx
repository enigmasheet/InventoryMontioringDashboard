import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { TrendingUp } from "lucide-react";

import { DemandImportForm } from "@/components/forecast/demand-import-form";
import { DemoDataPanel } from "@/components/forecast/demo-data-panel";
import { ForecastExplorer } from "@/components/forecast/forecast-explorer";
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
import type { DemandForecastResponse } from "@/lib/api-types";
import { requireSessionToken, requireUser } from "@/lib/auth";
import { getDemandForecast } from "@/lib/forecast";
import { formatMonth, formatPeriodRange, formatUnits, modelLabel } from "@/lib/forecast-format";

export const metadata: Metadata = {
  title: "Demand forecast",
};

const FORECAST_HORIZON_MONTHS = 12;

export default async function ForecastPage() {
  const [user, token] = await Promise.all([requireUser(), requireSessionToken()]);

  let forecast: DemandForecastResponse;
  try {
    forecast = await getDemandForecast(token, FORECAST_HORIZON_MONTHS);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/login");
    }
    throw error;
  }

  const hasProducts = forecast.products.length > 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Demand forecast"
        description="Upload SKU-level demand history and review the next 12 months of forecast demand. Each forecast is computed on request from stored monthly history and is never saved as a prediction."
        actions={
          <Badge variant="outline">
            <TrendingUp aria-hidden="true" />
            {forecast.products.length} {forecast.products.length === 1 ? "SKU" : "SKUs"} ·{" "}
            {forecast.forecastMonths}-month horizon
          </Badge>
        }
      />

      <DemandImportForm />

      <DemoDataPanel canReset={user.role === "ADMIN"} />

      {hasProducts ? (
        <>
          <ForecastExplorer products={forecast.products} />

          <Card>
            <CardHeader>
              <CardTitle>Forecast summary by SKU</CardTitle>
              <CardDescription>
                One row per SKU with stored demand history. Totals cover the next{" "}
                {forecast.forecastMonths} months. Seasonal + trend uses 12-month seasonal indices
                plus linear regression; series shorter than 24 months use a recent 6-month moving
                average instead.
              </CardDescription>
            </CardHeader>
            <CardContent className="px-0">
              <div className="overflow-x-auto border-t">
                <table className="w-full min-w-[52rem] text-sm">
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
                            {product.historyMonths} {product.historyMonths === 1 ? "month" : "months"}
                          </span>
                          <span className="block">
                            {formatPeriodRange(product.historyStart, product.historyEnd)}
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
                              from {formatMonth(product.forecast[0].period)}
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle>No demand history yet</CardTitle>
            <CardDescription>
              Import a CSV with at least 12 consecutive months per SKU to see forecasts here.
            </CardDescription>
          </CardHeader>
          <CardContent>
            <Alert>
              <TrendingUp aria-hidden="true" />
              <AlertTitle>Forecasts appear after the first import</AlertTitle>
              <AlertDescription className="space-y-3">
                <p>
                  Use the upload form above, or start from the sample file with 9 SKUs across 3
                  categories and 60 months of monthly history. Rows are validated before any data is saved, and
                  importing the same SKU again replaces its earlier monthly history.
                </p>
                <a
                  href="/sample-demand-history.csv"
                  download
                  className={buttonVariants({ variant: "outline", size: "sm" })}
                >
                  Download the sample CSV
                </a>
              </AlertDescription>
            </Alert>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
