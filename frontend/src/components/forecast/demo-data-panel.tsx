"use client";

import { useActionState, useCallback, useMemo, useState } from "react";
import {
  CircleCheck,
  CircleExclamationPoint,
  Download,
  FileSpreadsheet,
  LoaderCircle,
  RotateCcw,
  Sparkles,
  TriangleAlert,
} from "lucide-react";

import {
  generateAndImportDemandCsvAction,
  resetDemoDataAction,
  type DemoResetState,
  type GenerateDemandCsvState,
} from "@/app/actions/demo-data";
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
import { Select } from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  buildDemandCsv,
  DEMAND_CSV_DEFAULT_OPTIONS,
  DEMAND_CSV_MONTH_OPTIONS,
} from "@/lib/demand-csv-generator";
import { formatMonth } from "@/lib/forecast-format";

const INITIAL_GENERATE_STATE: GenerateDemandCsvState = { status: "idle" };
const INITIAL_RESET_STATE: DemoResetState = { status: "idle" };

interface DemoDataPanelProps {
  canReset: boolean;
}

export function DemoDataPanel({ canReset }: DemoDataPanelProps) {
  const [months, setMonths] = useState<number>(DEMAND_CSV_DEFAULT_OPTIONS.months);
  const [endMonth, setEndMonth] = useState<string>(DEMAND_CSV_DEFAULT_OPTIONS.endMonth);
  const [seed, setSeed] = useState<string>(String(DEMAND_CSV_DEFAULT_OPTIONS.seed));
  const [downloadedFile, setDownloadedFile] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [loadSample, setLoadSample] = useState(false);

  const [generateState, generateAction, generatePending] = useActionState(
    generateAndImportDemandCsvAction,
    INITIAL_GENERATE_STATE,
  );
  const submitReset = useCallback(
    async (previousState: DemoResetState, formData: FormData) => {
      const result = await resetDemoDataAction(previousState, formData);
      if (result.status !== "idle") {
        // React resets the form after a form action completes. Clear the
        // controlled checkboxes too so the destructive button locks again
        // until the user re-confirms the next reset.
        setConfirmReset(false);
        setLoadSample(false);
      }
      return result;
    },
    [],
  );
  const [resetState, resetAction, resetPending] = useActionState(
    submitReset,
    INITIAL_RESET_STATE,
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
    <Card id="demo-data">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-sky-600/10 text-sky-700 dark:text-sky-400">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          Demo data and reset
        </CardTitle>
        <CardDescription>
          Generate a repeatable demand-history CSV on demand, import it in one click, or restore
          the workspace to its initial empty state before a demo.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <form action={generateAction} className="space-y-4" aria-labelledby="demo-generate-heading">
          <div>
            <h3 id="demo-generate-heading" className="text-sm font-semibold">
              Generate demand history CSV
            </h3>
            <p className="text-xs text-muted-foreground">
              Nine SKUs across three categories with the same deterministic values each time for a
              given seed. Download locally or generate and import in one step.
            </p>
          </div>

          {generateState.status === "success" && generateState.message && (
            <Alert role="status" className="border-emerald-600/30 bg-emerald-600/5">
              <CircleCheck className="text-emerald-600" aria-hidden="true" />
              <AlertTitle>Generated CSV imported</AlertTitle>
              <AlertDescription className="space-y-1 text-foreground">
                <p>{generateState.message}</p>
                {generateState.summary && (
                  <p className="text-xs text-muted-foreground">
                    {generateState.summary.productsImported} SKUs,{" "}
                    {generateState.summary.monthlyObservations} monthly observations (
                    {generateState.summary.periodStart} to {generateState.summary.periodEnd}).
                    Products created: {generateState.summary.productsCreated}, categories
                    created: {generateState.summary.categoriesCreated}, suppliers created:{" "}
                    {generateState.summary.suppliersCreated}.
                  </p>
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
              ? `${generated.stats.skuCount} SKUs · ${generated.stats.categories.length} categories · ${generated.stats.supplierCount} suppliers · ${generated.stats.rows.toLocaleString("en-US")} rows · ${formatMonth(`${generated.stats.startMonth}-01`)} to ${formatMonth(`${generated.stats.endMonth}-01`)} → ${generated.filename}`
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
          <p className="text-xs text-muted-foreground">
            Generate &amp; import reuses the CSV import endpoint and replaces stored history for
            these nine SKUs, so it can be run repeatedly without creating duplicate rows.
          </p>
        </form>

        <Separator />

        <section aria-labelledby="demo-reset-heading" className="space-y-3">
          <div>
            <h3 id="demo-reset-heading" className="text-sm font-semibold">
              Reset to initial state
            </h3>
            <p className="text-xs text-muted-foreground">
              Deletes all products, categories, suppliers, stock movements, notifications,
              reports and demand history, and restarts their IDs at 1. The administrator login and
              database schema are kept. This cannot be undone.
            </p>
          </div>

          {canReset ? (
            <form action={resetAction} className="space-y-3">
              {resetState.status === "success" && resetState.message && (
                <Alert role="status" className="border-emerald-600/30 bg-emerald-600/5">
                  <CircleCheck className="text-emerald-600" aria-hidden="true" />
                  <AlertTitle>Workspace reset</AlertTitle>
                  <AlertDescription className="text-foreground">
                    {resetState.message}
                  </AlertDescription>
                </Alert>
              )}
              {resetState.status === "partial" && resetState.message && (
                <Alert role="alert" className="border-amber-600/40 bg-amber-600/10">
                  <TriangleAlert className="text-amber-700 dark:text-amber-400" aria-hidden="true" />
                  <AlertTitle>Data reset, sample not loaded</AlertTitle>
                  <AlertDescription className="text-foreground">
                    {resetState.message}
                  </AlertDescription>
                </Alert>
              )}
              {resetState.status === "error" && resetState.message && (
                <Alert variant="destructive" role="alert">
                  <CircleExclamationPoint aria-hidden="true" />
                  <AlertTitle>Reset failed</AlertTitle>
                  <AlertDescription>{resetState.message}</AlertDescription>
                </Alert>
              )}

              <div className="space-y-2 rounded-lg border bg-muted/30 p-3">
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="confirmReset"
                    checked={confirmReset}
                    onChange={(event) => setConfirmReset(event.target.checked)}
                    disabled={resetPending}
                    className="mt-0.5 size-4 shrink-0 accent-red-600"
                  />
                  <span>
                    I understand all products, stock movements, notifications, reports and demand
                    history will be deleted.
                  </span>
                </label>
                <label className="flex items-start gap-2 text-sm">
                  <input
                    type="checkbox"
                    name="loadSample"
                    checked={loadSample}
                    onChange={(event) => setLoadSample(event.target.checked)}
                    disabled={resetPending}
                    className="mt-0.5 size-4 shrink-0 accent-emerald-600"
                  />
                  <span>Load the 9-SKU sample after reset (60 months of history)</span>
                </label>
              </div>

              <Button type="submit" variant="destructive" disabled={!confirmReset || resetPending}>
                {resetPending ? (
                  <>
                    <LoaderCircle className="animate-spin" aria-hidden="true" />
                    Resetting...
                  </>
                ) : (
                  <>
                    <RotateCcw aria-hidden="true" />
                    Reset data
                  </>
                )}
              </Button>
            </form>
          ) : (
            <p className="rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
              Only administrators can reset the workspace to its initial state.
            </p>
          )}
        </section>
      </CardContent>
    </Card>
  );
}
