jest.mock("next/navigation", () => ({
  redirect: jest.fn((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }),
}));
jest.mock("@/lib/auth", () => ({
  requireSessionToken: jest.fn(),
  requireUser: jest.fn(),
}));
jest.mock("@/lib/forecast", () => ({ getDemandForecast: jest.fn() }));
jest.mock("@/components/forecast/forecast-explorer", () => ({
  ForecastExplorer: (props: { granularity: string; forecastMonths: number }) => (
    <div data-testid="explorer">
      {props.granularity}-{props.forecastMonths}
    </div>
  ),
}));
jest.mock("@/components/forecast/forecast-export-button", () => ({
  ForecastExportButton: () => <button type="button">Export CSV</button>,
}));
jest.mock("@/components/forecast/forecast-insights", () => ({
  ForecastInsights: () => <div data-testid="insights" />,
}));
jest.mock("@/components/forecast/forecast-methodology-card", () => ({
  ForecastMethodologyCard: () => <div data-testid="methodology" />,
}));
jest.mock("@/components/forecast/demand-import-form", () => ({
  DemandImportForm: () => <div data-testid="import-form" />,
}));
jest.mock("@/components/forecast/demand-csv-generator-panel", () => ({
  DemandCsvGeneratorPanel: () => <div data-testid="generator-panel" />,
}));
jest.mock("@/components/forecast/demo-reset-panel", () => ({
  DemoResetPanel: (props: { canReset: boolean }) => (
    <div data-testid="reset-panel">{String(props.canReset)}</div>
  ),
}));

import { act, render, screen } from "@testing-library/react";
import { redirect } from "next/navigation";

import { ForecastContent } from "@/app/(app)/forecast/forecast-content";
import ForecastGeneratePage from "@/app/(app)/forecast/generate/page";
import ForecastImportPage from "@/app/(app)/forecast/import/page";
import ForecastPage from "@/app/(app)/forecast/page";
import { ApiError } from "@/lib/api";
import type { DemandForecastResponse, ProductForecast } from "@/lib/api-types";
import { requireSessionToken, requireUser } from "@/lib/auth";
import { getDemandForecast } from "@/lib/forecast";

const mockForecast = getDemandForecast as jest.MockedFunction<typeof getDemandForecast>;
const mockToken = requireSessionToken as jest.MockedFunction<typeof requireSessionToken>;
const mockUser = requireUser as jest.MockedFunction<typeof requireUser>;
const mockRedirect = redirect as jest.MockedFunction<typeof redirect>;

const PRODUCT: ProductForecast = {
  productId: 1,
  sku: "BEV-001",
  name: "Sparkling Cola",
  category: "Beverages",
  unitPrice: 1.2,
  averageMonthlyDemand: 420,
  model: "SEASONAL_TREND",
  historyMonths: 24,
  historyStart: "2023-01-01",
  historyEnd: "2024-12-01",
  forecastTotal: 390,
  backtestMae: 18.4,
  backtestMape: 4.21,
  backtestHoldoutMonths: 3,
  history: [
    { period: "2023-01-01", demandQuantity: 400 },
    { period: "2024-12-01", demandQuantity: 440 },
  ],
  forecast: [
    { period: "2025-01-01", forecastQuantity: 260 },
    { period: "2025-04-01", forecastQuantity: 130 },
  ],
};

const QUARTERLY_FORECAST: DemandForecastResponse = {
  forecastMonths: 6,
  granularity: "QUARTERLY",
  products: [PRODUCT],
};

beforeEach(() => {
  mockForecast.mockReset();
  mockToken.mockReset();
  mockToken.mockResolvedValue("jwt-token");
  mockUser.mockReset();
  mockRedirect.mockReset();
  mockRedirect.mockImplementation(((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }) as never);
});

