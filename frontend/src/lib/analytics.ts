import "server-only";

import { apiRequest } from "@/lib/api";
import type { InventoryAnalytics } from "@/lib/api-types";

export const ANALYTICS_WINDOWS = [30, 90, 365] as const;

export type AnalyticsWindow = (typeof ANALYTICS_WINDOWS)[number];

export const DEFAULT_ANALYTICS_WINDOW: AnalyticsWindow = 90;

/**
 * Reads the analytics window from URL search params. Unsupported or repeated
 * values fall back to the default 90-day window so the page still renders.
 */
export function parseAnalyticsWindow(
  value: string | string[] | undefined,
): AnalyticsWindow {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim();
  if (raw === undefined || raw === "") {
    return DEFAULT_ANALYTICS_WINDOW;
  }
  const parsed = Number(raw);
  return (ANALYTICS_WINDOWS as readonly number[]).includes(parsed)
    ? (parsed as AnalyticsWindow)
    : DEFAULT_ANALYTICS_WINDOW;
}

/** Loads the inventory analytics read model for the signed-in session. */
export async function getInventoryAnalytics(
  token: string,
  window: AnalyticsWindow = DEFAULT_ANALYTICS_WINDOW,
): Promise<InventoryAnalytics> {
  const query = new URLSearchParams({ window: String(window) });
  return apiRequest<InventoryAnalytics>(`/api/analytics/inventory?${query.toString()}`, {
    token,
  });
}
