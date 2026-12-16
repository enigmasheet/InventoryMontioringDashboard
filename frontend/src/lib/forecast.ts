import "server-only";

import { ApiError, apiRequest, isRecord } from "@/lib/api";
import type {
  DemandForecastPoint,
  DemandForecastResponse,
  DemandHistoryPoint,
  DemandImportSummary,
  ForecastGranularity,
  ForecastModel,
  ProductForecast,
} from "@/lib/api-types";
import { isForecastGranularity } from "@/lib/forecast-format";

function unexpectedForecast(): ApiError {
  return new ApiError(502, "The inventory API returned an unexpected forecast response.");
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function isForecastModel(value: unknown): value is ForecastModel {
  return value === "SEASONAL_TREND" || value === "MOVING_AVERAGE";
}

function parseHistoryPoint(value: unknown): DemandHistoryPoint {
  if (
    !isRecord(value) ||
    typeof value.period !== "string" ||
    !isFiniteNumber(value.demandQuantity)
  ) {
    throw unexpectedForecast();
  }
  return { period: value.period, demandQuantity: value.demandQuantity };
}

function parseForecastPoint(value: unknown): DemandForecastPoint {
  if (
    !isRecord(value) ||
    typeof value.period !== "string" ||
    !isFiniteNumber(value.forecastQuantity)
  ) {
    throw unexpectedForecast();
  }
  return { period: value.period, forecastQuantity: value.forecastQuantity };
}

function parseProductForecast(value: unknown): ProductForecast {
  if (!isRecord(value)) {
    throw unexpectedForecast();
  }
  const {
    productId,
    sku,
    name,
    category,
    supplier,
    unitPrice,
    averageMonthlyDemand,
    model,
    historyMonths,
    historyStart,
    historyEnd,
    forecastTotal,
    backtestMae,
    backtestMape,
    backtestHoldoutMonths,
    history,
    forecast,
  } = value;
  if (
    !isFiniteNumber(productId) ||
    typeof sku !== "string" ||
    typeof name !== "string" ||
    typeof category !== "string" ||
    (supplier !== undefined && supplier !== null && typeof supplier !== "string") ||
    !isFiniteNumber(unitPrice) ||
    !isFiniteNumber(averageMonthlyDemand) ||
    !isForecastModel(model) ||
    !isFiniteNumber(historyMonths) ||
    typeof historyStart !== "string" ||
    typeof historyEnd !== "string" ||
    !isFiniteNumber(forecastTotal) ||
    !isFiniteNumber(backtestMae) ||
    !(backtestMape === null || isFiniteNumber(backtestMape)) ||
    !isFiniteNumber(backtestHoldoutMonths) ||
    !Array.isArray(history) ||
    !Array.isArray(forecast)
  ) {
    throw unexpectedForecast();
  }
  return {
    productId,
    sku,
    name,
    category,
    ...(typeof supplier === "string" ? { supplier } : {}),
    unitPrice,
    averageMonthlyDemand,
    model,
    historyMonths,
    historyStart,
    historyEnd,
    forecastTotal,
    backtestMae,
    backtestMape,
    backtestHoldoutMonths,
    history: history.map(parseHistoryPoint),
    forecast: forecast.map(parseForecastPoint),
  };
}

/** Validates the forecast response shape before the UI reads its fields. */
export function parseDemandForecast(payload: unknown): DemandForecastResponse {
  if (
    !isRecord(payload) ||
    !isFiniteNumber(payload.forecastMonths) ||
    !isForecastGranularity(payload.granularity) ||
    !Array.isArray(payload.products)
  ) {
    throw unexpectedForecast();
  }
  return {
    forecastMonths: payload.forecastMonths,
    granularity: payload.granularity as ForecastGranularity,
    products: payload.products.map(parseProductForecast),
  };
}

/** Loads stored history and its on-request forecast for every SKU with history. */
export async function getDemandForecast(
  token: string,
  months = 12,
  granularity: ForecastGranularity = "MONTHLY",
): Promise<DemandForecastResponse> {
  const query = new URLSearchParams({ months: String(months), granularity });
  const payload = await apiRequest<unknown>(`/api/forecast?${query.toString()}`, { token });
  return parseDemandForecast(payload);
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
