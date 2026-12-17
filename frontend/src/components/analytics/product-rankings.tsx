import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  AnalyticsProductMovementRow,
  AnalyticsProductValueRow,
} from "@/lib/api-types";
import {
  formatAnalyticsInteger,
  formatAnalyticsMoney,
  formatAnalyticsPercent,
  formatDaysOfCover,
  formatSignedUnits,
} from "@/lib/analytics-format";
import { formatPrice } from "@/lib/format";
import { cn } from "@/lib/utils";

interface ProductRankingsProps {
  topValueProducts: AnalyticsProductValueRow[];
  topOutboundProducts: AnalyticsProductMovementRow[];
}

function EmptyTableRow({ colSpan, message }: { colSpan: number; message: string }) {
  return (
    <tr>
      <td colSpan={colSpan} className="px-4 py-8 text-center text-sm text-muted-foreground">
        {message}
      </td>
    </tr>
  );
}

/** Top SKUs by stock value and by outbound movement within the window. */
export function ProductRankings({
  topValueProducts,
  topOutboundProducts,
}: ProductRankingsProps) {
  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Top products by stock value</CardTitle>
          <CardDescription>
            The five highest-value SKUs on hand, with their share of total stock value.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <div className="overflow-x-auto border-t">
            <table className="w-full min-w-[36rem] border-collapse text-left text-sm">
              <caption className="sr-only">Top products by stock value</caption>
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Product
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    On hand
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Unit price
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Stock value
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Share
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {topValueProducts.length > 0 ? (
                  topValueProducts.map((product) => (
                    <tr key={product.productId}>
                      <th scope="row" className="px-4 py-3 text-left font-normal">
                        <span className="block font-medium">{product.name}</span>
                        <span className="block font-mono text-xs text-muted-foreground">
                          {product.sku} · {product.categoryName}
                        </span>
                      </th>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatAnalyticsInteger(product.quantityOnHand)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatPrice(product.unitPrice)}
                      </td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums">
                        {formatAnalyticsMoney(product.stockValue)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatAnalyticsPercent(product.valueSharePercent)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <EmptyTableRow colSpan={5} message="No products yet." />
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <Card className="min-w-0">
        <CardHeader>
          <CardTitle>Top outbound products</CardTitle>
          <CardDescription>
            The five fastest-moving SKUs by units shipped out in the selected window.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-0">
          <div className="overflow-x-auto border-t">
            <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
              <caption className="sr-only">Top outbound products</caption>
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Product
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Units out
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Units in
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Net change
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    On hand
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Days of cover
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {topOutboundProducts.length > 0 ? (
                  topOutboundProducts.map((product) => (
                    <tr key={product.productId}>
                      <th scope="row" className="px-4 py-3 text-left font-normal">
                        <span className="block font-medium">{product.name}</span>
                        <span className="block font-mono text-xs text-muted-foreground">
                          {product.sku} · {product.categoryName}
                        </span>
                      </th>
                      <td className="px-4 py-3 text-right font-medium tabular-nums">
                        {formatAnalyticsInteger(product.unitsOut)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatAnalyticsInteger(product.unitsIn)}
                      </td>
                      <td
                        className={cn(
                          "px-4 py-3 text-right tabular-nums",
                          product.netChange > 0
                            ? "text-emerald-700 dark:text-emerald-400"
                            : product.netChange < 0
                              ? "text-destructive"
                              : undefined,
                        )}
                      >
                        {formatSignedUnits(product.netChange)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatAnalyticsInteger(product.quantityOnHand)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatDaysOfCover(product.daysOfCover)}
                      </td>
                    </tr>
                  ))
                ) : (
                  <EmptyTableRow colSpan={6} message="No outbound movements in this window." />
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

interface DormantStockCardProps {
  dormantStock: {
    skuCount: number;
    unitsOnHand: number;
    stockValue: number;
    topProducts: AnalyticsProductValueRow[];
  };
}

/** On-hand stock with no stock-out movement inside the selected window. */
export function DormantStockCard({ dormantStock }: DormantStockCardProps) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>Dormant stock</CardTitle>
        <CardDescription>
          SKUs holding stock on hand with no stock-out units in the selected window. Review these
          items for slow turnover or excess inventory.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <dl className="grid gap-3 text-sm sm:grid-cols-3">
          <div className="rounded-lg border bg-muted/30 p-3">
            <dt className="text-xs text-muted-foreground">Dormant SKUs</dt>
            <dd className="mt-1 font-medium tabular-nums">
              {formatAnalyticsInteger(dormantStock.skuCount)}
            </dd>
          </div>
          <div className="rounded-lg border bg-muted/30 p-3">
            <dt className="text-xs text-muted-foreground">Units on hand</dt>
            <dd className="mt-1 font-medium tabular-nums">
              {formatAnalyticsInteger(dormantStock.unitsOnHand)}
            </dd>
          </div>
          <div className="rounded-lg border bg-muted/30 p-3">
            <dt className="text-xs text-muted-foreground">Stock value</dt>
            <dd className="mt-1 font-medium tabular-nums">
              {formatAnalyticsMoney(dormantStock.stockValue)}
            </dd>
          </div>
        </dl>

        {dormantStock.topProducts.length > 0 ? (
          <div className="overflow-x-auto rounded-lg border">
            <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
              <caption className="sr-only">Highest-value dormant products</caption>
              <thead className="bg-muted/50 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Product
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    On hand
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Stock value
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Share of all stock
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {dormantStock.topProducts.map((product) => (
                  <tr key={product.productId}>
                    <th scope="row" className="px-4 py-3 text-left font-normal">
                      <span className="block font-medium">{product.name}</span>
                      <span className="block font-mono text-xs text-muted-foreground">
                        {product.sku} · {product.categoryName}
                      </span>
                    </th>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatAnalyticsInteger(product.quantityOnHand)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatAnalyticsMoney(product.stockValue)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatAnalyticsPercent(product.valueSharePercent)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            No dormant stock in this window: every SKU with stock on hand had at least one stock-out.
          </p>
        )}

        <p className="text-xs text-muted-foreground">
          Top five dormant SKUs by stock value are shown. Days of cover is unavailable for these
          items because no units went out in the window.
        </p>
      </CardContent>
    </Card>
  );
}
