const timestampFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
  timeZone: "UTC",
  timeZoneName: "short",
});

/**
 * Formats an ISO-8601 timestamp identically on the server and in the browser.
 * A fixed locale and UTC timezone avoid hydration mismatches.
 */
export function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return "—";
  }
  return timestampFormatter.format(date);
}

const priceFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Formats a unit price with a fixed locale so server and browser markup match. */
export function formatPrice(value: number): string {
  return Number.isFinite(value) ? priceFormatter.format(value) : "—";
}
