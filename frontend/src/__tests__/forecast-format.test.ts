import type { ProductForecast } from "@/lib/api-types";
import {
  buildForecastChartData,
  filterForecastHistory,
  formatForecastPeriod,
  formatMetric,
  formatMonth,
  formatPeriodRange,
  formatUnits,
  modelLabel,
  parseForecastGranularity,
} from "@/lib/forecast-format";

function product(overrides: Partial<ProductForecast> = {}): ProductForecast {
  return {
    productId: 1,
    sku: "SKU-1",
    name: "Cola",
    category: "Beverages",
    unitPrice: 1.5,
    averageMonthlyDemand: 15,
    model: "SEASONAL_TREND",
    historyMonths: 2,
    historyStart: "2023-01-01",
    historyEnd: "2023-02-01",
    forecastTotal: 45,
    backtestMae: 2.5,
    backtestMape: 12.34,
    backtestHoldoutMonths: 3,
    history: [
      { period: "2023-01-01", demandQuantity: 10 },
      { period: "2023-02-01", demandQuantity: 20 },
    ],
    forecast: [
      { period: "2023-03-01", forecastQuantity: 25 },
      { period: "2023-04-01", forecastQuantity: 20 },
    ],
    ...overrides,
  };
}

describe("forecast formatting helpers", () => {
  it("formats first-of-month ISO dates without timezone drift", () => {
    expect(formatMonth("2023-01-01")).toBe("Jan 2023");
    expect(formatMonth("2026-12-01")).toBe("Dec 2026");
    expect(formatMonth("not-a-date")).toBe("not-a-date");
    expect(formatPeriodRange("2023-01-01", "2023-12-01")).toBe("Jan 2023 – Dec 2023");
  });

  it("formats units and model labels for display", () => {
    expect(formatUnits(1560)).toBe("1,560");
    expect(formatUnits(Number.NaN)).toBe("—");
    expect(modelLabel("SEASONAL_TREND")).toBe("Seasonal + trend");
    expect(modelLabel("MOVING_AVERAGE")).toBe("Moving average");
  });

  it("connects forecast to the last actual point in the chart series", () => {
    const points = buildForecastChartData(product());

    expect(points).toEqual([
      { period: "2023-01-01", label: "Jan 2023", history: 10, forecast: null },
      { period: "2023-02-01", label: "Feb 2023", history: 20, forecast: 20 },
      { period: "2023-03-01", label: "Mar 2023", history: null, forecast: 25 },
      { period: "2023-04-01", label: "Apr 2023", history: null, forecast: 20 },
    ]);
  });

  it("leaves history points without a forecast connector when there is no forecast", () => {
    const points = buildForecastChartData(product({ forecast: [], forecastTotal: 0 }));

    expect(points).toHaveLength(2);
    expect(points.every((point) => point.forecast === null)).toBe(true);
  });

  it("parses granularity from URL values case-insensitively with a monthly fallback", () => {
    expect(parseForecastGranularity("quarterly")).toBe("QUARTERLY");
    expect(parseForecastGranularity(["weekly"])).toBe("WEEKLY");
    expect(parseForecastGranularity("YEARLY")).toBe("YEARLY");
    expect(parseForecastGranularity(undefined)).toBe("MONTHLY");
    expect(parseForecastGranularity("DAILY")).toBe("MONTHLY");
  });

  it("formats periods for each reporting granularity", () => {
    expect(formatForecastPeriod("2025-01-01", "MONTHLY")).toBe("Jan 2025");
    expect(formatForecastPeriod("2025-01-01", "QUARTERLY")).toBe("Q1 2025");
    expect(formatForecastPeriod("2025-04-01", "QUARTERLY")).toBe("Q2 2025");
    expect(formatForecastPeriod("2025-01-01", "YEARLY")).toBe("2025");
    expect(formatForecastPeriod("2024-12-30", "WEEKLY")).toBe("Week of 30 Dec 2024");
    expect(formatPeriodRange("2025-01-01", "2025-04-01", "QUARTERLY")).toBe(
      "Q1 2025 – Q2 2025",
    );
  });

  it("formats metric values and falls back for non-finite numbers", () => {
    expect(formatMetric(12.346)).toBe("12.35");
    expect(formatMetric(Number.NaN)).toBe("—");
  });

  it("filters displayed history by the selected month window", () => {
    const long = product({
      historyEnd: "2024-12-01",
      history: [
        { period: "2024-01-01", demandQuantity: 10 },
        { period: "2024-06-01", demandQuantity: 20 },
        { period: "2024-07-01", demandQuantity: 30 },
        { period: "2024-12-01", demandQuantity: 40 },
      ],
    });

    expect(filterForecastHistory(long, "all").map((point) => point.period)).toEqual([
      "2024-01-01",
      "2024-06-01",
      "2024-07-01",
      "2024-12-01",
    ]);
    expect(filterForecastHistory(long, 6).map((point) => point.period)).toEqual([
      "2024-07-01",
      "2024-12-01",
    ]);
  });
});
