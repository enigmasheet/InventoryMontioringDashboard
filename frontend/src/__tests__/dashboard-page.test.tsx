jest.mock("next/navigation", () => ({
  redirect: jest.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
jest.mock("@/lib/auth", () => ({
  requireUser: jest.fn(),
  requireSessionToken: jest.fn(),
}));
jest.mock("@/lib/dashboard", () => {
  const actual =
    jest.requireActual<typeof import("@/lib/dashboard")>("@/lib/dashboard");
  return { ...actual, getDashboardSummary: jest.fn() };
});
jest.mock("@/components/dashboard/charts", () => ({
  CategoryStockChart: () => <div data-testid="category-chart" />,
  MovementTrendChart: ({ days }: { days?: number }) => (
    <div data-testid="trend-chart">{days}</div>
  ),
}));
jest.mock("@/components/dashboard/forecast-overview-card", () => ({
  ForecastOverviewCard: () => <div data-testid="forecast-overview" />,
}));
jest.mock("@/components/dashboard/kpi-cards", () => ({
  KpiCards: () => <div data-testid="kpis" />,
}));
jest.mock("@/components/dashboard/low-stock-table", () => ({
  LowStockTable: () => <div data-testid="low-stock" />,
}));
jest.mock("@/components/dashboard/recent-movements-card", () => ({
  RecentMovementsCard: () => <div data-testid="recent-movements" />,
}));

import { render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";

import DashboardPage from "@/app/(app)/dashboard/page";
import { DashboardTrendWindowSelector } from "@/components/dashboard/trend-window-selector";
import { ApiError } from "@/lib/api";
import type { DashboardSummary } from "@/lib/api-types";
import { requireSessionToken, requireUser } from "@/lib/auth";
import { getDashboardSummary } from "@/lib/dashboard";

const mockSummary = getDashboardSummary as jest.MockedFunction<typeof getDashboardSummary>;
const mockUser = requireUser as jest.MockedFunction<typeof requireUser>;
const mockToken = requireSessionToken as jest.MockedFunction<typeof requireSessionToken>;
const mockRedirect = redirect as jest.MockedFunction<typeof redirect>;

const SUMMARY: DashboardSummary = {
  totalProducts: 2,
  totalCategories: 1,
  totalSuppliers: 1,
  totalUnitsOnHand: 25,
  totalStockValue: 150,
  lowStockCount: 0,
  outOfStockCount: 0,
  totalMovements: 2,
  trendDays: 30,
  stockByCategory: [
    { categoryId: 1, categoryName: "Snacks", productCount: 2, unitsOnHand: 25, stockValue: 150 },
  ],
  movementTrend: [{ date: "2026-12-17", unitsIn: 5, unitsOut: 3, adjustmentUnits: 0 }],
  lowStockProducts: [],
  recentMovements: [],
};

beforeEach(() => {
  mockSummary.mockReset();
  mockUser.mockReset();
  mockUser.mockResolvedValue({
    id: 1,
    username: "admin",
    fullName: "Ada Admin",
    role: "ADMIN",
  });
  mockToken.mockReset();
  mockToken.mockResolvedValue("jwt-token");
  mockRedirect.mockReset();
  mockRedirect.mockImplementation(((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }) as never);
});

describe("DashboardPage trend window", () => {
  it("requests the days value from the URL and renders the matching selector", async () => {
    mockSummary.mockResolvedValue(SUMMARY);

    render(
      await DashboardPage({
        params: Promise.resolve({}),
        searchParams: Promise.resolve({ days: "30" }),
      }),
    );

    expect(mockSummary).toHaveBeenCalledWith("jwt-token", 30);
    expect(screen.getByRole("link", { name: "30d" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "7d" })).toHaveAttribute(
      "href",
      "/dashboard?days=7",
    );
    expect(screen.getByTestId("trend-chart")).toHaveTextContent("30");
    expect(screen.getByText(/over the last 30 days/i)).toBeInTheDocument();
    expect(screen.queryByText(/over the last 14 days/i)).not.toBeInTheDocument();
  });

  it("defaults to 14 days when the URL does not contain a supported window", async () => {
    mockSummary.mockResolvedValue({ ...SUMMARY, trendDays: 14 });

    render(
      await DashboardPage({
        params: Promise.resolve({}),
        searchParams: Promise.resolve({ days: "45" }),
      }),
    );

    expect(mockSummary).toHaveBeenCalledWith("jwt-token", 14);
    expect(screen.getByRole("link", { name: "14d" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("redirects to login when the dashboard API rejects the token", async () => {
    mockSummary.mockRejectedValue(new ApiError(401, "Unauthorized"));

    await expect(
      DashboardPage({ params: Promise.resolve({}), searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });
});

describe("DashboardTrendWindowSelector", () => {
  it("links each supported window and marks the active one", () => {
    render(<DashboardTrendWindowSelector value={90} />);

    expect(screen.getAllByRole("link").map((link) => link.getAttribute("href"))).toEqual([
      "/dashboard?days=7",
      "/dashboard?days=14",
      "/dashboard?days=30",
      "/dashboard?days=90",
    ]);
    expect(screen.getByRole("link", { name: "90d" })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("link", { name: "30d" })).not.toHaveAttribute("aria-current");
  });
});
