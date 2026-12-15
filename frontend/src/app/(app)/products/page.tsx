import type { Metadata } from "next";
import { Package } from "lucide-react";

import { PhasePlaceholder } from "@/components/layout/phase-placeholder";

export const metadata: Metadata = {
  title: "Products",
};

export default function ProductsPage() {
  return (
    <PhasePlaceholder
      title="Products"
      description="The product catalogue ties categories, suppliers, reorder thresholds, and stock together."
      phase={7}
      icon={Package}
      planned={[
        "Create and edit products with SKU, category, supplier, and pricing.",
        "Search and filter by category, supplier, and stock state.",
        "Per-product reorder threshold consumed by the low-stock rules.",
        "Optimistic version checks prevent lost updates on concurrent edits.",
      ]}
    />
  );
}
