import type { LucideIcon } from "lucide-react";
import {
  ArrowLeftRight,
  Bell,
  FileChartColumn,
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
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Overview",
    items: [{ href: "/dashboard", label: "Dashboard", icon: LayoutDashboard }],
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
      { href: "/forecast", label: "Demand forecast", icon: TrendingUp },
      { href: "/notifications", label: "Notifications", icon: Bell },
    ],
  },
];
