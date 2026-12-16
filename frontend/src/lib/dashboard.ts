import "server-only";

import { apiRequest } from "@/lib/api";
import type { DashboardSummary } from "@/lib/api-types";

/** Loads the aggregated dashboard read model for the signed-in session. */
export async function getDashboardSummary(token: string): Promise<DashboardSummary> {
  return apiRequest<DashboardSummary>("/api/dashboard/summary", { token });
}
