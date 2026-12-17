import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Bell,
  BellRing,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleCheck,
  CircleExclamationPoint,
  History,
  PackagePlus,
  SearchX,
  TriangleAlert,
} from "lucide-react";

import { MarkAllReadButton } from "@/components/notifications/mark-all-read-button";
import { MarkReadButton } from "@/components/notifications/mark-read-button";
import { MonitorStatusCard } from "@/components/notifications/monitor-status-card";
import { PageHeader } from "@/components/layout/page-header";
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
  MonitorStatusResponse,
  NotificationItem,
  NotificationSeverity,
  NotificationStatus,
  PageResponse,
} from "@/lib/api-types";
import { requireSessionToken, requireUser } from "@/lib/auth";
import { formatTimestamp } from "@/lib/format";
import {
  getMonitorStatusSafe,
  getUnreadNotificationCount,
  listNotifications,
} from "@/lib/notifications";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Notifications",
};

const PAGE_SIZE = 10;

const SEVERITY_META: Record<
  NotificationSeverity,
  { label: string; icon: typeof TriangleAlert; iconClassName: string; badgeClassName: string }
> = {
  OUT_OF_STOCK: {
    label: "Out of stock",
    icon: CircleExclamationPoint,
    iconClassName: "bg-destructive/10 text-destructive",
    badgeClassName: "border-destructive/30 bg-destructive/10 text-destructive",
  },
  LOW_STOCK: {
    label: "Low stock",
    icon: TriangleAlert,
    iconClassName: "bg-amber-600/10 text-amber-700 dark:text-amber-400",
    badgeClassName: "border-amber-600/30 bg-amber-600/10 text-amber-700 dark:text-amber-400",
  },
};

const FILTERS: { label: string; status?: NotificationStatus; href: string }[] = [
  { label: "All", href: "/notifications" },
  { label: "Unread", status: "UNREAD", href: "/notifications?status=UNREAD" },
  { label: "Read", status: "READ", href: "/notifications?status=READ" },
  { label: "Resolved", status: "RESOLVED", href: "/notifications?status=RESOLVED" },
];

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

function parseStatus(raw: string): NotificationStatus | undefined {
  return raw === "UNREAD" || raw === "READ" || raw === "RESOLVED" ? raw : undefined;
}

function notificationHref(status: NotificationStatus | undefined, page = 1): string {
  const query = new URLSearchParams();
  if (status !== undefined) {
    query.set("status", status);
  }
  if (page > 1) {
    query.set("page", String(page));
  }
  const queryString = query.toString();
  return queryString ? `/notifications?${queryString}` : "/notifications";
}

