import { Lightbulb } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DemandForecastResponse } from "@/lib/api-types";
import { formatMetric, formatUnits } from "@/lib/forecast-format";

interface ForecastInsightsProps {
  forecast: DemandForecastResponse;
}

/** Deterministic, client-readable takeaways derived from the forecast response. */
export function ForecastInsights({ forecast }: ForecastInsightsProps) {
  const products = forecast.products;
  if (products.length === 0) {
    return null;
  }

  const totalForecast = products.reduce((total, product) => total + product.forecastTotal, 0);
  const topProduct = products.reduce((top, product) =>
    product.forecastTotal > top.forecastTotal ? product : top,
  );
  const topShare = totalForecast > 0 ? (topProduct.forecastTotal / totalForecast) * 100 : 0;
  const seasonalCount = products.filter((product) => product.model === "SEASONAL_TREND").length;
  const movingCount = products.length - seasonalCount;
  const mapeValues = products
    .map((product) => product.backtestMape)
    .filter((mape): mape is number => mape !== null);
  const averageMape =
    mapeValues.length > 0
      ? mapeValues.reduce((total, mape) => total + mape, 0) / mapeValues.length
      : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-amber-600/10 text-amber-700 dark:text-amber-400">
            <Lightbulb className="size-4" aria-hidden="true" />
          </span>
          Quick insights
        </CardTitle>
        <CardDescription>
          Summaries calculated from the current forecast response across all SKUs.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="grid gap-3 text-sm md:grid-cols-3">
          <li className="rounded-lg border bg-muted/30 p-3">
            <p className="text-xs text-muted-foreground">Largest forecast</p>
            <p className="mt-0.5 font-medium">
              <span className="font-mono">{topProduct.sku}</span> — {topProduct.name}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {formatUnits(topProduct.forecastTotal)} units ({formatMetric(topShare)}% of{" "}
              {formatUnits(totalForecast)} total units)
            </p>
          </li>
          <li className="rounded-lg border bg-muted/30 p-3">
            <p className="text-xs text-muted-foreground">Model mix</p>
            <p className="mt-0.5 font-medium">
              {seasonalCount} seasonal + trend · {movingCount} moving average
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              Across {products.length} {products.length === 1 ? "SKU" : "SKUs"} with stored history
            </p>
          </li>
          <li className="rounded-lg border bg-muted/30 p-3">
            <p className="text-xs text-muted-foreground">Holdout backtest</p>
            <p className="mt-0.5 font-medium">
              {averageMape === null
                ? "MAPE n/a"
                : `Average MAPE ${formatMetric(averageMape)}%`}
            </p>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {mapeValues.length === 0
                ? "Held-out actual demand was zero for every SKU"
                : `Across ${mapeValues.length} ${mapeValues.length === 1 ? "SKU" : "SKUs"} with non-zero held-out demand`}
            </p>
          </li>
        </ul>
      </CardContent>
    </Card>
  );
}