describe("ForecastPage shell", () => {
  it("renders the static shell immediately with tabs, actions, and a skeleton", async () => {
    const pendingParams = new Promise<Record<string, string | string[] | undefined>>(() => {});
    await act(async () => {
      render(<ForecastPage searchParams={pendingParams} />);
    });

    expect(screen.getByRole("heading", { name: "Demand forecast" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Inventory health" })).toHaveAttribute(
      "href",
      "/analytics",
    );
    expect(screen.getByRole("link", { name: "Demand forecast" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: /import csv/i })).toHaveAttribute(
      "href",
      "/forecast/import",
    );
    expect(screen.getByRole("link", { name: /generate demo data/i })).toHaveAttribute(
      "href",
      "/forecast/generate",
    );
    expect(screen.getByTestId("forecast-skeleton")).toBeInTheDocument();
    expect(mockForecast).not.toHaveBeenCalled();
    expect(mockToken).not.toHaveBeenCalled();
  });
});

describe("ForecastContent", () => {
  it("requests the granularity from the URL and renders the quarterly explorer and summary", async () => {
    mockForecast.mockResolvedValue(QUARTERLY_FORECAST);

    render(
      await ForecastContent({
        searchParams: Promise.resolve({ granularity: "quarterly" }),
      }),
    );

    expect(mockForecast).toHaveBeenCalledWith("jwt-token", 12, "QUARTERLY");
    expect(screen.getByTestId("explorer")).toHaveTextContent("QUARTERLY-6");
    expect(screen.getByTestId("insights")).toBeInTheDocument();
    expect(screen.getByTestId("methodology")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Export CSV" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Quarterly" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(screen.getByRole("link", { name: "Weekly" })).toHaveAttribute(
      "href",
      "/forecast?granularity=WEEKLY",
    );
    expect(screen.getByText(/from Q1 2025/)).toBeInTheDocument();
    expect(screen.getByText("MAPE 4.21%")).toBeInTheDocument();
  });

  it("renders an empty state linking to import and generate pages when there is no history", async () => {
    mockForecast.mockResolvedValue({ forecastMonths: 12, granularity: "MONTHLY", products: [] });

    render(
      await ForecastContent({
        searchParams: Promise.resolve({ granularity: "weekly" }),
      }),
    );

    expect(mockForecast).toHaveBeenCalledWith("jwt-token", 12, "WEEKLY");
    expect(screen.getByText("No demand history yet")).toBeInTheDocument();
    expect(screen.queryByTestId("explorer")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Export CSV" })).not.toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /import a csv/i })[0]).toHaveAttribute(
      "href",
      "/forecast/import",
    );
    expect(screen.getAllByRole("link", { name: /generate sample data/i })[0]).toHaveAttribute(
      "href",
      "/forecast/generate",
    );
  });

  it("redirects to login when the forecast API rejects the token", async () => {
    mockForecast.mockRejectedValue(new ApiError(401, "Unauthorized"));

    await expect(
      ForecastContent({ searchParams: Promise.resolve({}) }),
    ).rejects.toThrow("NEXT_REDIRECT:/login");
    expect(mockRedirect).toHaveBeenCalledWith("/login");
  });
});

describe("ForecastImportPage", () => {
  it("renders the import form with links back to the forecast and generator", () => {
    render(<ForecastImportPage />);

    expect(screen.getByTestId("import-form")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /back to forecast/i })).toHaveAttribute(
      "href",
      "/forecast",
    );
    expect(screen.getByRole("link", { name: /generate sample data/i })).toHaveAttribute(
      "href",
      "/forecast/generate",
    );
    expect(screen.getByRole("link", { name: /download the sample csv/i })).toHaveAttribute(
      "href",
      "/sample-demand-history.csv",
    );
  });
});

describe("ForecastGeneratePage", () => {
  it("renders the generator and reset panels for administrators", async () => {
    mockUser.mockResolvedValue({
      id: 1,
      username: "admin",
      fullName: "Admin User",
      role: "ADMIN",
    });

    render(await ForecastGeneratePage());

    expect(screen.getByTestId("generator-panel")).toBeInTheDocument();
    expect(screen.getByTestId("reset-panel")).toHaveTextContent("true");
    expect(screen.getByRole("link", { name: /back to forecast/i })).toHaveAttribute(
      "href",
      "/forecast",
    );
  });

  it("hides reset capability from non-admin users", async () => {
    mockUser.mockResolvedValue({
      id: 2,
      username: "staff",
      fullName: "Staff User",
      role: "STAFF",
    });

    render(await ForecastGeneratePage());

    expect(screen.getByTestId("reset-panel")).toHaveTextContent("false");
  });
});
