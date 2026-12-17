import { Suspense, type ReactNode } from "react";

import { AppSidebar, BrandMark } from "@/components/layout/app-sidebar";
import {
  HeaderUser,
  HeaderUserSkeleton,
  MobileNavSkeleton,
  MobileSessionNav,
} from "@/components/layout/session-chrome";

/**
 * Authenticated shell. Session-dependent chrome streams behind Suspense so
 * navigations render the static layout immediately instead of blocking on the
 * Spring Boot session check; pages still enforce auth before loading data.
 */
export default function AppLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[16rem_1fr]">
      <aside className="hidden border-r bg-sidebar lg:sticky lg:top-0 lg:block lg:h-screen">
        <AppSidebar />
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
            <Suspense fallback={<HeaderUserSkeleton />}>
              <HeaderUser />
            </Suspense>
          </div>
        </header>

        <div className="border-b px-4 py-2 lg:hidden">
          <Suspense fallback={<MobileNavSkeleton />}>
            <MobileSessionNav />
          </Suspense>
        </div>

        <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 lg:px-8 lg:py-8">
          {children}
        </main>
      </div>
    </div>
  );
}
