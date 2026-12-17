const moneyFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const integerFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 0,
});

const decimalFormatter = new Intl.NumberFormat("en-US", {
  maximumFractionDigits: 2,
});

/** Formats an analytics monetary value with a stable locale and two decimals. */
export function formatAnalyticsMoney(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? moneyFormatter.format(value)
    : "—";
}

/** Formats a non-negative percentage share value to two decimal places. */
export function formatAnalyticsPercent(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? `${moneyFormatter.format(value)}%`
    : "—";
}

/** Formats a whole-unit count with stable grouping. */
export function formatAnalyticsInteger(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? integerFormatter.format(value)
    : "—";
}

/** Formats a unit count that may include fractional averages. */
export function formatAnalyticsUnits(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? decimalFormatter.format(value)
    : "—";
}

/** Formats days of cover; missing cover means no outbound units in the window. */
export function formatDaysOfCover(value: number | null | undefined): string {
  return typeof value === "number" && Number.isFinite(value)
    ? `${moneyFormatter.format(value)} ${value === 1 ? "day" : "days"}`
    : "No outbound in window";
}

/** Clamps a share to 0–100 for progress-bar widths. */
export function clampSharePercent(value: number): number {
  return Number.isFinite(value) ? Math.min(100, Math.max(0, value)) : 0;
}

/** Formats a signed quantity such as net movement change. */
export function formatSignedUnits(value: number): string {
  if (!Number.isFinite(value)) {
    return "—";
  }
  const formatted = integerFormatter.format(Math.abs(value));
  if (value > 0) {
    return `+${formatted}`;
  }
  if (value < 0) {
    return `-${formatted}`;
  }
  return "0";
}
