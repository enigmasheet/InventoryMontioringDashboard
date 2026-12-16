import type { ForecastModel, ProductForecast } from "@/lib/api-types";

const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Formats a first-of-month ISO date as `Jan 2026` without timezone drift. */
export function formatMonth(isoPeriod: string): string {
  const date = new Date(`${isoPeriod}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? isoPeriod : monthFormatter.format(date);
}

/** Formats a whole unit count with a fixed locale for stable SSR markup. */
export function formatUnits(value: number): string {
  return Number.isFinite(value) ? numberFormatter.format(value) : "—";
}

export function formatPeriodRange(start: string, end: string): string {
  return `${formatMonth(start)} – ${formatMonth(end)}`;
}

export function modelLabel(model: ForecastModel): string {
  return model === "SEASONAL_TREND" ? "Seasonal + trend" : "Moving average";
}

export interface ForecastChartPoint {
  period: string;
  label: string;
  history: number | null;
  forecast: number | null;
}

/**
 * Joins history and forecast into one chart series. The last history point
 * carries the forecast value too so the dashed forecast line connects to the
 * observed series without a visual gap.
 */
export function buildForecastChartData(product: ProductForecast): ForecastChartPoint[] {
  const points: ForecastChartPoint[] = product.history.map((point) => ({
    period: point.period,
    label: formatMonth(point.period),
    history: point.demandQuantity,
    forecast: null,
  }));
  if (points.length > 0 && product.forecast.length > 0) {
    points[points.length - 1].forecast = product.history[product.history.length - 1].demandQuantity;
  }
  for (const point of product.forecast) {
    points.push({
      period: point.period,
      label: formatMonth(point.period),
      history: null,
      forecast: point.forecastQuantity,
    });
  }
  return points;
}
