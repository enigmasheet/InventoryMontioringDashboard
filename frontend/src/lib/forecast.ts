import "server-only";

import { apiRequest } from "@/lib/api";
import type { DemandForecastResponse, DemandImportSummary } from "@/lib/api-types";

/** Loads the stored demand history forecast for every SKU with history. */
export async function getDemandForecast(
  token: string,
  months = 12,
): Promise<DemandForecastResponse> {
  return apiRequest<DemandForecastResponse>(`/api/forecast?months=${months}`, { token });
}

/**
 * Uploads a demand history CSV to Spring Boot. The file is streamed from the
 * Server Action to the API while the JWT stays on the Next.js server.
 */
export async function importDemandCsv(
  file: File,
  token: string,
): Promise<DemandImportSummary> {
  const formData = new FormData();
  formData.set("file", file, file.name || "demand-history.csv");
  return apiRequest<DemandImportSummary>("/api/forecast/import", {
    method: "POST",
    formData,
    token,
  });
}

/**
 * Uploads generated CSV text directly to the import endpoint without a browser
 * download and re-upload round trip.
 */
export async function importDemandCsvContent(
  content: string,
  filename: string,
  token: string,
): Promise<DemandImportSummary> {
  const formData = new FormData();
  formData.set("file", new Blob([content], { type: "text/csv" }), filename);
  return apiRequest<DemandImportSummary>("/api/forecast/import", {
    method: "POST",
    formData,
    token,
  });
}
