import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  ChartColumn,
  CircleCheck,
  Database,
  Package,
  Server,
  ShieldCheck,
  Tags,
  Truck,
} from "lucide-react";

import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";
import { cn } from "@/lib/utils";

export const metadata: Metadata = {
  title: "Dashboard",
};

const FOUNDATION = [
  {
    icon: ShieldCheck,
    title: "Authentication",
    value: "JWT verified",
    detail: "BCrypt hashing, role claims, and stateless Spring Security.",
  },
  {
    icon: Database,
    title: "Database",
    value: "PostgreSQL 18",
    detail: "Flyway migration with Hibernate schema validation.",
  },
  {
    icon: Server,
    title: "API",
    value: "Spring Boot 4.2",
    detail: "Layered controllers, services, and repositories.",
  },
];

const MILESTONES = [
  { label: "Repository, PostgreSQL, and Spring Boot skeleton", done: true },
  { label: "Schema, JPA entities, and repositories", done: true },
  { label: "JWT authentication and role-based security", done: true },
  { label: "Dashboard shell and httpOnly session", done: true },
  { label: "Category management API and UI", done: false },
];

const NEXT_STEPS = [
  { href: "/categories", label: "Categories", phase: 5, icon: Tags },
  { href: "/suppliers", label: "Suppliers", phase: 6, icon: Truck },
  { href: "/products", label: "Products", phase: 7, icon: Package },
  { href: "/stock", label: "Stock movements", phase: 8, icon: ChartColumn },
];

export default async function DashboardPage() {
  const user = await requireUser();
  const firstName = user.fullName.split(/\s+/)[0] || user.username;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Welcome back, ${firstName}`}
        description="The authenticated dashboard shell is connected to the Spring Boot API. Feature modules arrive phase by phase."
        actions={<Badge variant="outline">Phase 4 of 13</Badge>}
      />

      <Card className="border-0 bg-slate-950 text-white ring-0">
        <CardContent className="grid gap-6 p-6 md:grid-cols-[1.6fr_1fr] md:p-8">
          <div className="flex flex-col justify-between gap-6">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-emerald-400">
                Server-first foundation
              </p>
              <h2 className="mt-3 max-w-xl text-2xl font-semibold leading-tight tracking-tight">
                Your session is secured on the server. The browser never sees the JWT.
              </h2>
              <p className="mt-3 max-w-xl text-sm leading-relaxed text-white/70">
                Server Components read inventory data through the API, Server Actions mutate
                it, and the access token stays in an httpOnly cookie. Spring Boot remains the
                authority for authentication and authorization.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link
                href="/categories"
                className={cn(
                  buttonVariants({ size: "lg" }),
                  "h-9 bg-white text-slate-950 hover:bg-white/90",
                )}
              >
                Preview next phase
                <ArrowRight aria-hidden="true" />
              </Link>
              <Link
                href="/products"
                className={cn(
                  buttonVariants({ variant: "outline", size: "lg" }),
                  "h-9 border-white/20 bg-transparent text-white hover:bg-white/10 hover:text-white",
                )}
              >
                Browse planned modules
              </Link>
            </div>
          </div>

          <div className="rounded-xl border border-white/10 bg-white/[0.04] p-4">
            <p className="text-xs font-semibold uppercase tracking-wider text-white/50">
              Active session
            </p>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-white/60">User</dt>
                <dd className="font-medium">{user.username}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-white/60">Role</dt>
                <dd className="font-medium">{user.role}</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-white/60">Session</dt>
                <dd className="font-medium">httpOnly cookie</dd>
              </div>
              <div className="flex items-center justify-between gap-4">
                <dt className="text-white/60">API</dt>
                <dd className="font-medium">Connected</dd>
              </div>
            </dl>
          </div>
        </CardContent>
      </Card>

      <div className="grid gap-4 md:grid-cols-3">
        {FOUNDATION.map((item) => {
          const Icon = item.icon;
          return (
            <Card key={item.title}>
              <CardHeader>
                <CardDescription className="flex items-center gap-2">
                  <Icon className="size-4 text-emerald-600" aria-hidden="true" />
                  {item.title}
                </CardDescription>
                <CardTitle className="text-lg">{item.value}</CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted-foreground">{item.detail}</CardContent>
            </Card>
          );
        })}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Build progress</CardTitle>
            <CardDescription>Completed milestones from the phase tracker.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-3">
              {MILESTONES.map((milestone) => (
                <li key={milestone.label} className="flex items-start gap-2.5 text-sm">
                  <CircleCheck
                    className={cn(
                      "mt-0.5 size-4 shrink-0",
                      milestone.done ? "text-emerald-600" : "text-muted-foreground/40",
                    )}
                    aria-hidden="true"
                  />
                  <span className={milestone.done ? undefined : "text-muted-foreground"}>
                    {milestone.label}
                  </span>
                  {!milestone.done && (
                    <Badge variant="secondary" className="ml-auto">
                      Next
                    </Badge>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Continue building</CardTitle>
            <CardDescription>Routes scaffolded in the dashboard shell.</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="divide-y">
              {NEXT_STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <li key={step.href}>
                    <Link
                      href={step.href}
                      className="flex items-center gap-3 py-3 text-sm transition-colors hover:text-emerald-700 dark:hover:text-emerald-400"
                    >
                      <span className="grid size-8 place-items-center rounded-lg bg-muted">
                        <Icon className="size-4" aria-hidden="true" />
                      </span>
                      <span className="font-medium">{step.label}</span>
                      <Badge variant="outline" className="ml-auto">
                        Phase {step.phase}
                      </Badge>
                      <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