export default async function NotificationsPage(props: PageProps<"/notifications">) {
  const [user, token] = await Promise.all([requireUser(), requireSessionToken()]);
  const params = await props.searchParams;

  const status = parseStatus(firstValue(params.status));
  const page = parsePage(firstValue(params.page));

  let result: PageResponse<NotificationItem>;
  let unreadCount: number;
  let monitorStatus: MonitorStatusResponse | null = null;
  try {
    const [notificationPage, unread, monitor] = await Promise.all([
      listNotifications({ status, page: page - 1, size: PAGE_SIZE }, token),
      getUnreadNotificationCount(token),
      user.role === "ADMIN" ? getMonitorStatusSafe(token) : Promise.resolve(null),
    ]);
    result = notificationPage;
    unreadCount = unread;
    monitorStatus = monitor;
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

  const emptyTitle = outOfRange
    ? "This page is empty"
    : status === "UNREAD"
      ? "No unread notifications"
      : status === "READ"
        ? "No read notifications"
        : status === "RESOLVED"
          ? "No resolved notifications"
          : "No notifications yet";
  const emptyDescription = outOfRange
    ? "There are fewer pages than requested. Jump to the last page to keep browsing."
    : status === "UNREAD"
      ? "Everything has been reviewed. New alerts will appear here after the next monitor run."
      : status === "READ"
        ? "Alerts you acknowledge are kept here as a history of low-stock warnings."
        : status === "RESOLVED"
          ? "Alerts are resolved automatically when stock recovers above the minimum level. They appear here once the monitor or a stock movement confirms the recovery."
          : "The scheduled stock monitor checks products at or below their minimum stock level every minute by default. Low-stock and out-of-stock alerts appear here as soon as they are raised.";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Notifications"
        description="Low-stock and out-of-stock alerts persisted by the stock monitor, newest first. Review an alert, mark it as read once you have acted on it, and let the monitor resolve it automatically when stock recovers."
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={unreadCount > 0 ? "destructive" : "outline"}>
              <BellRing aria-hidden="true" />
              {unreadCount} unread
            </Badge>
            {unreadCount > 0 && <MarkAllReadButton unreadCount={unreadCount} />}
          </div>
        }
      />

      <section aria-labelledby="notifications-heading" className="min-w-0">
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1.5">
                <CardTitle id="notifications-heading">Alert feed</CardTitle>
                <CardDescription>
                  {status === undefined
                    ? "All persisted alerts, newest first."
                    : status === "UNREAD"
                      ? "Alerts that still need review."
                      : status === "READ"
                        ? "Alerts that have been acknowledged while stock is still low."
                        : "Alerts resolved after stock recovered above the minimum level."}
                </CardDescription>
              </div>
              <nav aria-label="Filter notifications" className="flex flex-wrap items-center gap-1.5">
                {FILTERS.map((filter) => {
                  const active = filter.status === status;
                  return (
                    <Link
                      key={filter.label}
                      href={filter.href}
                      aria-current={active ? "page" : undefined}
                      className={buttonVariants({
                        variant: active ? "default" : "outline",
                        size: "sm",
                      })}
                    >
                      {filter.label}
                    </Link>
                  );
                })}
              </nav>
            </div>
          </CardHeader>

          <CardContent className={hasRows ? "px-0" : undefined}>
            {hasRows ? (
              <ul aria-label="Notifications" className="divide-y border-t">
                {result.content.map((notification) => {
                  const meta = SEVERITY_META[notification.severity];
                  const SeverityIcon = meta.icon;
                  const unread = notification.status === "UNREAD";
                  const resolved = notification.status === "RESOLVED";
                  return (
                    <li
                      key={notification.id}
                      className={cn(
                        "flex flex-col gap-4 px-4 py-4 sm:flex-row sm:items-start sm:justify-between",
                        unread && "bg-muted/30",
                      )}
                    >
                      <div className="flex min-w-0 items-start gap-3">
                        <span
                          className={cn(
                            "mt-0.5 grid size-9 shrink-0 place-items-center rounded-full",
                            meta.iconClassName,
                          )}
                        >
                          <SeverityIcon className="size-4" aria-hidden="true" />
                        </span>
                        <div className="min-w-0 space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline" className={meta.badgeClassName}>
                              {meta.label}
                            </Badge>
                            <Badge
                              variant={unread ? "default" : resolved ? "outline" : "secondary"}
                              className={
                                resolved
                                  ? "border-emerald-600/30 bg-emerald-600/10 text-emerald-700 dark:text-emerald-400"
                                  : undefined
                              }
                            >
                              {unread ? "Unread" : resolved ? "Resolved" : "Read"}
                            </Badge>
                            <span className="text-xs text-muted-foreground">
                              {formatTimestamp(notification.createdAt)}
                            </span>
                          </div>
                          <p
                            className={cn(
                              "text-sm",
                              unread ? "font-medium" : "text-muted-foreground",
                            )}
                          >
                            {notification.message}
                          </p>
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                            <span>
                              <span className="font-mono">{notification.productSku}</span>
                              {" · "}
                              {notification.productName}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>
                              {notification.quantity} on hand vs minimum {notification.threshold}
                            </span>
                            {!unread && notification.readAt && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1">
                                  <Check className="size-3.5" aria-hidden="true" />
                                  Read {formatTimestamp(notification.readAt)}
                                </span>
                              </>
                            )}
                            {resolved && notification.resolvedAt && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                  <CircleCheck className="size-3.5" aria-hidden="true" />
                                  Resolved {formatTimestamp(notification.resolvedAt)}
                                </span>
                              </>
                            )}
                          </div>
                          <div className="pt-0.5 text-xs">
                            <Link
                              href={`/stock?productId=${notification.productId}`}
                              className="inline-flex items-center gap-1 font-medium text-emerald-700 underline-offset-4 hover:underline dark:text-emerald-400"
                            >
                              <History className="size-3.5" aria-hidden="true" />
                              View stock history
                            </Link>
                          </div>
                        </div>
                      </div>
                      {unread && (
                        <div className="shrink-0 pl-12 sm:pl-0">
                          <MarkReadButton
                            notificationId={notification.id}
                            productName={notification.productName}
                          />
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            ) : (
              <div className="flex flex-col items-center justify-center gap-3 px-4 py-12 text-center">
                <span className="grid size-11 place-items-center rounded-full bg-muted text-muted-foreground">
                  {status !== undefined && !outOfRange ? (
                    <SearchX className="size-5" aria-hidden="true" />
                  ) : (
                    <Bell className="size-5" aria-hidden="true" />
                  )}
                </span>
                <div className="space-y-1">
                  <p className="font-medium">{emptyTitle}</p>
                  <p className="mx-auto max-w-md text-sm text-muted-foreground">
                    {emptyDescription}
                  </p>
                </div>
                {outOfRange ? (
                  <Link
                    href={notificationHref(status, totalPages)}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Go to page {totalPages}
                  </Link>
                ) : status !== undefined ? (
                  <Link
                    href="/notifications"
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    View all notifications
                  </Link>
                ) : (
                  <Link
                    href="/products"
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    <PackagePlus aria-hidden="true" />
                    Go to products
                  </Link>
                )}
              </div>
            )}
          </CardContent>

          {hasRows && (
            <CardFooter className="flex-wrap justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                Showing {startIndex}–{endIndex} of {result.totalElements}
              </p>
              <nav aria-label="Notifications pagination" className="flex items-center gap-2">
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
                    href={notificationHref(status, currentPage - 1)}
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
                    href={notificationHref(status, currentPage + 1)}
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
              <span className="grid size-7 place-items-center rounded-lg bg-amber-600/10 text-amber-700 dark:text-amber-400">
                <CircleExclamationPoint className="size-4" aria-hidden="true" />
              </span>
              How alerts are raised
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-2 text-sm text-muted-foreground">
            <p>
              <span className="font-medium text-foreground">Out of stock takes precedence.</span>{" "}
              Any product with zero units on hand is persisted as an out-of-stock alert, regardless
              of its minimum level.
            </p>
            <p>
              <span className="font-medium text-foreground">Low stock.</span> When units remain but
              the quantity is at or below the product&apos;s minimum stock level, the alert is
              persisted as low stock with the quantity and threshold captured at that moment.
            </p>
            <p>
              <span className="font-medium text-foreground">Alerts resolve automatically.</span>{" "}
              When stock recovers above the minimum level, the next monitor pass or committed stock
              movement resolves every active alert for that product. Resolved alerts leave the
              unread count and keep their original read timestamp if they were acknowledged.
            </p>
            <p>
              <span className="font-medium text-foreground">One unread alert per product.</span> The
              scheduled monitor runs every minute by default and skips products that already have an
              unread alert. After you mark an alert read, it stays acknowledged until a stock
              movement changes the product; if it drops again later, a fresh unread alert is raised.
            </p>
          </CardContent>
        </Card>

        {user.role === "ADMIN" && <MonitorStatusCard status={monitorStatus} />}
      </section>
    </div>
  );
}
