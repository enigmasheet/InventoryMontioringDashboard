import Link from "next/link";
import { Boxes } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center px-4 py-12">
      <div className="w-full max-w-md text-center">
        <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-emerald-600 text-white shadow-sm">
          <Boxes className="size-6" aria-hidden="true" />
        </span>
        <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-muted-foreground">
          404
        </p>
        <h1 className="mt-2 text-2xl font-semibold tracking-tight">Page not found</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          The page you requested does not exist in the dashboard.
        </p>
        <Link href="/dashboard" className={buttonVariants({ size: "lg", className: "mt-6 h-9" })}>
          Back to dashboard
        </Link>
      </div>
    </main>
  );
}
