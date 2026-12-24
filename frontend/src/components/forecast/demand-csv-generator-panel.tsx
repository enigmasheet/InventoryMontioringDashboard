"use client";

import { useActionState, useMemo, useState } from "react";
import Link from "next/link";
import {
  CircleCheck,
  CircleExclamationPoint,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  Sparkles,
} from "lucide-react";

import {
  generateAndImportDemandCsvAction,
  type GenerateDemandCsvState,
} from "@/app/actions/demo-data";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import {
  buildDemandCsv,
  DEMAND_CSV_DEFAULT_OPTIONS,
  DEMAND_CSV_MONTH_OPTIONS,
} from "@/lib/demand-csv-generator";
import { formatMonth } from "@/lib/forecast-format";

const INITIAL_GENERATE_STATE: GenerateDemandCsvState = { status: "idle" };

export function DemandCsvGeneratorPanel() {
  const [months, setMonths] = useState<number>(DEMAND_CSV_DEFAULT_OPTIONS.months);
  const [endMonth, setEndMonth] = useState<string>(DEMAND_CSV_DEFAULT_OPTIONS.endMonth);
  const [seed, setSeed] = useState<string>(String(DEMAND_CSV_DEFAULT_OPTIONS.seed));
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);

  const [generateState, generateAction, generatePending] = useActionState(
    generateAndImportDemandCsvAction,
    INITIAL_GENERATE_STATE,
  );

  const preview = useMemo(() => {
    try {
      return {
        generated: buildDemandCsv({ months, endMonth, seed: Number(seed) }),
        error: null as string | null,
      };
    } catch (error) {
      return {
        generated: null,
        error: error instanceof Error ? error.message : "Invalid generator options.",
      };
    }
  }, [months, endMonth, seed]);

  const generated = preview.generated;
  const generateErrors = generateState.errors ? Object.entries(generateState.errors) : [];

  function handleDownload() {
    if (!generated) {
      return;
    }
    const blob = new Blob([generated.content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = generated.filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Revoking in the same task can cancel the blob download in some browsers.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDownloadedFile(generated.filename);
  }

  function updateMonths(value: string) {
    setMonths(Number(value));
    setDownloadedFile(null);
  }

  return (
    <Card id="generate-demand-csv">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-sky-600/10 text-sky-700 dark:text-sky-400">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          Generate sample demand history
        </CardTitle>
        <CardDescription>
          Build a repeatable 14-SKU CSV with 60 months of seasonal demand history and stock-in /
          stock-out movements for every month. Download it locally or generate and import it in one
          step to populate the forecast and analytics views.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form action={generateAction} className="space-y-4" aria-labelledby="demo-generate-heading">
          <div>
            <h3 id="demo-generate-heading" className="text-sm font-semibold">
              Generator options
            </h3>
            <p className="text-xs text-muted-foreground">
              Fourteen SKUs across five categories and ten suppliers with the same deterministic
              values each time for a given seed. Generate &amp; import replaces stored demand
              history for these fourteen SKUs and seeds stock movements for new products (or
              products with zero stock and no ledger rows), so it can be run repeatedly without
              creating duplicate rows or overwriting existing stock.
            </p>
          </div>

          {generateState.status === "success" && generateState.message && (
            <Alert role="status" className="border-emerald-600/30 bg-emerald-600/5">
              <CircleCheck className="text-emerald-600" aria-hidden="true" />
              <AlertTitle>Generated CSV imported</AlertTitle>
              <AlertDescription className="space-y-1 text-foreground">
                <p>{generateState.message}</p>
                {generateState.summary && (
                  <>
                    <p className="text-xs text-muted-foreground">
                      {generateState.summary.productsImported} SKUs,{" "}
                      {generateState.summary.monthlyObservations} monthly observations (
                      {generateState.summary.periodStart} to {generateState.summary.periodEnd}).
                      Products created: {generateState.summary.productsCreated}, categories created:{" "}
                      {generateState.summary.categoriesCreated}, suppliers created:{" "}
                      {generateState.summary.suppliersCreated}.
                    </p>
                    {generateState.summary.stockSkusSeeded > 0 && (
                      <p className="text-xs text-muted-foreground">
                        Stock ledger seeded for {generateState.summary.stockSkusSeeded}{" "}
                        {generateState.summary.stockSkusSeeded === 1 ? "SKU" : "SKUs"} with{" "}
                        {generateState.summary.stockMovementsCreated} movements:{" "}
                        {generateState.summary.lowStockProducts} low stock (
                        {generateState.summary.outOfStockProducts} out of stock).
                      </p>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      <Link href="/analytics" className={buttonVariants({ size: "sm" })}>
                        View inventory health
                      </Link>
                      <Link
                        href="/forecast"
                        className={buttonVariants({ variant: "outline", size: "sm" })}
                      >
                        Open demand forecast
                      </Link>
                    </div>
                  </>
                )}
              </AlertDescription>
            </Alert>
          )}
          {generateState.status === "error" && generateState.message && (
            <Alert variant="destructive" role="alert">
              <CircleExclamationPoint aria-hidden="true" />
              <AlertTitle>Could not import the generated CSV</AlertTitle>
              <AlertDescription>
                <p>{generateState.message}</p>
                {generateErrors.length > 0 && (
                  <ul
                    id="demo-csv-errors"
                    className="mt-2 space-y-1 rounded-md border border-destructive/20 bg-background/60 p-2 text-xs text-foreground"
                  >
                    {generateErrors.map(([field, reason]) => (
                      <li key={field} className="flex flex-wrap gap-x-1.5">
                        <span className="font-mono font-medium">{field}</span>
                        <span className="text-muted-foreground">{reason}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </AlertDescription>
            </Alert>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="demo-csv-months">Months</Label>
              <Select
                id="demo-csv-months"
                name="months"
                value={months}
                onChange={(event) => updateMonths(event.target.value)}
                disabled={generatePending}
              >
                {DEMAND_CSV_MONTH_OPTIONS.map((option) => (
                  <option key={option} value={option}>
                    {option} months{option === 60 ? " (5 years)" : ""}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="demo-csv-end-month">End month</Label>
              <Input
                id="demo-csv-end-month"
                name="endMonth"
                type="month"
                value={endMonth}
                onChange={(event) => {
                  setEndMonth(event.target.value);
                  setDownloadedFile(null);
                }}
                disabled={generatePending}
                aria-invalid={!generated ? true : undefined}
                aria-describedby="demo-csv-preview"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="demo-csv-seed">Seed</Label>
              <Input
                id="demo-csv-seed"
                name="seed"
                type="number"
                min={1}
                max={999999}
                step={1}
                value={seed}
                onChange={(event) => {
                  setSeed(event.target.value);
                  setDownloadedFile(null);
                }}
                disabled={generatePending}
                aria-invalid={!generated ? true : undefined}
                aria-describedby="demo-csv-preview"
              />
            </div>
          </div>

          <p
            id="demo-csv-preview"
            className={
              generated
                ? "text-xs text-muted-foreground"
                : "text-xs font-medium text-destructive"
            }
            role={generated ? undefined : "alert"}
          >
            {generated
              ? `${generated.stats.skuCount} SKUs · ${generated.stats.categories.length} categories · ${generated.stats.supplierCount} suppliers · ${generated.stats.rows.toLocaleString("en-US")} rows · ${formatMonth(`${generated.stats.startMonth}-01`)} to ${formatMonth(`${generated.stats.endMonth}-01`)} → ${generated.filename} · stock: ${generated.stats.stockSkus} SKUs, ${generated.stats.stockMovements} movements, closes at ${generated.stats.closingStockUnits.toLocaleString("en-US")} units`
              : preview.error}
          </p>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={handleDownload}
              disabled={!generated || generatePending}
            >
              <Download aria-hidden="true" />
              Download CSV
            </Button>
            <Button type="submit" disabled={!generated || generatePending}>
              {generatePending ? (
                <>
                  <LoaderCircle className="animate-spin" aria-hidden="true" />
                  Generating...
                </>
              ) : (
                <>
                  <FileSpreadsheet aria-hidden="true" />
                  Generate &amp; import
                </>
              )}
            </Button>
            {downloadedFile && (
              <span role="status" className="text-xs text-muted-foreground">
                Downloaded {downloadedFile}
              </span>
            )}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
