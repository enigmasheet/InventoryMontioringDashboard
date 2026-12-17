"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { CategoryStock, MovementTrendPoint } from "@/lib/api-types";

const TREND_COLORS = {
  unitsIn: "var(--chart-in)",
  unitsOut: "var(--chart-out)",
  adjustmentUnits: "var(--chart-adjustment)",
} as const;

const axisTick = { fill: "currentColor", fontSize: 11 };
const gridStroke = "color-mix(in oklab, currentColor 12%, transparent)";

const dayFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "2-digit",
  month: "short",
  timeZone: "UTC",
});

/** Formats an ISO calendar day without timezone drift. */
function formatTrendDay(isoDay: string): string {
  const date = new Date(`${isoDay}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? isoDay : dayFormatter.format(date);
}

const trendData = (points: MovementTrendPoint[]) =>
  points.map((point) => ({
    ...point,
    label: formatTrendDay(point.date),
  }));

interface ChartProps<T> {
  data: T[];
}

export function MovementTrendChart({
  data,
  days = 14,
}: ChartProps<MovementTrendPoint> & { days?: number }) {
  const chartData = trendData(data);

  return (
    <div
      className="h-72 w-full text-muted-foreground"
      role="img"
      aria-label={`Bar chart of daily units moved over the last ${days} days`}
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: -12 }} barGap={2}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
          <XAxis
            dataKey="label"
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            interval="preserveStartEnd"
            minTickGap={12}
          />
          <YAxis
            allowDecimals={false}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            width={40}
          />
          <Tooltip
            cursor={{ fill: "color-mix(in oklab, currentColor 8%, transparent)" }}
            contentStyle={{
              borderRadius: 8,
              border: "1px solid color-mix(in oklab, currentColor 15%, transparent)",
              background: "var(--card)",
              color: "var(--card-foreground)",
              fontSize: 12,
            }}
          />
          <Legend wrapperStyle={{ fontSize: 12, paddingTop: 8 }} />
          <Bar dataKey="unitsIn" name="Stock in" fill={TREND_COLORS.unitsIn} radius={[3, 3, 0, 0]} />
          <Bar dataKey="unitsOut" name="Stock out" fill={TREND_COLORS.unitsOut} radius={[3, 3, 0, 0]} />
          <Bar
            dataKey="adjustmentUnits"
            name="Adjustment (absolute)"
            fill={TREND_COLORS.adjustmentUnits}
            radius={[3, 3, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

const categoryData = (rows: CategoryStock[]) =>
  rows.map((row) => ({
    ...row,
    unitsLabel: row.unitsOnHand.toLocaleString("en-US"),
  }));

export function CategoryStockChart({ data }: ChartProps<CategoryStock>) {
  const chartData = categoryData(data);
  const chartHeight = Math.max(220, Math.min(360, data.length * 44 + 40));

  return (
    <div
      className="w-full text-muted-foreground"
      style={{ height: chartHeight }}
      role="img"
      aria-label="Bar chart of units on hand by category"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={chartData}
          layout="vertical"
          margin={{ top: 8, right: 16, bottom: 4, left: 8 }}
          barSize={22}
        >
          <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} horizontal={false} />
          <XAxis
            type="number"
            allowDecimals={false}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
          />
          <YAxis
            type="category"
            dataKey="categoryName"
            width={120}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
          />
          <Tooltip
            cursor={{ fill: "color-mix(in oklab, currentColor 8%, transparent)" }}
            contentStyle={{
              borderRadius: 8,
              border: "1px solid color-mix(in oklab, currentColor 15%, transparent)",
              background: "var(--card)",
              color: "var(--card-foreground)",
              fontSize: 12,
            }}
          />
          <Bar
            dataKey="unitsOnHand"
            name="Units on hand"
            fill="var(--chart-history)"
            radius={[0, 3, 3, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
