import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, FileUp } from "lucide-react";

import { DemandImportForm } from "@/components/forecast/demand-import-form";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Import demand history",
};

export default function ForecastImportPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Import demand history"
        description="Upload a SKU-level monthly demand CSV. Rows are validated before any data is saved, and importing the same SKU again replaces its earlier monthly history."
        actions={
          <Link href="/forecast" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <ArrowLeft aria-hidden="true" />
            Back to forecast
          </Link>
        }
      />

      <DemandImportForm />

      <p className="text-xs text-muted-foreground">
        <FileUp className="mr-1 inline size-3.5" aria-hidden="true" />
        Need a starting point?{" "}
        <Link href="/forecast/generate" className="font-medium text-foreground underline-offset-4 hover:underline">
          Generate sample data
        </Link>{" "}
        or{" "}
        <a
          href="/sample-demand-history.csv"
          download
          className="font-medium text-foreground underline-offset-4 hover:underline"
        >
          download the sample CSV
        </a>
        .
      </p>
    </div>
  );
}
