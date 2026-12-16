import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

import { ForecastExplorer } from "@/components/forecast/forecast-explorer";
import type { ProductForecast } from "@/lib/api-types";

const PRODUCTS: ProductForecast[] = [
  {
    productId: 11,
    sku: "BEV-001",
    name: "Sparkling Cola",
    category: "Beverages",
    supplier: "Acme Beverages",
    unitPrice: 1.2,
    averageMonthlyDemand: 420,
    model: "SEASONAL_TREND",
    historyMonths: 24,
    historyStart: "2023-01-01",
    historyEnd: "2024-12-01",
    forecastTotal: 1560,
    backtestMae: 18.4,
    backtestMape: 4.21,
    backtestHoldoutMonths: 3,
    history: [
      { period: "2023-01-01", demandQuantity: 400 },
      { period: "2024-12-01", demandQuantity: 440 },
    ],
    forecast: [
      { period: "2025-01-01", forecastQuantity: 130 },
      { period: "2025-02-01", forecastQuantity: 140 },
    ],
  },
  {
    productId: 22,
    sku: "SNK-001",
    name: "Sea Salt Chips",
    category: "Snacks",
    unitPrice: 2.1,
    averageMonthlyDemand: 260,
    model: "MOVING_AVERAGE",
    historyMonths: 14,
    historyStart: "2023-01-01",
    historyEnd: "2024-02-01",
    forecastTotal: 600,
    backtestMae: 5,
    backtestMape: null,
    backtestHoldoutMonths: 3,
    history: [
      { period: "2023-01-01", demandQuantity: 250 },
      { period: "2024-02-01", demandQuantity: 270 },
    ],
    forecast: [{ period: "2024-03-01", forecastQuantity: 50 }],
  },
];

describe("ForecastExplorer", () => {
  it("shows the first SKU's chart summary and monthly forecast table", () => {
    render(<ForecastExplorer products={PRODUCTS} />);

    expect(screen.getByLabelText("SKU")).toHaveValue("11");
    expect(screen.getByText("Sparkling Cola")).toBeInTheDocument();
    expect(screen.getByText("Seasonal + trend")).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: /line chart of monthly demand history and forecast for BEV-001/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("Avg monthly demand").nextElementSibling).toHaveTextContent(
      "420 units",
    );

    const table = screen.getByRole("table", {
      name: /forecast demand in units for each month for Sparkling Cola/i,
    });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(4);
    expect(rows[1]).toHaveTextContent("Jan 2025");
    expect(rows[1]).toHaveTextContent("130");
    expect(rows[2]).toHaveTextContent("Feb 2025");
    expect(rows[2]).toHaveTextContent("140");
    expect(rows[3]).toHaveTextContent("Total (2 months)");
    expect(rows[3]).toHaveTextContent("1,560");
  });

  it("switches chart details and monthly rows when another SKU is selected", async () => {
    const user = userEvent.setup();
    render(<ForecastExplorer products={PRODUCTS} />);

    await user.selectOptions(screen.getByLabelText("SKU"), "22");

    expect(screen.getByText("Sea Salt Chips")).toBeInTheDocument();
    expect(screen.getByText("Moving average")).toBeInTheDocument();
    expect(screen.queryByText("Seasonal + trend")).not.toBeInTheDocument();
    expect(screen.getByText("No supplier")).toBeInTheDocument();
    expect(
      screen.getByRole("img", {
        name: /line chart of monthly demand history and forecast for SNK-001/i,
      }),
    ).toBeInTheDocument();

    const table = screen.getByRole("table", {
      name: /forecast demand in units for each month for Sea Salt Chips/i,
    });
    const rows = within(table).getAllByRole("row");
    expect(rows).toHaveLength(3);
    expect(rows[1]).toHaveTextContent("Mar 2024");
    expect(rows[1]).toHaveTextContent("50");
    expect(rows[2]).toHaveTextContent("Total (1 month)");
    expect(rows[2]).toHaveTextContent("600");
  });

  it("renders quarterly periods and holdout metrics when the granularity is quarterly", () => {
    const quarterly: ProductForecast = {
      ...PRODUCTS[0],
      forecastTotal: 390,
      forecast: [
        { period: "2025-01-01", forecastQuantity: 260 },
        { period: "2025-04-01", forecastQuantity: 130 },
      ],
    };
    render(<ForecastExplorer products={[quarterly]} granularity="QUARTERLY" forecastMonths={6} />);

    expect(
      screen.getByRole("img", {
        name: /line chart of quarterly demand history and forecast for BEV-001/i,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText("MAPE 4.21%")).toBeInTheDocument();
    expect(screen.getByText("MAE 18.4 units · last 3 months")).toBeInTheDocument();
    const table = screen.getByRole("table", {
      name: /forecast demand in units for each quarter for Sparkling Cola/i,
    });
    const rows = within(table).getAllByRole("row");
    expect(rows[1]).toHaveTextContent("Q1 2025");
    expect(rows[1]).toHaveTextContent("260");
    expect(rows[2]).toHaveTextContent("Q2 2025");
    expect(rows[2]).toHaveTextContent("130");
    expect(rows[3]).toHaveTextContent("Total (2 quarters)");
  });

  it("shows MAPE n/a when held-out actual demand was zero", async () => {
    const user = userEvent.setup();
    render(<ForecastExplorer products={PRODUCTS} />);

    await user.selectOptions(screen.getByLabelText("SKU"), "22");

    expect(screen.getByText("MAPE n/a")).toBeInTheDocument();
  });
});
