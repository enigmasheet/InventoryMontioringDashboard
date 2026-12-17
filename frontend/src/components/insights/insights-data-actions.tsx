import Link from "next/link";
import { FileSpreadsheet, FileUp } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";

/**
 * Shared demo-data entry points shown on both Insights views so importing or
 * generating data is discoverable from either tab.
 */
export function InsightsDataActions() {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link href="/forecast/import" className={buttonVariants({ variant: "outline", size: "sm" })}>
        <FileUp aria-hidden="true" />
        Import CSV
      </Link>
      <Link href="/forecast/generate" className={buttonVariants({ variant: "outline", size: "sm" })}>
        <FileSpreadsheet aria-hidden="true" />
        Generate demo data
      </Link>
    </div>
  );
}
