jest.mock("next/navigation", () => ({
  redirect: jest.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
jest.mock("@/lib/auth", () => ({ requireSessionToken: jest.fn() }));
jest.mock("@/lib/analytics", () => {
  const actual =
    jest.requireActual<typeof import("@/lib/analytics")>("@/lib/analytics");
  return { ...actual, getInventoryAnalytics: jest.fn() };
});
jest.mock("@/components/analytics/analytics-charts", () => ({
  AbcValueChart: () => <div data-testid="abc-chart" />,
}));

import { act, render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";

import { AnalyticsContent } from "@/app/(app)/analytics/analytics-content";
import AnalyticsPage from "@/app/(app)/analytics/page";
import { ApiError } from "@/lib/api";
import type { InventoryAnalytics } from "@/lib/api-types";
import { getInventoryAnalytics } from "@/lib/analytics";
import { requireSessionToken } from "@/lib/auth";

const mockAnalytics = getInventoryAnalytics as jest.MockedFunction<typeof getInventoryAnalytics>;
const mockToken = requireSessionToken as jest.MockedFunction<typeof requireSessionToken>;
const mockRedirect = redirect as jest.MockedFunction<typeof redirect>;

const ANALYTICS: InventoryAnalytics = {
  windowDays: 365,
  asOfDate: "2026-12-17",
  inventory: {
    skuCount: 3,
    unitsOnHand: 120,
    stockValue: 1234.5,
    lowStockCount: 1,
    outOfStockCount: 0,
  },
  movement: {
    unitsIn: 50,
    unitsOut: 80,
    adjustmentUnits: 4,
    netChange: -34,
    averageDailyOutbound: 0.22,
    daysOfCover: 547.5,
  },
  abc: [
    { classification: "A", skuCount: 1, unitsOnHand: 10, stockValue: 900, valueSharePercent: 72.92 },
    { classification: "B", skuCount: 0, unitsOnHand: 0, stockValue: 0, valueSharePercent: 0 },
    { classification: "C", skuCount: 2, unitsOnHand: 110, stockValue: 334.5, valueSharePercent: 27.08 },
  ],
  dormantStock: {
    skuCount: 1,
    unitsOnHand: 20,
    stockValue: 100,
    topProducts: [
      {
        productId: 9,
        sku: "SNK-009",
        name: "Dormant Chips",
        categoryName: "Snacks",
        supplierName: "Snack Supplier",
        quantityOnHand: 20,
        unitPrice: 5,
        stockValue: 100,
        valueSharePercent: 8.1,
      },
    ],
  },
  topValueProducts: [
    {
      productId: 1,
      sku: "BEV-001",
      name: "Sparkling Cola",
      categoryName: "Beverages",
      supplierName: "Beverage Supplier",
      quantityOnHand: 10,
      unitPrice: 90,
      stockValue: 900,
      valueSharePercent: 72.92,
    },
  ],
  topOutboundProducts: [
    {
      productId: 2,
      sku: "SNK-002",
      name: "Chips 100 g",
      categoryName: "Snacks",
      quantityOnHand: 30,
      unitsIn: 10,
      unitsOut: 80,
      netChange: -70,
      daysOfCover: 136.88,
    },
  ],
  categoryConcentration: [
    {
      categoryId: 1,
      categoryName: "Beverages",
      skuCount: 1,
      unitsOnHand: 10,
      stockValue: 900,
      valueSharePercent: 72.92,
    },
  ],
  supplierConcentration: [
    {
      supplierName: "Unassigned",
      skuCount: 1,
      unitsOnHand: 15,
      stockValue: 150,
      valueSharePercent: 12.15,
    },
  ],
};

beforeEach(() => {
  mockAnalytics.mockReset();
  mockToken.mockReset();
  mockToken.mockResolvedValue("jwt-token");
  mockRedirect.mockReset();
  mockRedirect.mockImplementation(((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }) as never);
});

describe("AnalyticsPage shell", () => {
  it("renders the static shell immediately with Insights tabs, actions, and a skeleton", async () => {
    const pendingParams = new Promise<Record<string, string | string[] | undefined>>(() => {});
    await act(async () => {
      render(<AnalyticsPage searchParams={pendingParams} />);
    });

    expect(screen.getByRole("heading", { name: "Inventory health" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Inventory health" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Demand forecast" })).toHaveAttribute(
      "href",
      "/forecast",
    );
    expect(screen.getByRole("link", { name: /import csv/i })).toHaveAttribute(
      "href",
      "/forecast/import",
    );
    expect(screen.getByRole("link", { name: /generate demo data/i })).toHaveAttribute(
      "href",
      "/forecast/generate",
    );
    expect(screen.getByTestId("analytics-skeleton")).toBeInTheDocument();
    expect(mockAnalytics).not.toHaveBeenCalled();
    expect(mockToken).not.toHaveBeenCalled();
  });
});

describe("AnalyticsContent", () => {
  it("requests the window from the URL and renders all analytics sections", async () => {
    mockAnalytics.mockResolvedValue(ANALYTICS);

    render(
      await AnalyticsContent({
        searchParams: Promise.resolve({ window: "365" }),
      }),
    );

    expect(mockAnalytics).toHaveBeenCalledWith("jwt-token", 365);
    expect(screen.getByRole("link", { name: "365 days" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "30 days" })).toHaveAttribute(
      "href",
      "/analytics?window=30",
    );
    expect(screen.getByText("As of 2026-12-17 UTC")).toBeInTheDocument();
    expect(screen.getByTestId("abc-chart")).toBeInTheDocument();
    expect(screen.getByText("ABC value analysis")).toBeInTheDocument();
    expect(screen.getAllByText("Category concentration").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Supplier concentration").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Top products by stock value").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Top outbound products").length).toBeGreaterThan(0);
    expect(screen.getAllByText("Dormant stock").length).toBeGreaterThan(0);
    expect(screen.getByText("Unassigned")).toBeInTheDocument();
    expect(screen.getByText("547.50 days")).toBeInTheDocument();
  });

  it("defaults to the 90-day window for a missing or unsupported value", async () => {
    mockAnalytics.mockResolvedValue({
      ...ANALYTICS,
      windowDays: 90,
    });

    render(
      await AnalyticsContent({
        searchParams: Promise.resolve({ window: "60" }),
      }),
    );

    expect(mockAnalytics).toHaveBeenCalledWith("jwt-token", 90);
    expect(screen.getByRole("link", { name: "90 days" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("renders an empty state when the catalog has no products", async () => {
    mockAnalytics.mockResolvedValue({
      ...ANALYTICS,
      windowDays: 30,
      inventory: {
        skuCount: 0,
        unitsOnHand: 0,
        stockValue: 0,
        lowStockCount: 0,
        outOfStockCount: 0,
      },
      abc: [],
      dormantStock: { skuCount: 0, unitsOnHand: 0, stockValue: 0, topProducts: [] },
      topValueProducts: [],
      topOutboundProducts: [],
      categoryConcentration: [],
      supplierConcentration: [],
    });

    render(
      await AnalyticsContent({
        searchParams: Promise.resolve({ window: "30" }),
      }),
    );

    expect(screen.getByText("No inventory analytics yet")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View products" })).toHaveAttribute(
      "href",
      "/products",
    );
    expect(screen.getByRole("link", { name: "Generate sample data" })).toHaveAttribute(
      "href",
      "/forecast/generate",
    );
    expect(screen.getByRole("link", { name: "Import a CSV" })).toHaveAttribute(
      "href",
      "/forecast/import",
    );
    expect(screen.queryByText("ABC value analysis")).not.toBeInTheDocument();
  });

  it("redirects to login when the analytics API rejects the token", async () => {
    mockAnalytics.mockRejectedValue(new ApiError(401, "Unauthorized"));

    await expect(
      AnalyticsContent({ searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });
});
