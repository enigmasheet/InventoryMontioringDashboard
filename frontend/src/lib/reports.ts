import "server-only";

import { apiRequest, ApiUnavailableError } from "@/lib/api";
import type { PageResponse, ReportJob, ReportType } from "@/lib/api-types";
import { API_URL } from "@/lib/env";

export interface ReportListParams {
  page?: number;
  size?: number;
}

/** Lists persisted report jobs newest first. */
export async function listReports(
  params: ReportListParams,
  token: string,
): Promise<PageResponse<ReportJob>> {
  const query = new URLSearchParams();
  if (params.page !== undefined) {
    query.set("page", String(params.page));
  }
  if (params.size !== undefined) {
    query.set("size", String(params.size));
  }
  const queryString = query.toString();
  return apiRequest<PageResponse<ReportJob>>(
    queryString ? `/api/reports?${queryString}` : "/api/reports",
    { token },
  );
}

/**
 * Queues a report job. The API persists it as PENDING, returns 202, and builds
 * the CSV on its bounded worker pool after this request has completed.
 */
export async function requestReport(type: ReportType, token: string): Promise<ReportJob> {
  return apiRequest<ReportJob>("/api/reports", {
    method: "POST",
    body: { type },
    token,
  });
}

export async function getReport(id: number, token: string): Promise<ReportJob> {
  return apiRequest<ReportJob>(`/api/reports/${id}`, { token });
}

/**
 * Opens the upstream CSV download for the Next.js route handler. Kept separate
 * from `apiRequest` because the response body is a file stream, not JSON; the
 * route handler maps upstream statuses to downloads or redirects.
 */
export async function openReportDownload(id: number, token: string): Promise<Response> {
  try {
    return await fetch(`${API_URL}/api/reports/${id}/download`, {
      method: "GET",
      headers: { Accept: "text/csv", Authorization: `Bearer ${token}` },
      cache: "no-store",
      redirect: "manual",
    });
  } catch (error) {
    throw new ApiUnavailableError("The inventory API is unavailable", { cause: error });
  }
}
