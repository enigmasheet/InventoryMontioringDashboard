/** @jest-environment node */

import {
  ANALYTICS_WINDOWS,
  DEFAULT_ANALYTICS_WINDOW,
  getInventoryAnalytics,
  parseAnalyticsWindow,
} from "@/lib/analytics";
import type { InventoryAnalytics } from "@/lib/api-types";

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

const ANALYTICS: InventoryAnalytics = {
  windowDays: 30,
  asOfDate: "2026-12-17",
  inventory: {
    skuCount: 1,
    unitsOnHand: 10,
    stockValue: 25,
    lowStockCount: 0,
    outOfStockCount: 0,
  },
  movement: {
    unitsIn: 5,
    unitsOut: 2,
    adjustmentUnits: 0,
    netChange: 3,
    averageDailyOutbound: 0.07,
    daysOfCover: 150,
  },
  abc: [{ classification: "A", skuCount: 1, unitsOnHand: 10, stockValue: 25, valueSharePercent: 100 }],
  dormantStock: { skuCount: 1, unitsOnHand: 10, stockValue: 25, topProducts: [] },
  topValueProducts: [],
  topOutboundProducts: [],
  categoryConcentration: [],
  supplierConcentration: [],
};

describe("analytics window parsing", () => {
  it("exposes the supported windows and defaults to 90 days", () => {
    expect(ANALYTICS_WINDOWS).toEqual([30, 90, 365]);
    expect(DEFAULT_ANALYTICS_WINDOW).toBe(90);
    expect(parseAnalyticsWindow(undefined)).toBe(90);
    expect(parseAnalyticsWindow("")).toBe(90);
  });

  it.each([
    ["30", 30],
    ["90", 90],
    ["365", 365],
    [" 30 ", 30],
    [["365", "30"], 365],
  ])("parses %p as %i", (input, expected) => {
    expect(parseAnalyticsWindow(input)).toBe(expected);
  });

  it.each(["7", "60", "abc", "30days", "Infinity"])(
    "falls back to 90 for unsupported value %p",
    (input) => {
      expect(parseAnalyticsWindow(input)).toBe(90);
    },
  );
});

describe("analytics API helper", () => {
  it("requests the selected window with the bearer token", async () => {
    fetchMock.mockResolvedValue(jsonResponse(ANALYTICS));

    const result = await getInventoryAnalytics("jwt-token", 30);

    expect(result).toEqual(ANALYTICS);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/analytics\/inventory\?window=30$/);
    expect(init?.method).toBe("GET");
    expect(init?.cache).toBe("no-store");
    const headers = init?.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(headers.get("Accept")).toBe("application/json");
  });

  it("defaults to the 90-day window when none is supplied", async () => {
    fetchMock.mockResolvedValue(jsonResponse(ANALYTICS));

    await getInventoryAnalytics("jwt-token");

    expect(String(fetchMock.mock.calls[0][0])).toMatch(
      /\/api\/analytics\/inventory\?window=90$/,
    );
  });
});
