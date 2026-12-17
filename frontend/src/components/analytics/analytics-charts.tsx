"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import type { AnalyticsAbcBucket, AbcClassification } from "@/lib/api-types";

interface AbcValueChartProps {
  data: AnalyticsAbcBucket[];
}

const ABC_COLORS: Record<AbcClassification, string> = {
  A: "var(--chart-in)",
  B: "var(--chart-adjustment)",
  C: "var(--chart-history)",
};

const axisTick = { fill: "currentColor", fontSize: 11 };
const gridStroke = "color-mix(in oklab, currentColor 12%, transparent)";

const valueFormatter = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** Bar chart of stock value held in each ABC classification bucket. */
export function AbcValueChart({ data }: AbcValueChartProps) {
  const chartData = data.map((bucket) => ({
    ...bucket,
    label: `Class ${bucket.classification}`,
  }));

  return (
    <div
      className="h-64 w-full text-muted-foreground"
      role="img"
      aria-label="Bar chart of stock value by ABC classification"
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={chartData} margin={{ top: 8, right: 8, bottom: 4, left: -12 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridStroke} vertical={false} />
          <XAxis
            dataKey="label"
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            interval={0}
          />
          <YAxis
            allowDecimals={false}
            tick={axisTick}
            tickLine={false}
            axisLine={false}
            width={56}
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
            formatter={(value) => [valueFormatter.format(Number(value)), "Stock value"]}
          />
          <Bar dataKey="stockValue" name="Stock value" radius={[3, 3, 0, 0]}>
            {chartData.map((bucket) => (
              <Cell key={bucket.classification} fill={ABC_COLORS[bucket.classification]} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
