import type { Metadata } from "next";
import { ArrowLeftRight } from "lucide-react";

import { PhasePlaceholder } from "@/components/layout/phase-placeholder";

export const metadata: Metadata = {
  title: "Stock movements",
};

export default function StockPage() {
  return (
    <PhasePlaceholder
      title="Stock movements"
      description="Record every quantity change with a consistent, concurrency-safe ledger."
      phase={8}
      icon={ArrowLeftRight}
      planned={[
        "Record stock in, stock out, and manual adjustments.",
        "Pessimistic locking keeps quantities consistent under concurrent requests.",
        "Full movement ledger with reason, actor, and timestamp.",
        "Product stock panel with current level and reorder status.",
      ]}
    />
  );
}
