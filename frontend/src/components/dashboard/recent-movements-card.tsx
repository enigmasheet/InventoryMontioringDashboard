import Link from "next/link";
import {
  ArrowDownToLine,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpFromLine,
  Settings2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { DashboardSummary, StockMovement, StockTransactionType } from "@/lib/api-types";
import { formatTimestamp } from "@/lib/format";
import { cn } from "@/lib/utils";

const TYPE_META: Record<StockTransactionType, { label: string; className: string }> = {
  STOCK_IN: {
    label: "Stock in",
    className: "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400",
  },
  STOCK_OUT: {
    label: "Stock out",
    className: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  ADJUSTMENT: {
    label: "Adjustment",
    className: "border-amber-600/30 bg-amber-600/10 text-amber-700 dark:text-amber-400",
  },
};

const TYPE_ICONS = {
  STOCK_IN: ArrowDownToLine,
  STOCK_OUT: ArrowUpFromLine,
  ADJUSTMENT: Settings2,
} as const satisfies Record<StockTransactionType, unknown>;

function signedQuantity(movement: StockMovement): string {
  if (movement.type === "STOCK_IN") {
    return `+${movement.quantity}`;
  }
  if (movement.type === "STOCK_OUT") {
    return `-${movement.quantity}`;
  }
  return movement.quantity > 0 ? `+${movement.quantity}` : String(movement.quantity);
}

function quantityClass(type: StockTransactionType): string {
  if (type === "STOCK_IN") {
    return "text-emerald-700 dark:text-emerald-400";
  }
  if (type === "STOCK_OUT") {
    return "text-destructive";
  }
  return "text-amber-700 dark:text-amber-400";
}

interface RecentMovementsCardProps {
  summary: Pick<DashboardSummary, "recentMovements" | "totalMovements">;
}

export function RecentMovementsCard({ summary }: RecentMovementsCardProps) {
  const { recentMovements, totalMovements } = summary;

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle id="recent-movements-heading" className="flex items-center gap-2">
          <ArrowLeftRight className="size-4 text-emerald-600" aria-hidden="true" />
          Recent movements
        </CardTitle>
        <CardDescription>
          The latest stock ledger entries, newest first.
        </CardDescription>
      </CardHeader>

      <CardContent className={recentMovements.length > 0 ? "px-0" : undefined}>
        {recentMovements.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[38rem] border-collapse text-left text-sm">
              <caption className="sr-only">Most recent stock movements</caption>
              <thead>
                <tr className="border-y bg-muted/40 text-xs tracking-wide text-muted-foreground uppercase">
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Product
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Type
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Change
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Stock level
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    When
                  </th>
                </tr>
              </thead>
              <tbody>
                {recentMovements.map((movement) => {
                  const meta = TYPE_META[movement.type];
                  const TypeIcon = TYPE_ICONS[movement.type];
                  return (
                    <tr key={movement.id} className="border-b align-top last:border-b-0">
                      <td className="px-4 py-3">
                        <span className="block font-medium">{movement.productName}</span>
                        <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
                          {movement.productSku}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="outline" className={meta.className}>
                          <TypeIcon aria-hidden="true" />
                          {meta.label}
                        </Badge>
                      </td>
                      <td
                        className={cn(
                          "px-4 py-3 text-right font-medium whitespace-nowrap tabular-nums",
                          quantityClass(movement.type),
                        )}
                      >
                        {signedQuantity(movement)}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap tabular-nums">
                        <span className="text-muted-foreground">{movement.previousQuantity}</span>
                        <span aria-hidden="true" className="px-1 text-muted-foreground">
                          →
                        </span>
                        <span className="sr-only"> to </span>
                        <span className="font-medium">{movement.newQuantity}</span>
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap text-muted-foreground">
                        {formatTimestamp(movement.createdAt)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center">
            <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
              <ArrowLeftRight className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="font-medium">No stock movements yet</p>
              <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                Record stock in, stock out, or an adjustment to start building the movement
                history.
              </p>
            </div>
            <Link
              href="/stock"
              className={buttonVariants({ variant: "outline", size: "sm" })}
            >
              Record a movement
            </Link>
          </div>
        )}
      </CardContent>

      <CardFooter className="justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {totalMovements > recentMovements.length
            ? `Showing the latest ${recentMovements.length} of ${totalMovements} movements.`
            : `${totalMovements} ${totalMovements === 1 ? "movement" : "movements"} in the ledger.`}
        </p>
        <Link
          href="/stock"
          className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
        >
          Full ledger
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </CardFooter>
    </Card>
  );
}
