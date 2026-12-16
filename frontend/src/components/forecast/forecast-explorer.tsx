"use client";

import { useState } from "react";
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { ProductForecast } from "@/lib/api-types";
import {
  buildForecastChartData,
  formatMonth,
  formatPeriodRange,
  formatUnits,
  modelLabel,
} from "@/lib/forecast-format";

const HISTORY_COLOR = "#059669";
const FORECAST_COLOR = "#0284c7";
const axisTick = { fill: "currentColor", fontSize: 11 };
const gridStroke = "color-mix(in oklab, currentColor 12%, transparent)";

interface ForecastExplorerProps {
  products: ProductForecast[];
}

export function ForecastExplorer({ products }: ForecastExplorerProps) {
  const [selectedId, setSelectedId] = useState<number>(products[0]?.productId ?? 0);
  const selected = products.find((product) => product.productId === selectedId) ?? products[0];

  if (!selected) {
    return null;
  }

  const chartData = buildForecastChartData(selected);

  return (
    <Card>
      <CardHeader className="gap-3">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <div className="space-y-1">
            <CardTitle>History and forecast</CardTitle>
            <CardDescription>
              Monthly demand already observed alongside the forecast for the selected SKU. The
              dashed forecast line starts from the last actual month.
            </CardDescription>
          </div>
          <div className="flex shrink-0 flex-col gap-2 sm:items-end">
            <Label htmlFor="forecast-sku" className="text-xs text-muted-foreground">
              SKU
            </Label>
            <Select
              id="forecast-sku"
              value={selected.productId}
              onChange={(event) => setSelectedId(Number(event.target.value))}
              className="w-full sm:w-72"
            >
              {products.map((product) => (
                <option key={product.productId} value={product.productId}>
                  {product.sku} — {product.name}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex flex-wrap items-center gap-2">
          <p className="text-sm font-medium">{selected.name}</p>
          <Badge variant="outline" className="font-mono">
            {selected.sku}
          </Badge>
          <Badge variant="secondary">{modelLabel(selected.model)}</Badge>
        </div>

        <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border bg-muted/30 p-3">
            <dt className="text-xs text-muted-foreground">History</dt>
            <dd className="mt-0.5 text-sm font-medium">
              {selected.historyMonths} {selected.historyMonths === 1 ? "month" : "months"}
            </dd>
            <dd className="text-xs text-muted-foreground">
              {formatPeriodRange(selected.historyStart, selected.historyEnd)}
            </dd>
          </div>
          <div className="rounded-lg border bg-muted/30 p-3">
            <dt className="text-xs text-muted-foreground">Avg monthly demand</dt>
            <dd className="mt-0.5 text-sm font-medium">
              {formatUnits(selected.averageMonthlyDemand)} units
            </dd>
          </div>
          <div className="rounded-lg border bg-muted/30 p-3">
            <dt className="text-xs text-muted-foreground">
              {selected.forecast.length}-month forecast
            </dt>
            <dd className="mt-0.5 text-sm font-medium">{formatUnits(selected.forecastTotal)} units</dd>
            {selected.forecast[0] && (
              <dd className="text-xs text-muted-foreground">
                from {formatMonth(selected.forecast[0].period)}
              </dd>
            )}
          </div>
          <div className="rounded-lg border bg-muted/30 p-3">
            <dt className="text-xs text-muted-foreground">Category / supplier</dt>
            <dd className="mt-0.5 text-sm font-medium">{selected.category}</dd>
            <dd className="truncate text-xs text-muted-foreground">
              {selected.supplier ?? "No supplier"}
            </dd>
          </div>
        </dl>

        <div
          className="h-80 w-full text-muted-foreground"
          role="img"
          aria-label={`Line chart of monthly demand history and forecast for ${selected.sku} (${selected.name}). History covers ${selected.historyMonths} months; forecast covers ${selected.forecast.length} months totaling ${selected.forecastTotal} units.`}
        >
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={chartData} margin={{ top: 8, right: 12, bottom: 4, left: -8 }}>
              <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
              <XAxis
                dataKey="label"
                tick={axisTick}
                tickLine={false}
                axisLine={false}
                interval="preserveStartEnd"
                minTickGap={28}
              />
              <YAxis
                allowDecimals={false}
                tick={axisTick}
                tickLine={false}
                axisLine={false}
                width={48}
              />
              <Tooltip
                cursor={{ stroke: gridStroke }}
                contentStyle={{
                  borderRadius: 8,
                  border: "1px solid color-mix(in oklab, currentColor 15%, transparent)",
                  background: "var(--card)",
                  color: "var(--card-foreground)",
                  fontSize: 12,
                }}
              />
              <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
              <Line
                type="monotone"
                dataKey="history"
                name="Actual demand"
                stroke={HISTORY_COLOR}
                strokeWidth={2}
                dot={false}
                connectNulls={false}
                isAnimationActive={false}
              />
              <Line
                type="monotone"
                dataKey="forecast"
                name="Forecast"
                stroke={FORECAST_COLOR}
                strokeWidth={2}
                strokeDasharray="5 4"
                dot={false}
                connectNulls
                isAnimationActive={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="space-y-2">
          <h3 className="text-sm font-medium">
            Forecast by month for <span className="font-mono">{selected.sku}</span>
          </h3>
          <div className="max-h-80 overflow-auto rounded-lg border">
            <table className="w-full text-sm">
              <caption className="sr-only">
                Forecast demand in units for each month for {selected.name} ({selected.sku})
              </caption>
              <thead className="sticky top-0 z-10 bg-muted/80 text-left text-xs text-muted-foreground backdrop-blur">
                <tr>
                  <th scope="col" className="px-3 py-2 font-medium">
                    Month
                  </th>
                  <th scope="col" className="px-3 py-2 text-right font-medium">
                    Forecast demand (units)
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {selected.forecast.map((point) => (
                  <tr key={point.period}>
                    <th scope="row" className="px-3 py-2 text-left font-normal">
                      {formatMonth(point.period)}
                    </th>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {formatUnits(point.forecastQuantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t bg-muted/40 font-medium">
                <tr>
                  <th scope="row" className="px-3 py-2 text-left">
                    Total ({selected.forecast.length}{" "}
                    {selected.forecast.length === 1 ? "month" : "months"})
                  </th>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {formatUnits(selected.forecastTotal)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
