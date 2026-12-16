import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowLeftRight,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleX,
  Clock,
  FileChartColumn,
  FileDown,
  FileSpreadsheet,
  ListChecks,
  LoaderCircle,
  SearchX,
  TriangleAlert,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { ReportAutoRefresh } from "@/components/reports/report-auto-refresh";
import { ReportRequestForm } from "@/components/reports/report-request-form";
import { Alert, AlertDescription } from "@/components/ui/alert";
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
import { ApiError } from "@/lib/api";
import type {
  PageResponse,
  ReportJob,
  ReportStatus,
  ReportType,
} from "@/lib/api-types";
import { requireSessionToken } from "@/lib/auth";
import { formatTimestamp } from "@/lib/format";
import { listReports } from "@/lib/reports";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Reports",
};

const PAGE_SIZE = 10;

const TYPE_META: Record<
  ReportType,
  { label: string; icon: typeof FileSpreadsheet; iconClassName: string }
> = {
  INVENTORY_SUMMARY: {
    label: "Inventory summary",
    icon: FileSpreadsheet,
    iconClassName: "bg-emerald-600/10 text-emerald-700 dark:text-emerald-400",
  },
  STOCK_MOVEMENTS: {
    label: "Stock movements",
    icon: ArrowLeftRight,
    iconClassName: "bg-sky-600/10 text-sky-700 dark:text-sky-400",
  },
  LOW_STOCK: {
    label: "Low stock",
    icon: TriangleAlert,
    iconClassName: "bg-amber-600/10 text-amber-700 dark:text-amber-400",
  },
};

const STATUS_META: Record<
  ReportStatus,
  { label: string; icon: typeof Clock; badgeClassName: string }
> = {
  PENDING: {
    label: "Queued",
    icon: Clock,
    badgeClassName: "border-slate-500/30 bg-slate-500/10 text-slate-700 dark:text-slate-300",
  },
  PROCESSING: {
    label: "Generating",
    icon: LoaderCircle,
    badgeClassName: "border-sky-600/30 bg-sky-600/10 text-sky-700 dark:text-sky-400",
  },
  COMPLETED: {
    label: "Completed",
    icon: CircleCheck,
    badgeClassName:
      "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400",
  },
  FAILED: {
    label: "Failed",
    icon: CircleX,
    badgeClassName: "border-destructive/30 bg-destructive/10 text-destructive",
  },
};

const DOWNLOAD_ERRORS = {
  "not-found": "That report could not be found. It may have been removed — refresh the history and try again.",
  "not-ready":
    "That report is not ready to download. It may still be generating, or it may have failed — check its status in the report history and try again.",
  unavailable:
    "Unable to reach the inventory API to download the report. Check that the backend is running and try again.",
  failed: "The report file could not be downloaded. Request a new report and try again.",
} as const;

type DownloadErrorCode = keyof typeof DOWNLOAD_ERRORS;

function firstValue(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : value) ?? "";
}

function parsePage(raw: string): number {
  if (!/^[1-9]\d*$/.test(raw)) {
    return 1;
  }
  const parsed = Number(raw);
  return Number.isSafeInteger(parsed) ? parsed : 1;
}

function parseDownloadError(raw: string): DownloadErrorCode | undefined {
  return Object.keys(DOWNLOAD_ERRORS).includes(raw) ? (raw as DownloadErrorCode) : undefined;
}

function reportsHref(page = 1): string {
  return page > 1 ? `/reports?page=${page}` : "/reports";
}

function formatRowCount(rowCount: number | null | undefined): string {
  if (rowCount === undefined || rowCount === null) {
    return "Row count unavailable";
  }
  if (rowCount === 0) {
    return "0 data rows (header only)";
  }
  return rowCount === 1 ? "1 data row" : `${rowCount} data rows`;
}

