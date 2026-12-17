import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type {
  AnalyticsCategoryConcentration,
  AnalyticsSupplierConcentration,
} from "@/lib/api-types";
import {
  clampSharePercent,
  formatAnalyticsInteger,
  formatAnalyticsMoney,
  formatAnalyticsPercent,
} from "@/lib/analytics-format";

interface AnalyticsConcentrationProps {
  categories: AnalyticsCategoryConcentration[];
  suppliers: AnalyticsSupplierConcentration[];
}

interface ConcentrationRow {
  key: string;
  name: string;
  skuCount: number;
  unitsOnHand: number;
  stockValue: number;
  valueSharePercent: number;
}

function ConcentrationTable({
  title,
  description,
  rows,
  emptyMessage,
}: {
  title: string;
  description: string;
  rows: ConcentrationRow[];
  emptyMessage: string;
}) {
  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent className={rows.length > 0 ? "px-0" : undefined}>
        {rows.length > 0 ? (
          <div className="overflow-x-auto border-t">
            <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
              <caption className="sr-only">{title}</caption>
              <thead className="bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">
                    Name
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    SKUs
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Units on hand
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Stock value
                  </th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">
                    Value share
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {rows.map((row) => (
                  <tr key={row.key}>
                    <th scope="row" className="px-4 py-3 text-left font-medium">
                      {row.name}
                    </th>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatAnalyticsInteger(row.skuCount)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatAnalyticsInteger(row.unitsOnHand)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatAnalyticsMoney(row.stockValue)}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        <div
                          className="h-1.5 w-16 overflow-hidden rounded-full bg-muted"
                          aria-hidden="true"
                        >
                          <div
                            className="h-full rounded-full bg-emerald-600"
                            style={{ width: `${clampSharePercent(row.valueSharePercent)}%` }}
                          />
                        </div>
                        <span className="w-16 text-right tabular-nums">
                          {formatAnalyticsPercent(row.valueSharePercent)}
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            {emptyMessage}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

/** Stock value concentration across categories and suppliers. */
export function AnalyticsConcentration({
  categories,
  suppliers,
}: AnalyticsConcentrationProps) {
  const categoryRows: ConcentrationRow[] = categories.map((row) => ({
    key: `category-${row.categoryId}`,
    name: row.categoryName,
    skuCount: row.skuCount,
    unitsOnHand: row.unitsOnHand,
    stockValue: row.stockValue,
    valueSharePercent: row.valueSharePercent,
  }));
  const supplierRows: ConcentrationRow[] = suppliers.map((row) => ({
    key: row.supplierId !== undefined ? `supplier-${row.supplierId}` : `supplier-${row.supplierName}`,
    name: row.supplierName,
    skuCount: row.skuCount,
    unitsOnHand: row.unitsOnHand,
    stockValue: row.stockValue,
    valueSharePercent: row.valueSharePercent,
  }));

  return (
    <div className="grid gap-4 xl:grid-cols-2">
      <ConcentrationTable
        title="Category concentration"
        description="Share of stock value held by each product category, highest value first."
        rows={categoryRows}
        emptyMessage="No category stock yet."
      />
      <ConcentrationTable
        title="Supplier concentration"
        description="Share of stock value held by each supplier, highest value first. Products without a supplier are grouped as Unassigned."
        rows={supplierRows}
        emptyMessage="No supplier stock yet."
      />
    </div>
  );
}
