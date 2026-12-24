"use client";

import { useActionState } from "react";
import {
  CircleCheck,
  CircleExclamationPoint,
  Download,
  FileSpreadsheet,
  FileUp,
  LoaderCircle,
} from "lucide-react";

import { importDemandCsvAction, type DemandImportState } from "@/app/actions/forecast";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const initialState: DemandImportState = { status: "idle" };

export function DemandImportForm() {
  const [state, formAction, pending] = useActionState(importDemandCsvAction, initialState);
  const errorEntries = state.errors ? Object.entries(state.errors) : [];
  const summary = state.status === "success" ? state.summary : undefined;

  return (
    <Card id="import-demand-history">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-400">
            <FileUp className="size-4" aria-hidden="true" />
          </span>
          Import demand history
        </CardTitle>
        <CardDescription>
          Upload a CSV of monthly demand rows (or daily rows, which are summed into calendar
          months). Every row is validated before anything is saved, and affected SKUs get their
          previous history replaced in one transaction. Optional stock columns seed backdated stock
          movements for new or empty SKUs so analytics is populated too.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <form action={formAction} className="space-y-4">
          {state.status === "success" && state.message && (
            <Alert role="status" className="border-emerald-600/30 bg-emerald-600/5">
              <CircleCheck className="text-emerald-600" aria-hidden="true" />
              <AlertTitle>Demand history imported</AlertTitle>
              <AlertDescription className="space-y-2 text-foreground">
                <p>{state.message}</p>
                {summary && summary.products.length > 0 && (
                  <ul className="space-y-1 text-xs text-muted-foreground">
                    {summary.products.map((product) => (
                      <li key={product.sku} className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <span className="font-mono text-foreground">{product.sku}</span>
                        <span>{product.name}</span>
                        <span aria-hidden="true">·</span>
                        <span>{product.created ? "Created" : "Linked"}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {product.historyMonths} {product.historyMonths === 1 ? "month" : "months"},{" "}
                          {product.totalDemand.toLocaleString("en-US")} units
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
                {summary && summary.stockSkusSeeded > 0 && (
                  <p className="text-xs text-muted-foreground">
                    Stock ledger seeded for {summary.stockSkusSeeded}{" "}
                    {summary.stockSkusSeeded === 1 ? "SKU" : "SKUs"} with{" "}
                    {summary.stockMovementsCreated} movements: {summary.lowStockProducts} low stock (
                    {summary.outOfStockProducts} out of stock).
                  </p>
                )}
              </AlertDescription>
            </Alert>
          )}
          {state.status === "error" && state.message && (
            <Alert variant="destructive" role="alert">
              <CircleExclamationPoint aria-hidden="true" />
              <AlertTitle>Import failed</AlertTitle>
              <AlertDescription>
                <p>{state.message}</p>
                {errorEntries.length > 0 && (
                  <ul
                    id="demand-csv-errors"
                    className="mt-2 max-h-56 space-y-1 overflow-y-auto rounded-md border border-destructive/20 bg-background/60 p-2 text-xs text-foreground"
                  >
                    {errorEntries.map(([location, reason]) => (
                      <li key={location} className="flex flex-wrap gap-x-1.5">
                        <span className="font-mono font-medium">{location}</span>
                        <span className="text-muted-foreground">{reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
            <div className="space-y-2">
              <Label htmlFor="demand-csv-file">Demand history CSV</Label>
              <Input
                id="demand-csv-file"
                name="file"
                type="file"
                accept=".csv,text/csv"
                aria-required="true"
                disabled={pending}
                aria-invalid={state.status === "error" ? true : undefined}
                aria-describedby={
                  errorEntries.length > 0
                    ? "demand-csv-help demand-csv-errors"
                    : "demand-csv-help"
                }
                className="h-9 cursor-pointer py-1.5 file:mr-2 file:cursor-pointer file:rounded-md file:bg-muted file:px-2 file:text-foreground disabled:cursor-not-allowed"
              />
              <p id="demand-csv-help" className="text-xs text-muted-foreground">
                UTF-8 CSV up to 2 MB and 10,000 data rows. A rejected file is not partially
                imported; the file picker clears after each attempt, so choose the corrected file
                again.
              </p>
            </div>
            <Button type="submit" size="lg" disabled={pending} className="sm:mb-[1.375rem]">
              {pending ? (
                <>
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                  Importing…
                </>
              ) : (
                <>
                  <FileSpreadsheet aria-hidden="true" />
                  Import CSV
                </>
              )}
            </Button>
          </div>
        </form>

        <details className="group rounded-lg border bg-muted/30 px-3 py-2 text-sm">
          <summary className="cursor-pointer text-sm font-medium select-none">
            CSV format and validation rules
          </summary>
          <div className="mt-3 space-y-3 text-xs text-muted-foreground">
            <ul className="list-disc space-y-1 pl-4">
              <li>
                <span className="font-medium text-foreground">Header row required.</span> Required
                columns: <code className="font-mono">sku</code>, <code className="font-mono">date</code>{" "}
                (<code className="font-mono">YYYY-MM-DD</code>), and{" "}
                <code className="font-mono">demand_qty</code> (whole number, 0 or more). Optional
                columns: <code className="font-mono">product_name</code>,{" "}
                <code className="font-mono">category</code>, <code className="font-mono">unit_price</code>,{" "}
                <code className="font-mono">supplier</code>,{" "}
                <code className="font-mono">minimum_stock_level</code>,{" "}
                <code className="font-mono">stock_in_qty</code>, and{" "}
                <code className="font-mono">stock_out_qty</code>. Extra columns are ignored.
              </li>
              <li>
                <span className="font-medium text-foreground">Optional stock seeding.</span> Each
                monthly row may include non-negative whole-number <code className="font-mono">stock_in_qty</code>{" "}
                and <code className="font-mono">stock_out_qty</code> values. They create backdated
                stock-in (day 1, 08:00 UTC) and stock-out (day 15, 09:00 UTC) ledger rows for new
                products, or existing products with zero stock and no ledger rows. Existing stock is
                never overwritten and re-importing does not duplicate movements.
              </li>
              <li>
                <span className="font-medium text-foreground">One row per SKU per period.</span>{" "}
                Use the first day of the month for monthly rows (for example{" "}
                <code className="font-mono">2023-01-01</code>), or upload daily dates and let the
                import sum them into calendar months.
              </li>
              <li>
                <span className="font-medium text-foreground">At least 12 consecutive months per SKU.</span>{" "}
                Missing months or gaps reject the file. Numeric fields must not contain currency
                symbols or thousands separators, and metadata such as product name and supplier
                must stay consistent across rows for the same SKU.
              </li>
              <li>
                <span className="font-medium text-foreground">No customer or order data.</span> The
                file must contain only SKU-level demand history, with no personal information.
              </li>
            </ul>
            <a
              href="/sample-demand-history.csv"
              download
              className="inline-flex items-center gap-1.5 font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
            >
              <Download className="size-3.5" aria-hidden="true" />
              Download the sample CSV (14 SKUs across 5 categories, 60 months)
            </a>
          </div>
        </details>
      </CardContent>
    </Card>
  );
}
