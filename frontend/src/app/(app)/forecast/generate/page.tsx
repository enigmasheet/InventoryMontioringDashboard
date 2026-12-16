import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { DemandCsvGeneratorPanel } from "@/components/forecast/demand-csv-generator-panel";
import { DemoResetPanel } from "@/components/forecast/demo-reset-panel";
import { PageHeader } from "@/components/layout/page-header";
import { buttonVariants } from "@/components/ui/button";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Generate demo data",
};

export default async function ForecastGeneratePage() {
  const user = await requireUser();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Generate demo data"
        description="Build repeatable sample demand history for the forecast views, or reset the workspace to its initial state before a demo."
        actions={
          <Link href="/forecast" className={buttonVariants({ variant: "outline", size: "sm" })}>
            <ArrowLeft aria-hidden="true" />
            Back to forecast
          </Link>
        }
      />

      <DemandCsvGeneratorPanel />

      <DemoResetPanel canReset={user.role === "ADMIN"} />
    </div>
  );
}
