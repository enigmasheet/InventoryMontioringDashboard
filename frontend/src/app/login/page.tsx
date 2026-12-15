import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BellRing, Boxes, ChartColumn, ShieldCheck } from "lucide-react";

import { getCurrentUser } from "@/lib/auth";
import { LoginForm } from "./login-form";

export const metadata: Metadata = {
  title: "Sign in",
};

/**
 * Reading the session cookie makes this route dynamic. Opting out of instant
 * navigation validation keeps the redirect below out of the static shell.
 */
export const instant = false;

const HIGHLIGHTS = [
  {
    icon: Boxes,
    title: "Real-time stock levels",
    description: "Track stock in, out, and adjustments with a complete movement history.",
  },
  {
    icon: BellRing,
    title: "Low-stock alerts",
    description: "Catch reorder points early with a scheduled monitor and persisted alerts.",
  },
  {
    icon: ChartColumn,
    title: "Inventory reports",
    description: "Generate CSV reports asynchronously and download them when they are ready.",
  },
];

export default async function LoginPage() {
  // A cookie can be expired or forged, so ask Spring Boot before skipping the
  // form. If the API is unreachable, still show the form and report the error on
  // submit instead of failing the whole page.
  const user = await getCurrentUser().catch(() => null);
  if (user) {
    redirect("/dashboard");
  }

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <section className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,rgba(16,185,129,0.22),transparent_55%),radial-gradient(ellipse_at_bottom_right,rgba(59,130,246,0.16),transparent_55%)]"
        />

        <div className="relative flex items-center gap-2.5">
          <span className="grid size-10 place-items-center rounded-xl bg-emerald-600 shadow-sm">
            <Boxes className="size-5" aria-hidden="true" />
          </span>
          <span className="leading-tight">
            <span className="block text-sm font-semibold tracking-tight">Inventory Monitor</span>
            <span className="block text-xs text-white/60">MCS313 · Advanced Java</span>
          </span>
        </div>

        <div className="relative max-w-lg">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-emerald-400">
            Inventory monitoring dashboard
          </p>
          <h1 className="mt-4 text-4xl font-semibold leading-tight tracking-tight">
            Inventory clarity, without the spreadsheet.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-white/70">
            A server-first Next.js dashboard over a Spring Boot and PostgreSQL API. Product,
            supplier, and stock data stays behind an authenticated server boundary.
          </p>

          <ul className="mt-8 space-y-4">
            {HIGHLIGHTS.map((highlight) => {
              const Icon = highlight.icon;
              return (
                <li key={highlight.title} className="flex items-start gap-3">
                  <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg border border-white/10 bg-white/5">
                    <Icon className="size-4 text-emerald-400" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block text-sm font-medium">{highlight.title}</span>
                    <span className="block text-sm text-white/60">{highlight.description}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </div>

        <p className="relative flex items-center gap-2 text-xs text-white/50">
          <ShieldCheck className="size-3.5" aria-hidden="true" />
          JWT authentication · httpOnly session cookie · server-side API access
        </p>
      </section>

      <section className="flex items-center justify-center px-4 py-12 sm:px-8">
        <div className="w-full max-w-sm">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <span className="grid size-9 place-items-center rounded-xl bg-emerald-600 text-white shadow-sm">
              <Boxes className="size-5" aria-hidden="true" />
            </span>
            <span className="leading-tight">
              <span className="block text-sm font-semibold tracking-tight">
                Inventory Monitor
              </span>
              <span className="block text-xs text-muted-foreground">MCS313 · Advanced Java</span>
            </span>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-2xl font-semibold tracking-tight">Welcome back</h1>
            <p className="text-sm text-muted-foreground">
              Sign in to manage products, stock movements, and reports.
            </p>
          </div>

          <div className="mt-8">
            <LoginForm />
          </div>

          <p className="mt-8 text-xs leading-relaxed text-muted-foreground">
            Accounts are seeded by the backend. Use the administrator credentials configured
            through <code className="font-mono text-[11px]">APP_ADMIN_*</code> in the project
            environment file.
          </p>
        </div>
      </section>
    </main>
  );
}
