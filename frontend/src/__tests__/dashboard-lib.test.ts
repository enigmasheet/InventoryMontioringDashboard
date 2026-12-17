/** @jest-environment node */

import type { DashboardSummary } from "@/lib/api-types";
import {
  DASHBOARD_TREND_DAYS,
  DEFAULT_DASHBOARD_TREND_DAYS,
  getDashboardSummary,
  parseDashboardTrendDays,
} from "@/lib/dashboard";

const fetchMock = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  jest.restoreAllMocks();
});

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

const SUMMARY: DashboardSummary = {
  totalProducts: 0,
  totalCategories: 0,
  totalSuppliers: 0,
  totalUnitsOnHand: 0,
  totalStockValue: 0,
  lowStockCount: 0,
  outOfStockCount: 0,
  totalMovements: 0,
  trendDays: 14,
  stockByCategory: [],
  movementTrend: [],
  lowStockProducts: [],
  recentMovements: [],
};

describe("dashboard trend window parsing", () => {
  it("exposes the supported windows and defaults to 14 days", () => {
    expect(DASHBOARD_TREND_DAYS).toEqual([7, 14, 30, 90]);
    expect(DEFAULT_DASHBOARD_TREND_DAYS).toBe(14);
    expect(parseDashboardTrendDays(undefined)).toBe(14);
    expect(parseDashboardTrendDays("")).toBe(14);
  });

  it.each([
    ["7", 7],
    ["14", 14],
    ["30", 30],
    ["90", 90],
    [" 30 ", 30],
    [["90", "7"], 90],
  ])("parses %p as %i", (input, expected) => {
    expect(parseDashboardTrendDays(input)).toBe(expected);
  });

  it.each(["1", "15", "abc", "14days", "Infinity"])(
    "falls back to 14 for unsupported value %p",
    (input) => {
      expect(parseDashboardTrendDays(input)).toBe(14);
    },
  );
});

describe("dashboard API helper", () => {
  it("requests the default 14-day trend window with the bearer token", async () => {
    fetchMock.mockResolvedValue(jsonResponse(SUMMARY));

    const result = await getDashboardSummary("jwt-token");

    expect(result).toEqual(SUMMARY);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/dashboard\/summary\?days=14$/);
    expect(init?.method).toBe("GET");
    expect(init?.cache).toBe("no-store");
    const headers = init?.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer jwt-token");
  });

  it("requests the explicit trend window", async () => {
    fetchMock.mockResolvedValue(jsonResponse(SUMMARY));

    await getDashboardSummary("jwt-token", 90);

    expect(String(fetchMock.mock.calls[0][0])).toMatch(
      /\/api\/dashboard\/summary\?days=90$/,
    );
  });
});
