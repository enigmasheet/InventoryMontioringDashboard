import "server-only";

import { apiRequest } from "@/lib/api";
import type { DashboardSummary } from "@/lib/api-types";

export const DASHBOARD_TREND_DAYS = [7, 14, 30, 90] as const;

export type DashboardTrendDays = (typeof DASHBOARD_TREND_DAYS)[number];

export const DEFAULT_DASHBOARD_TREND_DAYS: DashboardTrendDays = 14;

/**
 * Reads the trend window from URL search params. Unsupported or repeated
 * values fall back to the 14-day default so the dashboard always renders.
 */
export function parseDashboardTrendDays(
  value: string | string[] | undefined,
): DashboardTrendDays {
  const raw = (Array.isArray(value) ? value[0] : value)?.trim();
  if (raw === undefined || raw === "") {
    return DEFAULT_DASHBOARD_TREND_DAYS;
  }
  const parsed = Number(raw);
  return (DASHBOARD_TREND_DAYS as readonly number[]).includes(parsed)
    ? (parsed as DashboardTrendDays)
    : DEFAULT_DASHBOARD_TREND_DAYS;
}

/** Loads the aggregated dashboard read model for the signed-in session. */
export async function getDashboardSummary(
  token: string,
  days: DashboardTrendDays = DEFAULT_DASHBOARD_TREND_DAYS,
): Promise<DashboardSummary> {
  const query = new URLSearchParams({ days: String(days) });
  return apiRequest<DashboardSummary>(`/api/dashboard/summary?${query.toString()}`, { token });
}
