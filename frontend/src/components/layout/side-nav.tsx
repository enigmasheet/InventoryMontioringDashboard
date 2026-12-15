"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { cn } from "@/lib/utils";
import { NAV_GROUPS } from "@/components/layout/nav-items";

function isActive(pathname: string, href: string): boolean {
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SideNav({ variant = "sidebar" }: { variant?: "sidebar" | "mobile" }) {
  const pathname = usePathname();
  const isMobile = variant === "mobile";

  return (
    <nav
      aria-label="Main navigation"
      className={cn("flex flex-col gap-6", isMobile && "flex-row gap-1 overflow-x-auto")}
    >
      {NAV_GROUPS.map((group) => (
        <div key={group.label} className={cn(isMobile && "flex items-center gap-1")}>
          <p
            className={cn(
              "px-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground",
              isMobile && "sr-only",
            )}
          >
            {group.label}
          </p>
          <ul className={cn("mt-2 space-y-1", isMobile && "mt-0 flex items-center gap-1 space-y-0")}>
            {group.items.map((item) => {
              const active = isActive(pathname, item.href);
              const Icon = item.icon;
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors",
                      active
                        ? "bg-sidebar-primary text-sidebar-primary-foreground shadow-sm"
                        : "text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
                      isMobile && "whitespace-nowrap py-1.5 text-xs",
                    )}
                  >
                    <Icon className="size-4 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}
