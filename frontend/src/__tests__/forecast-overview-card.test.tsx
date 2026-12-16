import { render, screen, within } from "@testing-library/react";

jest.mock("next/navigation", () => ({
  redirect: jest.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
jest.mock("@/lib/forecast", () => ({ getDemandForecast: jest.fn() }));

import { redirect } from "next/navigation";

import { ForecastOverviewCard } from "@/components/dashboard/forecast-overview-card";
import { ApiError } from "@/lib/api";
import type { ProductForecast } from "@/lib/api-types";
import { getDemandForecast } from "@/lib/forecast";

const mockForecast = getDemandForecast as jest.MockedFunction<typeof getDemandForecast>;
const mockRedirect = redirect as jest.MockedFunction<typeof redirect>;

function product(overrides: Partial<ProductForecast> & { productId: number; sku: string }): ProductForecast {
  return {
    name: `Product ${overrides.sku}`,
    category: "Beverages",
    unitPrice: 1,
    averageMonthlyDemand: 100,
    model: "SEASONAL_TREND",
    historyMonths: 12,
    historyStart: "2024-01-01",
    historyEnd: "2024-12-01",
    forecastTotal: 100,
    backtestMae: 1,
    backtestMape: 2,
    backtestHoldoutMonths: 3,
    history: [{ period: "2024-12-01", demandQuantity: 100 }],
    forecast: [{ period: "2025-01-01", forecastQuantity: 100 }],
    ...overrides,
  };
}

const PRODUCTS: ProductForecast[] = [
  product({ productId: 1, sku: "SKU-1", name: "Low", forecastTotal: 100, forecast: [{ period: "2025-01-01", forecastQuantity: 100 }] }),
  product({ productId: 2, sku: "SKU-2", name: "Top", forecastTotal: 900, forecast: [{ period: "2025-01-01", forecastQuantity: 900 }] }),
  product({ productId: 3, sku: "SKU-3", name: "Second", forecastTotal: 600, forecast: [{ period: "2025-01-01", forecastQuantity: 600 }] }),
  product({ productId: 4, sku: "SKU-4", name: "Third", forecastTotal: 400, forecast: [{ period: "2025-01-01", forecastQuantity: 400 }] }),
];

beforeEach(() => {
  mockForecast.mockReset();
  mockRedirect.mockReset();
  mockRedirect.mockImplementation(((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }) as never);
});

describe("ForecastOverviewCard", () => {
  it("summarizes total forecast demand and the top three SKUs", async () => {
    mockForecast.mockResolvedValue({ forecastMonths: 12, granularity: "MONTHLY", products: PRODUCTS });

    render(await ForecastOverviewCard({ token: "jwt-token" }));

    expect(mockForecast).toHaveBeenCalledWith("jwt-token", 12, "MONTHLY");
    expect(screen.getByText("2,000 units forecast")).toBeInTheDocument();
    expect(screen.getByText(/across 4 SKUs/i)).toBeInTheDocument();
    const table = screen.getByRole("table", { name: /top 3 SKUs/i });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(4);
    expect(rows[1]).toHaveTextContent("Top");
    expect(rows[2]).toHaveTextContent("Second");
    expect(rows[3]).toHaveTextContent("Third");
    expect(within(table).queryByText("Low")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open forecast explorer/i })).toHaveAttribute(
      "href",
      "/forecast",
    );
  });

  it("renders an empty state with import and generate links when there is no history", async () => {
    mockForecast.mockResolvedValue({ forecastMonths: 12, granularity: "MONTHLY", products: [] });

    render(await ForecastOverviewCard({ token: "jwt-token" }));

    expect(screen.getByText("No forecast data yet")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: /import csv/i })).toHaveAttribute(
      "href",
      "/forecast/import",
    );
    expect(screen.getByRole("link", { name: /generate demo data/i })).toHaveAttribute(
      "href",
      "/forecast/generate",
    );
  });

  it("degrades to an unavailable message when the forecast API fails", async () => {
    mockForecast.mockRejectedValue(new ApiError(500, "Internal error"));

    render(await ForecastOverviewCard({ token: "jwt-token" }));

    expect(screen.getByText(/forecast data is temporarily unavailable/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /open forecast explorer/i })).toHaveAttribute(
      "href",
      "/forecast",
    );
  });

  it("redirects to login when the session token is rejected", async () => {
    mockForecast.mockRejectedValue(new ApiError(401, "Unauthorized"));

    await expect(ForecastOverviewCard({ token: "expired" })).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );
    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });
});
