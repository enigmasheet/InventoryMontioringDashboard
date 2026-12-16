import type { ReactNode } from "react";
import { LogOut } from "lucide-react";

import { logoutAction } from "@/app/actions/auth";
import { AppSidebar, BrandMark } from "@/components/layout/app-sidebar";
import { SideNav } from "@/components/layout/side-nav";
import { Button } from "@/components/ui/button";
import { requireSessionToken, requireUser } from "@/lib/auth";
import { getUnreadNotificationCountSafe } from "@/lib/notifications";

/**
 * Every route in this group is authenticated, so there is no meaningful static
 * shell to prerender. Opting out of instant-navigation validation lets the
 * layout verify the httpOnly session before rendering the page.
 */
export const instant = false;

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

export default async function AppLayout({ children }: { children: ReactNode }) {
  const [user, token] = await Promise.all([requireUser(), requireSessionToken()]);
  const unreadCount = await getUnreadNotificationCountSafe(token);
  const initials = initialsFor(user.fullName, user.username);

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="hidden border-r bg-sidebar lg:sticky lg:top-0 lg:block lg:h-screen">
        <AppSidebar unreadCount={unreadCount} />
      </aside>

      <div className="flex min-h-screen flex-col">
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur lg:px-8">
          <div className="lg:hidden">
            <BrandMark compact />
          </div>
          <div className="hidden lg:block">
            <p className="text-sm font-medium">Inventory operations</p>
            <p className="text-xs text-muted-foreground">
              MCS313 · Inventory Monitoring Dashboard
            </p>
          </div>

          <div className="ml-auto flex items-center gap-3">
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
              {initials}
            </span>
            <form action={logoutAction}>
              <Button type="submit" variant="outline" size="sm">
                <LogOut aria-hidden="true" />
                <span className="hidden sm:inline">Sign out</span>
                <span className="sr-only sm:hidden">Sign out</span>
              </Button>
            </form>
          </div>
        </header>

        <div className="border-b px-4 py-2 lg:hidden">
          <SideNav variant="mobile" unreadCount={unreadCount} />
        </div>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
