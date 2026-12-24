"use client";

import { useActionState, useCallback, useState } from "react";
import {
  CircleCheck,
  CircleExclamationPoint,
  LoaderCircle,
  RotateCcw,
  TriangleAlert,
} from "lucide-react";

import {
  resetDemoDataAction,
  type DemoResetState,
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

const INITIAL_RESET_STATE: DemoResetState = { status: "idle" };

interface DemoResetPanelProps {
  canReset: boolean;
}

export function DemoResetPanel({ canReset }: DemoResetPanelProps) {
  const [confirmReset, setConfirmReset] = useState(false);
  const [loadSample, setLoadSample] = useState(false);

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

  return (
    <Card id="reset-demo-data">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <span className="grid size-7 place-items-center rounded-lg bg-red-600/10 text-red-700 dark:text-red-400">
            <RotateCcw className="size-4" aria-hidden="true" />
          </span>
          Reset demo data
        </CardTitle>
        <CardDescription>
          Restore the workspace to its initial empty state before a demo. Users are preserved so
          the current administrator session stays valid. Loading the sample afterwards also seeds
          demand history and stock movements for the forecast and analytics views.
        </CardDescription>
      </CardHeader>
      <CardContent>
        <section aria-labelledby="demo-reset-heading" className="space-y-3">
          <div>
            <h3 id="demo-reset-heading" className="text-sm font-semibold">
              Reset to initial state
            </h3>
            <p className="text-xs text-muted-foreground">
              Deletes all products, categories, suppliers, stock movements, notifications, reports
              and demand history, and restarts their IDs at 1. The administrator login and database
              schema are kept. This cannot be undone.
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
                  <span>
                    Load the 14-SKU sample after reset (60 months of history and seeded stock)
                  </span>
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
