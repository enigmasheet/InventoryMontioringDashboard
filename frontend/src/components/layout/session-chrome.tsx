import { LogOut } from "lucide-react";

import { logoutAction } from "@/app/actions/auth";
import { SideNav } from "@/components/layout/side-nav";
import { NAV_GROUPS } from "@/components/layout/nav-items";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { requireSessionToken, requireUser } from "@/lib/auth";
import { getUnreadNotificationCountForShell } from "@/lib/notifications";

const ROLE_LABELS = {
  ADMIN: "Administrator",
  STAFF: "Staff",
} as const;

function initialsFor(fullName: string, username: string): string {
  const initials = fullName
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
  return initials || username.slice(0, 2).toUpperCase();
}

/** Deterministic placeholder for the signed-in header controls. */
export function HeaderUserSkeleton() {
  return (
    <div className="flex items-center gap-3" aria-hidden="true" data-testid="header-user-skeleton">
      <div className="hidden space-y-1.5 sm:block">
        <Skeleton className="h-4 w-24" />
        <Skeleton className="h-3 w-32" />
      </div>
      <Skeleton className="size-9 rounded-full" />
      <Skeleton className="h-8 w-[4.75rem] rounded-md" />
    </div>
  );
}

/**
 * Session-dependent header controls. Streams in behind Suspense so the rest of
 * the shell can render before Spring Boot verifies the cookie.
 */
export async function HeaderUser() {
  const user = await requireUser();

  return (
    <>
      <div className="hidden text-right sm:block">
        <p className="text-sm font-medium leading-tight">{user.fullName}</p>
        <p className="text-xs text-muted-foreground">
          {ROLE_LABELS[user.role]} · @{user.username}
        </p>
      </div>
      <span
        aria-hidden="true"
        className="grid size-9 place-items-center rounded-full bg-emerald-600/10 text-sm font-semibold text-emerald-700 dark:text-emerald-400"
      >
        {initialsFor(user.fullName, user.username)}
      </span>
      <form action={logoutAction}>
        <Button type="submit" variant="outline" size="sm">
          <LogOut aria-hidden="true" />
          <span className="hidden sm:inline">Sign out</span>
          <span className="sr-only sm:hidden">Sign out</span>
        </Button>
      </form>
    </>
  );
}

/** Deterministic placeholder matching the navigation groups in SideNav. */
export function SidebarNavSkeleton() {
  return (
    <div className="flex flex-col gap-6" aria-hidden="true" data-testid="sidebar-nav-skeleton">
      {NAV_GROUPS.map((group) => (
        <div key={group.label}>
          <p className="px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {group.label}
          </p>
          <ul className="mt-2 space-y-1">
            {group.items.map((item) => (
              <li key={item.href}>
                <Skeleton className="h-8 w-full rounded-lg" />
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}

/** Deterministic placeholder for the mobile navigation row. */
export function MobileNavSkeleton() {
  return (
    <div className="flex items-center gap-2" aria-hidden="true" data-testid="mobile-nav-skeleton">
      <Skeleton className="h-6 w-16 rounded-md" />
      <Skeleton className="h-6 w-20 rounded-md" />
      <Skeleton className="h-6 w-16 rounded-md" />
      <Skeleton className="h-6 w-20 rounded-md" />
    </div>
  );
}

export async function SidebarSessionNav() {
  const token = await requireSessionToken();
  const unreadCount = await getUnreadNotificationCountForShell(token);

  return <SideNav variant="sidebar" unreadCount={unreadCount} />;
}

export async function MobileSessionNav() {
  const token = await requireSessionToken();
  const unreadCount = await getUnreadNotificationCountForShell(token);

  return <SideNav variant="mobile" unreadCount={unreadCount} />;
}
