/** @jest-environment node */

import { ApiError, ApiUnavailableError } from "@/lib/api";
import type { DemandForecastResponse, DemandImportSummary } from "@/lib/api-types";
import {
  importDemandCsv,
  importDemandCsvContent,
  getDemandForecast,
} from "@/lib/forecast";

const fetchMock = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  jest.restoreAllMocks();
});

function jsonResponse(body: unknown, status = 200, contentType = "application/json"): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": contentType },
  });
}

describe("forecast API helpers", () => {
  it("loads the forecast for the requested horizon with the bearer token", async () => {
    const payload: DemandForecastResponse = {
      forecastMonths: 12,
      granularity: "MONTHLY",
      products: [],
    };
    fetchMock.mockResolvedValue(jsonResponse(payload));

    const result = await getDemandForecast("jwt-token", 12);

    expect(result).toEqual(payload);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/forecast\?months=12&granularity=MONTHLY$/);
    expect(init?.method).toBe("GET");
    expect(init?.cache).toBe("no-store");
    const headers = init?.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(headers.get("Accept")).toBe("application/json");
  });

  it("requests the selected granularity and validates required response fields", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse({ forecastMonths: 6, granularity: "QUARTERLY", products: [] }),
    );

    await expect(getDemandForecast("jwt-token", 6, "QUARTERLY")).resolves.toEqual({
      forecastMonths: 6,
      granularity: "QUARTERLY",
      products: [],
    });
    expect(String(fetchMock.mock.calls[0][0])).toMatch(
      /\/api\/forecast\?months=6&granularity=QUARTERLY$/,
    );
  });

  it("rejects malformed forecast payloads with an upstream ApiError", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({
        forecastMonths: 12,
        granularity: "MONTHLY",
        products: [{ sku: "SKU-1", history: "not-an-array" }],
      }),
    );

    await expect(getDemandForecast("jwt-token")).rejects.toMatchObject({
      name: "ApiError",
      status: 502,
    });
  });

  it("uploads the CSV as multipart form data without overriding the boundary", async () => {
    const summary: DemandImportSummary = {
      productsImported: 1,
      productsCreated: 1,
      categoriesCreated: 1,
      suppliersCreated: 0,
      monthlyObservations: 12,
      periodStart: "2023-01-01",
      periodEnd: "2023-12-01",
      products: [
        {
          sku: "SKU-1",
          name: "Product",
          category: "Beverages",
          created: true,
          historyMonths: 12,
          totalDemand: 120,
          periodStart: "2023-01-01",
          periodEnd: "2023-12-01",
        },
      ],
      stockSkusSeeded: 1,
      stockMovementsCreated: 24,
      lowStockProducts: 0,
      outOfStockProducts: 0,
    };
    fetchMock.mockResolvedValue(jsonResponse(summary));
    const file = new File(["sku,date,demand_qty\n"], "demand.csv", { type: "text/csv" });

    const result = await importDemandCsv(file, "jwt-token");

    expect(result).toEqual(summary);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/forecast\/import$/);
    expect(init?.method).toBe("POST");
    const headers = init?.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(headers.get("Content-Type")).toBeNull();
    expect(init?.body).toBeInstanceOf(FormData);
    const uploaded = (init?.body as FormData).get("file");
    expect(uploaded).toBeInstanceOf(File);
    expect((uploaded as File).name).toBe("demand.csv");
  });

  it("preserves validation error details from a 400 problem response", async () => {
    const errors = { header: "Missing required column(s): demand_qty", "line 4": "sku is required" };
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          title: "Validation failed",
          status: 400,
          detail: "The CSV header is invalid",
          errors,
        },
        400,
        "application/problem+json",
      ),
    );

    const failure = importDemandCsv(new File(["x"], "bad.csv"), "jwt-token");

    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await failure.catch((error: ApiError) => {
      expect(error.status).toBe(400);
      expect(error.message).toBe("The CSV header is invalid");
      expect(error.problem?.errors).toEqual(errors);
    });
  });

  it("uploads generated CSV text as a multipart file with the requested filename", async () => {
    const summary: DemandImportSummary = {
      productsImported: 14,
      productsCreated: 0,
      categoriesCreated: 0,
      suppliersCreated: 0,
      monthlyObservations: 840,
      periodStart: "2022-01-01",
      periodEnd: "2026-12-01",
      products: [],
      stockSkusSeeded: 14,
      stockMovementsCreated: 1362,
      lowStockProducts: 2,
      outOfStockProducts: 1,
    };
    fetchMock.mockResolvedValue(jsonResponse(summary));

    const result = await importDemandCsvContent(
      "sku,date,demand_qty\nSKU-1,2023-01-01,10\n",
      "demand-history-2026-12.csv",
      "jwt-token",
    );

    expect(result).toEqual(summary);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/forecast\/import$/);
    expect(init?.method).toBe("POST");
    const headers = init?.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(headers.get("Content-Type")).toBeNull();
    const uploaded = (init?.body as FormData).get("file");
    expect(uploaded).toBeInstanceOf(File);
    expect((uploaded as File).name).toBe("demand-history-2026-12.csv");
    expect((uploaded as File).type).toBe("text/csv");
    expect(await (uploaded as File).text()).toBe("sku,date,demand_qty\nSKU-1,2023-01-01,10\n");
  });

  it("wraps network failures in ApiUnavailableError", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    await expect(getDemandForecast("jwt-token")).rejects.toBeInstanceOf(ApiUnavailableError);
  });
});
