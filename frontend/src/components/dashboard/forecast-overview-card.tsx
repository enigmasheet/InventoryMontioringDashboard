import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, TrendingUp } from "lucide-react";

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
import { getDemandForecast } from "@/lib/forecast";
import { formatForecastPeriod, formatUnits } from "@/lib/forecast-format";

interface ForecastOverviewCardProps {
  token: string;
}

const TOP_SKU_LIMIT = 3;

/**
 * Compact dashboard summary of the 12-month forecast. Kept independent from
 * the rest of the dashboard so a forecast failure never blocks core metrics.
 */
export async function ForecastOverviewCard({ token }: ForecastOverviewCardProps) {
  let forecast;
  try {
    forecast = await getDemandForecast(token, 12, "MONTHLY");
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/login");
    }
    return (
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <span className="grid size-7 place-items-center rounded-lg bg-sky-600/10 text-sky-700 dark:text-sky-400">
              <TrendingUp className="size-4" aria-hidden="true" />
            </span>
            Demand forecast
          </CardTitle>
          <CardDescription>Next 12 months based on stored monthly demand history.</CardDescription>
        </CardHeader>
        <CardContent>
          <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            Forecast data is temporarily unavailable. Core inventory metrics above are unaffected.
          </p>
        </CardContent>
        <CardFooter>
          <Link href="/forecast" className={buttonVariants({ variant: "outline", size: "sm" })}>
            Open forecast explorer
            <ArrowRight aria-hidden="true" />
          </Link>
        </CardFooter>
      </Card>
    );
  }

  const products = forecast.products;
  const totalForecast = products.reduce((total, product) => total + product.forecastTotal, 0);
  const topProducts = [...products]
    .sort((left, right) => right.forecastTotal - left.forecastTotal)
    .slice(0, TOP_SKU_LIMIT);

  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1">
            <CardTitle className="flex items-center gap-2">
              <span className="grid size-7 place-items-center rounded-lg bg-sky-600/10 text-sky-700 dark:text-sky-400">
                <TrendingUp className="size-4" aria-hidden="true" />
              </span>
              Demand forecast
            </CardTitle>
            <CardDescription>
              Next 12 months across {products.length} {products.length === 1 ? "SKU" : "SKUs"} with
              stored monthly demand history.
            </CardDescription>
          </div>
          {products.length > 0 && (
            <Badge variant="outline">
              {formatUnits(totalForecast)} units forecast
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent>
        {products.length === 0 ? (
          <div className="space-y-3 rounded-lg border border-dashed px-4 py-6 text-center">
            <p className="text-sm font-medium">No forecast data yet</p>
            <p className="mx-auto max-w-md text-xs text-muted-foreground">
              Import a demand history CSV or generate sample data to see the next 12 months of
              forecast demand here.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <caption className="sr-only">
                Top {TOP_SKU_LIMIT} SKUs by forecast demand for the next 12 months
              </caption>
              <thead className="text-left text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    SKU
                  </th>
                  <th scope="col" className="py-2 pr-3 font-medium">
                    Product
                  </th>
                  <th scope="col" className="py-2 text-right font-medium">
                    12-month forecast
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {topProducts.map((product) => (
                  <tr key={product.productId}>
                    <th scope="row" className="py-2 pr-3 text-left font-mono text-xs font-normal text-muted-foreground">
                      {product.sku}
                    </th>
                    <td className="py-2 pr-3 font-medium">{product.name}</td>
                    <td className="py-2 text-right tabular-nums">
                      <span className="block font-medium">{formatUnits(product.forecastTotal)}</span>
                      {product.forecast[0] && (
                        <span className="block text-xs text-muted-foreground">
                          from {formatForecastPeriod(product.forecast[0].period, "MONTHLY")}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
      <CardFooter className="flex flex-wrap gap-2">
        <Link href="/forecast" className={buttonVariants({ variant: "outline", size: "sm" })}>
          {products.length === 0 ? "Open forecast" : "Open forecast explorer"}
          <ArrowRight aria-hidden="true" />
        </Link>
        {products.length === 0 && (
          <>
            <Link href="/forecast/import" className={buttonVariants({ variant: "ghost", size: "sm" })}>
              Import CSV
            </Link>
            <Link
              href="/forecast/generate"
              className={buttonVariants({ variant: "ghost", size: "sm" })}
            >
              Generate demo data
            </Link>
          </>
        )}
      </CardFooter>
    </Card>
  );
}
