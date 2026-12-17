import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { AnalyticsAbcBucket } from "@/lib/api-types";
import {
  formatAnalyticsInteger,
  formatAnalyticsMoney,
  formatAnalyticsPercent,
} from "@/lib/analytics-format";

import { AbcValueChart } from "./analytics-charts";

interface AbcAnalysisCardProps {
  buckets: AnalyticsAbcBucket[];
}

const ABC_DESCRIPTIONS = {
  A: "Highest-value SKUs, cumulative share below 80%",
  B: "Mid-value SKUs, cumulative share from 80% to below 95%",
  C: "Remaining SKUs, cumulative share from 95% onward",
} as const;

/** ABC inventory classification by cumulative stock value. */
export function AbcAnalysisCard({ buckets }: AbcAnalysisCardProps) {
  const totalUnits = buckets.reduce((total, bucket) => total + bucket.unitsOnHand, 0);
  const totalValue = buckets.reduce((total, bucket) => total + bucket.stockValue, 0);

  return (
    <Card className="min-w-0">
      <CardHeader>
        <CardTitle>ABC value analysis</CardTitle>
        <CardDescription>
          SKUs ranked by stock value and split into A, B, and C classes. A class covers stock
          until cumulative value reaches 80%, B until 95%, and C holds the remainder. When total
          stock value is zero every SKU falls into class C.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {totalUnits === 0 && totalValue === 0 ? (
          <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
            No products are available to classify yet.
          </p>
        ) : (
          <>
            <AbcValueChart data={buckets} />
            <div className="overflow-x-auto rounded-lg border">
              <table className="w-full min-w-[34rem] border-collapse text-left text-sm">
                <caption className="sr-only">Stock value by ABC classification</caption>
                <thead className="bg-muted/50 text-xs text-muted-foreground">
                  <tr>
                    <th scope="col" className="px-4 py-2.5 font-medium">
                      Class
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
                  {buckets.map((bucket) => (
                    <tr key={bucket.classification}>
                      <th scope="row" className="px-4 py-3 text-left font-normal">
                        <span className="block font-medium">Class {bucket.classification}</span>
                        <span className="block text-xs text-muted-foreground">
                          {ABC_DESCRIPTIONS[bucket.classification]}
                        </span>
                      </th>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatAnalyticsInteger(bucket.skuCount)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatAnalyticsInteger(bucket.unitsOnHand)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatAnalyticsMoney(bucket.stockValue)}
                      </td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatAnalyticsPercent(bucket.valueSharePercent)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
