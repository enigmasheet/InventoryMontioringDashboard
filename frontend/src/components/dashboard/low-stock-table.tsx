import Link from "next/link";
import { ArrowRight, CircleCheck, TriangleAlert } from "lucide-react";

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
import type { DashboardSummary } from "@/lib/api-types";
import { formatPrice } from "@/lib/format";

interface LowStockTableProps {
  summary: Pick<DashboardSummary, "lowStockProducts" | "lowStockCount">;
}

export function LowStockTable({ summary }: LowStockTableProps) {
  const { lowStockProducts, lowStockCount } = summary;

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle id="low-stock-heading" className="flex items-center gap-2">
          <TriangleAlert className="size-4 text-destructive" aria-hidden="true" />
          Low-stock products
        </CardTitle>
        <CardDescription>
          Products at or below their minimum stock level, lowest quantity first.
        </CardDescription>
      </CardHeader>

      <CardContent className={lowStockProducts.length > 0 ? "px-0" : undefined}>
        {lowStockProducts.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
              <caption className="sr-only">Products at or below their minimum stock level</caption>
              <thead>
                <tr className="border-y bg-muted/40 text-xs tracking-wide text-muted-foreground uppercase">
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Product
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Category
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    On hand
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Minimum
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Unit price
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    <span className="sr-only">Action</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {lowStockProducts.map((product) => (
                  <tr key={product.id} className="border-b align-middle last:border-b-0">
                    <td className="px-4 py-3">
                      <span className="block font-medium">{product.name}</span>
                      <span className="mt-0.5 block font-mono text-xs text-muted-foreground">
                        {product.sku}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{product.categoryName}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      <span className="inline-flex items-center gap-2">
                        {product.quantityOnHand === 0 ? (
                          <Badge variant="destructive">Out of stock</Badge>
                        ) : (
                          <Badge variant="destructive" className="tabular-nums">
                            {product.quantityOnHand}
                          </Badge>
                        )}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right text-muted-foreground tabular-nums">
                      {product.minimumStockLevel}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatPrice(product.unitPrice)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <Link
                        href={`/stock?productId=${product.id}`}
                        className={buttonVariants({ variant: "outline", size: "sm" })}
                      >
                        Restock
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-3 px-4 py-10 text-center">
            <span className="grid size-11 place-items-center rounded-full bg-emerald-600/10 text-emerald-700 dark:text-emerald-400">
              <CircleCheck className="size-5" aria-hidden="true" />
            </span>
            <div className="space-y-1">
              <p className="font-medium">Nothing needs restocking</p>
              <p className="mx-auto max-w-sm text-sm text-muted-foreground">
                Every product is currently above its minimum stock level. Thresholds are set per
                product in the catalogue.
              </p>
            </div>
          </div>
        )}
      </CardContent>

      <CardFooter className="justify-between gap-3">
        <p className="text-xs text-muted-foreground">
          {lowStockProducts.length > 0 && lowStockCount > lowStockProducts.length
            ? `Showing the ${lowStockProducts.length} lowest of ${lowStockCount} low-stock products.`
            : `${lowStockCount} ${lowStockCount === 1 ? "product is" : "products are"} at or below the minimum level.`}
        </p>
        <Link
          href="/products"
          className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
        >
          Products
          <ArrowRight className="size-3.5" aria-hidden="true" />
        </Link>
      </CardFooter>
    </Card>
  );
}
