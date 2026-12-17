import { Suspense } from "react";
import Link from "next/link";
import { Boxes, ShieldCheck } from "lucide-react";

import {
  SidebarNavSkeleton,
  SidebarSessionNav,
} from "@/components/layout/session-chrome";
import { Badge } from "@/components/ui/badge";

export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5">
      <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-emerald-600 text-white shadow-sm">
        <Boxes className="size-5" aria-hidden="true" />
      </span>
      <span className="leading-tight">
        <span className="block text-sm font-semibold tracking-tight">Inventory Monitor</span>
        {!compact && (
          <span className="block text-xs text-muted-foreground">MCS313 · Advanced Java</span>
        )}
      </span>
    </Link>
  );
}

export function AppSidebar() {
  return (
    <div className="flex h-full flex-col gap-8 px-4 py-6">
      <BrandMark />
      <Suspense fallback={<SidebarNavSkeleton />}>
        <SidebarSessionNav />
      </Suspense>
      <div className="mt-auto rounded-xl border bg-muted/40 p-3">
        <p className="flex items-center gap-1.5 text-xs font-medium">
          <ShieldCheck className="size-3.5 text-emerald-600" aria-hidden="true" />
          Secure session
        </p>
        <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
          The JWT is stored in an httpOnly cookie and verified by Spring Boot on every
          request.
        </p>
        <Badge variant="secondary" className="mt-3">
          Local development
        </Badge>
      </div>
    </div>
  );
}
