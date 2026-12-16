import Link from "next/link";
import {
  Boxes,
  CircleDollarSign,
  Package,
  TriangleAlert,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import type { DashboardSummary } from "@/lib/api-types";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

interface KpiCardsProps {
  summary: Pick<
    DashboardSummary,
    | "totalProducts"
    | "totalCategories"
    | "totalSuppliers"
    | "totalUnitsOnHand"
    | "totalStockValue"
    | "lowStockCount"
    | "outOfStockCount"
    | "totalMovements"
  >;
}

const integerFormatter = new Intl.NumberFormat("en-US");

export function KpiCards({ summary }: KpiCardsProps) {
  const cards = [
    {
      label: "Total products",
      value: integerFormatter.format(summary.totalProducts),
      detail: `${summary.totalCategories} ${summary.totalCategories === 1 ? "category" : "categories"} · ${summary.totalSuppliers} ${summary.totalSuppliers === 1 ? "supplier" : "suppliers"}`,
      icon: Package,
      href: "/products",
      hrefLabel: "Manage products",
      tone: "text-sky-700 bg-sky-600/10 dark:text-sky-400",
    },
    {
      label: "Units on hand",
      value: integerFormatter.format(summary.totalUnitsOnHand),
      detail: "Available stock across every product",
      icon: Boxes,
      href: "/stock",
      hrefLabel: "View ledger",
      tone: "text-emerald-700 bg-emerald-600/10 dark:text-emerald-400",
    },
    {
      label: "Stock value",
      value: formatPrice(summary.totalStockValue),
      detail: "On-hand units at current unit prices",
      icon: CircleDollarSign,
      href: "/products",
      hrefLabel: "Review prices",
      tone: "text-violet-700 bg-violet-600/10 dark:text-violet-400",
    },
  ];

  const hasLowStock = summary.lowStockCount > 0;

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.label} className="gap-3">
            <CardHeader className="flex flex-row items-start justify-between gap-2">
              <div>
                <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                  {card.label}
                </p>
                <CardTitle className="mt-1 text-2xl font-semibold tabular-nums">
                  {card.value}
                </CardTitle>
              </div>
              <span className={cn("grid size-9 shrink-0 place-items-center rounded-lg", card.tone)}>
                <Icon className="size-4.5" aria-hidden="true" />
              </span>
            </CardHeader>
            <CardContent className="space-y-2">
              <p className="text-sm text-muted-foreground">{card.detail}</p>
              <Link
                href={card.href}
                className="text-xs font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
              >
                {card.hrefLabel}
              </Link>
            </CardContent>
          </Card>
        );
      })}

      <Card className="gap-3">
        <CardHeader className="flex flex-row items-start justify-between gap-2">
          <div>
            <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
              Low stock
            </p>
            <CardTitle
              className={cn(
                "mt-1 flex items-center gap-2 text-2xl font-semibold tabular-nums",
                hasLowStock ? "text-destructive" : undefined,
              )}
            >
              {integerFormatter.format(summary.lowStockCount)}
              {hasLowStock && (
                <Badge variant="destructive">
                  <TriangleAlert aria-hidden="true" />
                  Restock
                </Badge>
              )}
            </CardTitle>
          </div>
          <span
            className={cn(
              "grid size-9 shrink-0 place-items-center rounded-lg",
              hasLowStock
                ? "bg-destructive/10 text-destructive"
                : "bg-muted text-muted-foreground",
            )}
          >
            <TriangleAlert className="size-4.5" aria-hidden="true" />
          </span>
        </CardHeader>
        <CardContent className="space-y-2">
          <p className="text-sm text-muted-foreground">
            {summary.outOfStockCount} out of stock · {summary.totalMovements}{" "}
            {summary.totalMovements === 1 ? "movement" : "movements"} recorded
          </p>
          <Link
            href="#low-stock-heading"
            className="text-xs font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
          >
            Review low-stock items
          </Link>
        </CardContent>
      </Card>
    </div>
  );
}
