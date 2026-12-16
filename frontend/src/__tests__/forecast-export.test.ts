/** @jest-environment node */

import type { DemandForecastResponse } from "@/lib/api-types";
import { buildForecastCsv } from "@/lib/forecast-export";

const FORECAST: DemandForecastResponse = {
  forecastMonths: 2,
  granularity: "QUARTERLY",
  products: [
    {
      productId: 1,
      sku: "BEV-001",
      name: 'Cola "Zero", 500ml',
      category: "Beverages",
      supplier: "Acme",
      unitPrice: 1.5,
      averageMonthlyDemand: 20,
      model: "SEASONAL_TREND",
      historyMonths: 2,
      historyStart: "2024-11-01",
      historyEnd: "2024-12-01",
      forecastTotal: 45,
      backtestMae: 2,
      backtestMape: 5,
      backtestHoldoutMonths: 3,
      history: [
        { period: "2024-11-01", demandQuantity: 10 },
        { period: "2024-12-01", demandQuantity: 20 },
      ],
      forecast: [
        { period: "2025-01-01", forecastQuantity: 25 },
        { period: "2025-04-01", forecastQuantity: 20 },
      ],
    },
  ],
};

describe("buildForecastCsv", () => {
  it("emits tidy history and forecast rows with escaped product fields", () => {
    const csv = buildForecastCsv(FORECAST);

    expect(csv.filename).toBe("demand-forecast-quarterly-2m.csv");
    expect(csv.rowCount).toBe(4);
    expect(csv.content).toBe(
      [
        "sku,product,category,model,granularity,period,series,quantity,forecast_total",
        'BEV-001,"Cola ""Zero"", 500ml",Beverages,SEASONAL_TREND,QUARTERLY,2024-11-01,HISTORY,10,45',
        'BEV-001,"Cola ""Zero"", 500ml",Beverages,SEASONAL_TREND,QUARTERLY,2024-12-01,HISTORY,20,45',
        'BEV-001,"Cola ""Zero"", 500ml",Beverages,SEASONAL_TREND,QUARTERLY,2025-01-01,FORECAST,25,45',
        'BEV-001,"Cola ""Zero"", 500ml",Beverages,SEASONAL_TREND,QUARTERLY,2025-04-01,FORECAST,20,45',
      ].join("\r\n") + "\r\n",
    );
  });

  it("includes only the header when there are no forecast products", () => {
    const csv = buildForecastCsv({
      forecastMonths: 12,
      granularity: "MONTHLY",
      products: [],
    });

    expect(csv.filename).toBe("demand-forecast-monthly-12m.csv");
    expect(csv.rowCount).toBe(0);
    expect(csv.content).toBe(
      "sku,product,category,model,granularity,period,series,quantity,forecast_total\r\n",
    );
  });
});
