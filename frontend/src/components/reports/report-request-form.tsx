"use client";

import { useActionState, useState } from "react";
import {
  ArrowLeftRight,
  CircleCheck,
  CircleExclamationPoint,
  FileSpreadsheet,
  LoaderCircle,
  TriangleAlert,
} from "lucide-react";

import { requestReportAction, type ReportRequestState } from "@/app/actions/reports";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { ReportType } from "@/lib/api-types";
import { cn } from "@/lib/utils";

const initialState: ReportRequestState = { status: "idle" };

const REPORT_OPTIONS: {
  value: ReportType;
  label: string;
  description: string;
  icon: typeof FileSpreadsheet;
}[] = [
  {
    value: "INVENTORY_SUMMARY",
    label: "Inventory summary",
    description: "Snapshot of every product with stock levels, value, and status.",
    icon: FileSpreadsheet,
  },
  {
    value: "STOCK_MOVEMENTS",
    label: "Stock movements",
    description: "Chronological ledger of stock in, stock out, and adjustments.",
    icon: ArrowLeftRight,
  },
  {
    value: "LOW_STOCK",
    label: "Low stock",
    description: "Products at or below their minimum level with shortfall and restock value.",
    icon: TriangleAlert,
  },
];

export function ReportRequestForm() {
  const [state, formAction, pending] = useActionState(requestReportAction, initialState);
  const [selected, setSelected] = useState<ReportType>("INVENTORY_SUMMARY");
  // React resets the form after a Server Action finishes. Remounting the radios
  // on submit aligns their defaultChecked with `selected` so the visible choice
  // survives the reset instead of snapping back to the first option.
  const [submission, setSubmission] = useState(0);

  return (
    <Card id="new-report">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-emerald-600/10 text-emerald-700 dark:text-emerald-400">
            <FileSpreadsheet className="size-4" aria-hidden="true" />
          </span>
          Generate a CSV report
        </CardTitle>
        <CardDescription>
          The request returns immediately as a queued job. A bounded worker pool builds the file
          in the background while you keep working.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <form
          action={formAction}
          onSubmit={() => setSubmission((value) => value + 1)}
          className="space-y-4"
        >
          {state.status === "success" && state.message && (
            <Alert role="status" className="border-emerald-600/30 bg-emerald-600/5">
              <CircleCheck className="text-emerald-600" aria-hidden="true" />
              <AlertDescription className="text-foreground">{state.message}</AlertDescription>
            </Alert>
          )}
          {state.status === "error" && state.message && (
            <Alert variant="destructive">
              <CircleExclamationPoint aria-hidden="true" />
              <AlertDescription>{state.message}</AlertDescription>
            </Alert>
          )}

          <fieldset key={submission} className="space-y-2">
            <legend className="mb-2 text-sm font-medium">Report type</legend>
            {REPORT_OPTIONS.map((option) => {
              const Icon = option.icon;
              const active = selected === option.value;
              const inputId = `report-type-${option.value.toLowerCase()}`;
              return (
                <label
                  key={option.value}
                  htmlFor={inputId}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors has-[:focus-visible]:ring-[3px] has-[:focus-visible]:ring-ring/50",
                    active ? "border-emerald-600/50 bg-emerald-600/5" : "hover:bg-muted/40",
                    pending && "cursor-not-allowed opacity-70",
                  )}
                >
                  <input
                    id={inputId}
                    type="radio"
                    name="type"
                    value={option.value}
                    defaultChecked={active}
                    onChange={() => setSelected(option.value)}
                    disabled={pending}
                    className="mt-0.5 size-4 shrink-0 accent-emerald-600"
                  />
                  <span className="min-w-0 space-y-0.5">
                    <span className="flex items-center gap-1.5 text-sm font-medium">
                      <Icon className="size-3.5 text-muted-foreground" aria-hidden="true" />
                      {option.label}
                    </span>
                    <span className="block text-xs text-muted-foreground">
                      {option.description}
                    </span>
                  </span>
                </label>
              );
            })}
          </fieldset>

          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? (
              <>
                <LoaderCircle className="animate-spin" aria-hidden="true" />
                Queueing…
              </>
            ) : (
              <>
                <FileSpreadsheet aria-hidden="true" />
                Generate CSV report
              </>
            )}
          </Button>
          <p className="text-xs text-muted-foreground">
            Files are generated from the latest committed stock data and can be downloaded here
            once the job completes.
          </p>
        </form>
      </CardContent>
    </Card>
  );
}
