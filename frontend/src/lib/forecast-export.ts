import type { DemandForecastResponse } from "@/lib/api-types";

function csvCell(value: string): string {
  if (/[",\r\n]/.test(value)) {
    return `"${value.replace(/"/g, '""')}"`;
  }
  return value;
}

export interface ForecastCsv {
  filename: string;
  content: string;
  rowCount: number;
}

/**
 * Builds a tidy CSV with one row per period and series (`HISTORY` or
 * `FORECAST`). Product-level totals are repeated on each row so the file can be
 * filtered or pivoted without losing context.
 */
export function buildForecastCsv(forecast: DemandForecastResponse): ForecastCsv {
  const lines = [
    "sku,product,category,model,granularity,period,series,quantity,forecast_total",
  ];

  for (const product of forecast.products) {
    const base = [
      csvCell(product.sku),
      csvCell(product.name),
      csvCell(product.category),
      product.model,
      forecast.granularity,
    ];
    for (const point of product.history) {
      lines.push(
        [...base, point.period, "HISTORY", String(point.demandQuantity), String(product.forecastTotal)].join(
          ",",
        ),
      );
    }
    for (const point of product.forecast) {
      lines.push(
        [
          ...base,
          point.period,
          "FORECAST",
          String(point.forecastQuantity),
          String(product.forecastTotal),
        ].join(","),
      );
    }
  }

  return {
    filename: `demand-forecast-${forecast.granularity.toLowerCase()}-${forecast.forecastMonths}m.csv`,
    content: `${lines.join("\r\n")}\r\n`,
    rowCount: lines.length - 1,
  };
}
