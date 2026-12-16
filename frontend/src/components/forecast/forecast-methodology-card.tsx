import { BookOpen } from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export function ForecastMethodologyCard() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-sky-600/10 text-sky-700 dark:text-sky-400">
            <BookOpen className="size-4" aria-hidden="true" />
          </span>
          Methodology and limitations
        </CardTitle>
        <CardDescription>
          How forecasts, reporting granularities, and holdout accuracy are produced so results can
          be interpreted responsibly.
        </CardDescription>
      </CardHeader>
      <CardContent className="grid gap-4 text-sm md:grid-cols-2">
        <section aria-labelledby="method-forecast-heading" className="space-y-1.5">
          <h3 id="method-forecast-heading" className="font-medium">
            Model and storage
          </h3>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            <li>
              Forecasts are computed on request from stored monthly demand history; predictions are
              never saved. Each SKU needs at least 12 consecutive months of history.
            </li>
            <li>
              SKUs with 24 or more monthly observations use seasonal decomposition (12 monthly
              indices) plus a linear trend regression. Shorter series use a recent 6-month moving
              average instead.
            </li>
            <li>
              Importing a SKU again replaces its earlier history, so model output changes with the
              imported data.
            </li>
          </ul>
        </section>
        <section aria-labelledby="method-granularity-heading" className="space-y-1.5">
          <h3 id="method-granularity-heading" className="font-medium">
            Reporting granularities
          </h3>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            <li>
              Monthly is the native forecast period. Quarterly and yearly views sum calendar
              months; training and forecasting still happen monthly.
            </li>
            <li>
              Weekly points are a derived view: each month&apos;s history and forecast are
              allocated to Monday-start ISO weeks by the number of overlapping days, using
              largest-remainder rounding so monthly totals are preserved. Weekly rows are not
              stored in the database.
            </li>
          </ul>
        </section>
        <section aria-labelledby="method-backtest-heading" className="space-y-1.5">
          <h3 id="method-backtest-heading" className="font-medium">
            Holdout backtest accuracy
          </h3>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            <li>
              The most recent 3 months of each SKU&apos;s history are held out, the same approach
              is re-run on the earlier months, and its predictions are compared with the held-out
              actual demand.
            </li>
            <li>
              MAE is mean absolute error in demand units; MAPE is mean absolute percentage error
              against held-out actuals, shown as n/a when those actuals are zero.
            </li>
            <li>
              This is a historical holdout check, not a guarantee of future accuracy or a
              prediction interval.
            </li>
          </ul>
        </section>
        <section aria-labelledby="method-limits-heading" className="space-y-1.5">
          <h3 id="method-limits-heading" className="font-medium">
            Limitations
          </h3>
          <ul className="list-disc space-y-1 pl-4 text-xs text-muted-foreground">
            <li>
              The model uses demand history only; promotions, pricing, weather, lead times, and
              supply constraints are not inputs.
            </li>
            <li>
              Twelve-month seasonal indices cannot capture longer cycles, and short histories fall
              back to a simple average.
            </li>
            <li>
              Quality depends on imported data completeness. Use these views as a planning aid
              alongside business judgment.
            </li>
          </ul>
        </section>
      </CardContent>
    </Card>
  );
}
