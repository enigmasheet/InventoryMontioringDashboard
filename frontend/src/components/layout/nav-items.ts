import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  Bell,
  ChartColumn,
  FileChartColumn,
  FileSpreadsheet,
  FileUp,
  LayoutDashboard,
  Package,
  Tags,
  TrendingUp,
  Truck,
} from "lucide-react";

export interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  /** Match only the exact path so nested routes do not mark this item active. */
  exact?: boolean;
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/analytics", label: "Analytics", icon: ChartColumn },
    ],
  },
  {
    label: "Inventory",
    items: [
      { href: "/products", label: "Products", icon: Package },
      { href: "/categories", label: "Categories", icon: Tags },
      { href: "/suppliers", label: "Suppliers", icon: Truck },
    ],
  },
  {
    label: "Operations",
    items: [
      { href: "/stock", label: "Stock movements", icon: ArrowLeftRight },
      { href: "/reports", label: "Reports", icon: FileChartColumn },
      { href: "/notifications", label: "Notifications", icon: Bell },
    ],
  },
  {
    label: "Forecast",
    items: [
      { href: "/forecast", label: "Demand forecast", icon: TrendingUp, exact: true },
      { href: "/forecast/import", label: "Import history", icon: FileUp },
      { href: "/forecast/generate", label: "Generate demo data", icon: FileSpreadsheet },
    ],
  },
];
