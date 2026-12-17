import {
  Activity,
  CircleCheck,
  CircleExclamationPoint,
  Clock,
  RefreshCw,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { MonitorRunStatus, MonitorStatusResponse } from "@/lib/api-types";
import { formatTimestamp } from "@/lib/format";
import { cn } from "@/lib/utils";

interface MonitorStatusCardProps {
  status: MonitorStatusResponse | null;
}

const numberFormatter = new Intl.NumberFormat("en-US");

function formatDuration(milliseconds: number): string {
  if (!Number.isFinite(milliseconds) || milliseconds < 0) {
    return "—";
  }
  if (milliseconds < 1000) {
    return `${Math.round(milliseconds)} ms`;
  }
  return `${(milliseconds / 1000).toFixed(1)} s`;
}

function RunMetrics({ run }: { run: MonitorRunStatus }) {
  const failed = run.outcome === "FAILED";
  return (
    <div
      className={cn(
        "rounded-lg border p-3",
        failed
          ? "border-destructive/30 bg-destructive/5"
          : "border-emerald-600/30 bg-emerald-600/5",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-sm font-medium">
          {failed ? (
            <CircleExclamationPoint className="size-4 text-destructive" aria-hidden="true" />
          ) : (
            <CircleCheck className="size-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
          )}
          Run #{run.runNumber} {failed ? "failed" : "succeeded"}
        </p>
        <Badge variant={failed ? "destructive" : "secondary"}>
          {failed ? "Failed" : "Success"}
        </Badge>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {formatTimestamp(run.startedAt)} — {formatDuration(run.durationMs)}
      </p>
      {failed && run.errorMessage && (
        <p
          role="alert"
          className="mt-2 rounded-md bg-destructive/10 px-2.5 py-1.5 font-mono text-xs break-words text-destructive"
        >
          {run.errorMessage}
        </p>
      )}
      <dl className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
        <div>
          <dt className="text-muted-foreground">Evaluated</dt>
          <dd className="font-medium tabular-nums">{numberFormatter.format(run.evaluated)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Created</dt>
          <dd className="font-medium tabular-nums">{numberFormatter.format(run.created)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Resolved</dt>
          <dd className="font-medium tabular-nums">{numberFormatter.format(run.resolved)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Skipped</dt>
          <dd className="font-medium tabular-nums">{numberFormatter.format(run.skipped)}</dd>
        </div>
      </dl>
    </div>
  );
}

/**
 * Admin-only stock monitor overview. Rendered on the server only for ADMIN
 * users; the backend endpoint enforces the same role check.
 */
export function MonitorStatusCard({ status }: MonitorStatusCardProps) {
  return (
    <Card className="mt-4">
      <CardHeader>
        <div className="flex flex-wrap items-start justify-between gap-2">
          <div className="space-y-1.5">
            <CardTitle className="flex items-center gap-2 text-base">
              <span className="grid size-7 place-items-center rounded-lg bg-sky-600/10 text-sky-700 dark:text-sky-400">
                <Activity className="size-4" aria-hidden="true" />
              </span>
              Stock monitor
              <Badge variant="outline">Admin</Badge>
            </CardTitle>
            <CardDescription>
              Scheduled monitor configuration and the latest pass tracked in this API process.
              Counts reset when the backend restarts.
            </CardDescription>
          </div>
          {status && (
            <Badge variant={status.enabled ? "default" : "outline"}>
              {status.enabled ? "Enabled" : "Disabled"}
            </Badge>
          )}
        </div>
      </CardHeader>
      <CardContent className="space-y-3">
        {status === null ? (
          <p className="rounded-lg border border-dashed px-4 py-6 text-center text-sm text-muted-foreground">
            Stock monitor status is temporarily unavailable. The alert feed above is unaffected.
          </p>
        ) : (
          <>
            <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-lg border bg-muted/30 p-3">
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <RefreshCw className="size-3.5" aria-hidden="true" />
                  Interval
                </dt>
                <dd className="mt-1 font-medium tabular-nums">
                  {formatDuration(status.intervalMs)}
                </dd>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <dt className="flex items-center gap-1.5 text-xs text-muted-foreground">
                  <Clock className="size-3.5" aria-hidden="true" />
                  Initial delay
                </dt>
                <dd className="mt-1 font-medium tabular-nums">
                  {formatDuration(status.initialDelayMs)}
                </dd>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <dt className="text-xs text-muted-foreground">Runs since start</dt>
                <dd className="mt-1 font-medium tabular-nums">
                  {numberFormatter.format(status.totalRuns)}
                </dd>
              </div>
              <div className="rounded-lg border bg-muted/30 p-3">
                <dt className="text-xs text-muted-foreground">Scheduling</dt>
                <dd className="mt-1 font-medium">
                  {status.enabled ? "Automatic" : "Manual only"}
                </dd>
              </div>
            </dl>
            {status.lastRun ? (
              <RunMetrics run={status.lastRun} />
            ) : (
              <p className="rounded-lg border border-dashed px-3 py-4 text-center text-xs text-muted-foreground">
                No monitor pass has completed in this process yet.
              </p>
            )}
          </>
        )}
      </CardContent>
    </Card>
  );
}