export default async function ReportsPage(props: PageProps<"/reports">) {
  const token = await requireSessionToken();
  const params = await props.searchParams;

  const page = parsePage(firstValue(params.page));
  const downloadError = parseDownloadError(firstValue(params.error));

  let result: PageResponse<ReportJob>;
  try {
    result = await listReports({ page: page - 1, size: PAGE_SIZE }, token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      redirect("/login");
    }
    throw error;
  }

  const totalPages = result.totalPages;
  const currentPage = result.page + 1;
  const outOfRange = result.content.length === 0 && currentPage > 1 && totalPages > 0;
  const hasRows = result.content.length > 0;
  const startIndex = hasRows ? result.page * result.size + 1 : 0;
  const endIndex = result.page * result.size + result.content.length;
  const activeCount = result.content.filter(
    (job) => job.status === "PENDING" || job.status === "PROCESSING",
  ).length;
  const downloadErrorMessage = downloadError ? DOWNLOAD_ERRORS[downloadError] : undefined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reports"
        description="Request CSV snapshots of inventory and stock activity. Generation runs asynchronously on a bounded worker pool, so requests return immediately and finished files stay downloadable from the job history."
        actions={
          <div className="flex flex-col items-start gap-2 sm:items-end">
            <Badge variant="outline">
              <FileChartColumn aria-hidden="true" />
              {result.totalElements} {result.totalElements === 1 ? "report" : "reports"}
            </Badge>
            <ReportAutoRefresh activeCount={activeCount} />
          </div>
        }
      />

      {downloadErrorMessage && (
        <Alert variant="destructive">
          <CircleX aria-hidden="true" />
          <AlertDescription>{downloadErrorMessage}</AlertDescription>
        </Alert>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_24rem] xl:grid-cols-[minmax(0,1fr)_27rem]">
        <section aria-labelledby="report-history-heading" className="min-w-0">
          <Card>
            <CardHeader>
              <CardTitle id="report-history-heading">Report history</CardTitle>
              <CardDescription>
                Newest requests first. Completed jobs keep their CSV ready to download, while
                failed jobs show that generation did not finish so the request can be retried.
              </CardDescription>
            </CardHeader>

            <CardContent className={hasRows ? "px-0" : undefined}>
              {hasRows ? (
                <ul aria-label="Report jobs" className="divide-y border-t">
                  {result.content.map((job) => {
                    const typeMeta = TYPE_META[job.type];
                    const statusMeta = STATUS_META[job.status];
                    const TypeIcon = typeMeta.icon;
                    const StatusIcon = statusMeta.icon;
                    const inProgress = job.status === "PENDING" || job.status === "PROCESSING";
                    return (
                      <li
                        key={job.id}
                        className="flex flex-col gap-4 px-4 py-4 md:flex-row md:items-start md:justify-between"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <span
                            className={cn(
                              "mt-0.5 grid size-9 shrink-0 place-items-center rounded-full",
                              typeMeta.iconClassName,
                            )}
                          >
                            <TypeIcon className="size-4" aria-hidden="true" />
                          </span>
                          <div className="min-w-0 space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="text-sm font-medium">
                                {typeMeta.label}{" "}
                                <span className="font-normal text-muted-foreground">
                                  #{job.id}
                                </span>
                              </p>
                              <Badge variant="outline" className={statusMeta.badgeClassName}>
                                <StatusIcon
                                  className={cn(
                                    "size-3",
                                    job.status === "PROCESSING" && "animate-spin",
                                  )}
                                  aria-hidden="true"
                                />
                                {statusMeta.label}
                              </Badge>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                              <span className="inline-flex items-center gap-1">
                                <Clock className="size-3.5" aria-hidden="true" />
                                Requested {formatTimestamp(job.createdAt)}
                              </span>
                              {job.requestedBy && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>by {job.requestedBy}</span>
                                </>
                              )}
                              {job.startedAt && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>Started {formatTimestamp(job.startedAt)}</span>
                                </>
                              )}
                              {job.completedAt && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {job.status === "FAILED" ? "Failed" : "Completed"}{" "}
                                    {formatTimestamp(job.completedAt)}
                                  </span>
                                </>
                              )}
                            </div>

                            {job.status === "COMPLETED" && (
                              <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                                <span className="font-mono text-foreground">
                                  {job.fileName ?? "report.csv"}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{formatRowCount(job.rowCount)}</span>
                              </p>
                            )}

                            {job.status === "FAILED" && (
                              <p className="rounded-md bg-destructive/5 px-2 py-1 text-xs text-destructive">
                                {job.errorMessage ?? "Report generation failed."}
                              </p>
                            )}

                            {inProgress && (
                              <p className="text-xs text-muted-foreground">
                                {job.status === "PENDING"
                                  ? "Waiting for a report worker to pick up the job."
                                  : "Building the CSV file on a report worker."}{" "}
                                This page refreshes automatically.
                              </p>
                            )}
                          </div>
                        </div>

                        {job.status === "COMPLETED" && (
                          <div className="shrink-0 pl-12 md:pl-0">
                            <a
                              href={`/reports/${job.id}/download`}
                              download
                              className={buttonVariants({ variant: "outline", size: "sm" })}
                              aria-label={`Download ${typeMeta.label} report #${job.id} as CSV`}
                            >
                              <FileDown aria-hidden="true" />
                              Download CSV
                            </a>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center">
                  <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
                    {outOfRange ? (
                      <SearchX className="size-5" aria-hidden="true" />
                    ) : (
                      <FileChartColumn className="size-5" aria-hidden="true" />
                    )}
                  </span>
                  <div className="space-y-1">
                    <p className="font-medium">
                      {outOfRange ? "This page is empty" : "No reports yet"}
                    </p>
                    <p className="mx-auto max-w-md text-sm text-muted-foreground">
                      {outOfRange
                        ? "There are fewer pages than requested. Jump to the last page to keep browsing."
                        : "Choose a report type and request a CSV. The job appears here immediately as queued and the file becomes available as soon as generation completes."}
                    </p>
                  </div>
                  {outOfRange ? (
                    <Link
                      href={reportsHref(totalPages)}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Go to page {totalPages}
                    </Link>
                  ) : (
                    <a
                      href="#new-report"
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      <FileSpreadsheet aria-hidden="true" />
                      Request a report
                    </a>
                  )}
                </div>
              )}
            </CardContent>

            {hasRows && (
              <CardFooter className="flex-wrap justify-between gap-3">
                <p className="text-sm text-muted-foreground">
                  Showing {startIndex}–{endIndex} of {result.totalElements}
                </p>
                <nav aria-label="Report history pagination" className="flex items-center gap-2">
                  {result.first ? (
                    <span
                      aria-disabled="true"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "pointer-events-none opacity-50",
                      )}
                    >
                      <ChevronLeft aria-hidden="true" />
                      Previous
                    </span>
                  ) : (
                    <Link
                      href={reportsHref(currentPage - 1)}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      <ChevronLeft aria-hidden="true" />
                      Previous
                    </Link>
                  )}

                  <span className="px-1 text-xs text-muted-foreground" aria-live="polite">
                    Page {currentPage} of {Math.max(totalPages, 1)}
                  </span>

                  {result.last ? (
                    <span
                      aria-disabled="true"
                      className={cn(
                        buttonVariants({ variant: "outline", size: "sm" }),
                        "pointer-events-none opacity-50",
                      )}
                    >
                      Next
                      <ChevronRight aria-hidden="true" />
                    </span>
                  ) : (
                    <Link
                      href={reportsHref(currentPage + 1)}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Next
                      <ChevronRight aria-hidden="true" />
                    </Link>
                  )}
                </nav>
              </CardFooter>
            )}
          </Card>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <span className="grid size-7 place-items-center rounded-lg bg-sky-600/10 text-sky-700 dark:text-sky-400">
                  <ListChecks className="size-4" aria-hidden="true" />
                </span>
                How reports are generated
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-muted-foreground">
              <p>
                <span className="font-medium text-foreground">Queued, never blocking.</span> A
                request persists a PENDING job and returns 202 immediately. A bounded worker pool
                builds the CSV in the background using CompletableFuture.
              </p>
              <p>
                <span className="font-medium text-foreground">Safe CSV files.</span> Cells are
                quoted per RFC 4180 when they contain commas, quotes, or newlines, and text that
                starts with a spreadsheet formula trigger is prefixed with an apostrophe. Files
                are UTF-8 with CRLF line endings.
              </p>
              <p>
                <span className="font-medium text-foreground">Private downloads.</span> The
                browser downloads through the Next.js server, which attaches the JWT from the
                httpOnly cookie. Spring Boot checks the token and only serves COMPLETED jobs.
              </p>
              <p>
                <span className="font-medium text-foreground">Restart aware.</span> Jobs left
                queued by a restart are re-queued at startup; jobs interrupted mid-generation are
                marked failed so they can be requested again.
              </p>
            </CardContent>
          </Card>
        </section>

        <aside className="min-w-0 lg:sticky lg:top-24 lg:self-start">
          <ReportRequestForm />
        </aside>
      </div>
    </div>
  );
}
