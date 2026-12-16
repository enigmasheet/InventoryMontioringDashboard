import type {
  DemandHistoryPoint,
  ForecastGranularity,
  ForecastModel,
  ProductForecast,
} from "@/lib/api-types";

const monthFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const dayFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "UTC",
});

const numberFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const metricFormatter = new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 });

export const FORECAST_GRANULARITIES: readonly ForecastGranularity[] = [
  "WEEKLY",
  "MONTHLY",
  "QUARTERLY",
  "YEARLY",
];

export const DEFAULT_FORECAST_GRANULARITY: ForecastGranularity = "MONTHLY";

export function isForecastGranularity(value: unknown): value is ForecastGranularity {
  return typeof value === "string" && (FORECAST_GRANULARITIES as readonly string[]).includes(value);
}

/** Reads a granularity from URL search params, falling back to monthly. */
export function parseForecastGranularity(
  value: string | string[] | undefined,
): ForecastGranularity {
  const candidate = Array.isArray(value) ? value[0] : value;
  const normalized = candidate?.trim().toUpperCase();
  return isForecastGranularity(normalized) ? normalized : DEFAULT_FORECAST_GRANULARITY;
}

interface GranularityMeta {
  label: string;
  adjective: string;
  singular: string;
  plural: string;
  columnLabel: string;
}

const GRANULARITY_META: Record<ForecastGranularity, GranularityMeta> = {
  WEEKLY: {
    label: "Weekly",
    adjective: "weekly",
    singular: "week",
    plural: "weeks",
    columnLabel: "Week starting",
  },
  MONTHLY: {
    label: "Monthly",
    adjective: "monthly",
    singular: "month",
    plural: "months",
    columnLabel: "Month",
  },
  QUARTERLY: {
    label: "Quarterly",
    adjective: "quarterly",
    singular: "quarter",
    plural: "quarters",
    columnLabel: "Quarter",
  },
  YEARLY: {
    label: "Yearly",
    adjective: "yearly",
    singular: "year",
    plural: "years",
    columnLabel: "Year",
  },
};

export function granularityLabel(granularity: ForecastGranularity): string {
  return GRANULARITY_META[granularity].label;
}

export function granularityAdjective(granularity: ForecastGranularity): string {
  return GRANULARITY_META[granularity].adjective;
}

export function periodNoun(
  granularity: ForecastGranularity,
  count: number,
): string {
  return count === 1
    ? GRANULARITY_META[granularity].singular
    : GRANULARITY_META[granularity].plural;
}

export function periodColumnLabel(granularity: ForecastGranularity): string {
  return GRANULARITY_META[granularity].columnLabel;
}

/** Formats a first-of-month ISO date as `Jan 2026` without timezone drift. */
export function formatMonth(isoPeriod: string): string {
  const date = new Date(`${isoPeriod}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? isoPeriod : monthFormatter.format(date);
}

/** Formats a forecast period according to its reporting granularity. */
export function formatForecastPeriod(
  isoPeriod: string,
  granularity: ForecastGranularity = "MONTHLY",
): string {
  const date = new Date(`${isoPeriod}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) {
    return isoPeriod;
  }
  switch (granularity) {
    case "WEEKLY":
      return `Week of ${dayFormatter.format(date)}`;
    case "QUARTERLY":
      return `Q${Math.floor(date.getUTCMonth() / 3) + 1} ${date.getUTCFullYear()}`;
    case "YEARLY":
      return String(date.getUTCFullYear());
    case "MONTHLY":
    default:
      return monthFormatter.format(date);
  }
}

/** Formats a whole unit count with a fixed locale for stable SSR markup. */
export function formatUnits(value: number): string {
  return Number.isFinite(value) ? numberFormatter.format(value) : "—";
}

/** Formats backtest metrics with up to two decimal places. */
export function formatMetric(value: number): string {
  return Number.isFinite(value) ? metricFormatter.format(value) : "—";
}

export function formatPeriodRange(
  start: string,
  end: string,
  granularity: ForecastGranularity = "MONTHLY",
): string {
  return `${formatForecastPeriod(start, granularity)} – ${formatForecastPeriod(end, granularity)}`;
}

export function modelLabel(model: ForecastModel): string {
  return model === "SEASONAL_TREND" ? "Seasonal + trend" : "Moving average";
}

export type HistoryWindowMonths = 6 | 12 | 24 | "all";

export const HISTORY_WINDOW_OPTIONS: readonly {
  value: HistoryWindowMonths;
  label: string;
}[] = [
  { value: 6, label: "Last 6 months" },
  { value: 12, label: "Last 12 months" },
  { value: 24, label: "Last 24 months" },
  { value: "all", label: "All available history" },
];

function historyWindowCutoff(historyEnd: string, months: number): string {
  const end = new Date(`${historyEnd}T00:00:00Z`);
  if (Number.isNaN(end.getTime())) {
    return historyEnd;
  }
  const cutoff = new Date(
    Date.UTC(end.getUTCFullYear(), end.getUTCMonth() - (months - 1), end.getUTCDate()),
  );
  return cutoff.toISOString().slice(0, 10);
}

/** Limits displayed history to the most recent N months (display only). */
export function filterForecastHistory(
  product: ProductForecast,
  window: HistoryWindowMonths,
): DemandHistoryPoint[] {
  if (window === "all") {
    return product.history;
  }
  const cutoff = historyWindowCutoff(product.historyEnd, window);
  return product.history.filter((point) => point.period >= cutoff);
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
export function buildForecastChartData(
  product: ProductForecast,
  options: {
    granularity?: ForecastGranularity;
    history?: DemandHistoryPoint[];
  } = {},
): ForecastChartPoint[] {
  const granularity = options.granularity ?? "MONTHLY";
  const historyPoints = options.history ?? product.history;
  const points: ForecastChartPoint[] = historyPoints.map((point) => ({
    period: point.period,
    label: formatForecastPeriod(point.period, granularity),
    history: point.demandQuantity,
    forecast: null,
  }));
  if (points.length > 0 && product.forecast.length > 0) {
    points[points.length - 1].forecast = historyPoints[historyPoints.length - 1].demandQuantity;
  }
  for (const point of product.forecast) {
    points.push({
      period: point.period,
      label: formatForecastPeriod(point.period, granularity),
      history: null,
      forecast: point.forecastQuantity,
    });
  }
  return points;
}
