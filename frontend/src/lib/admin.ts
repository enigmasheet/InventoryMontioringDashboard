import "server-only";

import { apiRequest } from "@/lib/api";
import type { ResetSummaryResponse } from "@/lib/api-types";

/**
 * Clears every business table and restarts identity sequences. User accounts
 * are preserved so the current administrator session stays valid.
 */
export async function resetDemoData(token: string): Promise<ResetSummaryResponse> {
  return apiRequest<ResetSummaryResponse>("/api/admin/reset", { method: "POST", token });
}
