import type { Metadata } from "next";
import { FileChartColumn } from "lucide-react";

import { PhasePlaceholder } from "@/components/layout/phase-placeholder";

export const metadata: Metadata = {
  title: "Reports",
};

export default function ReportsPage() {
  return (
    <PhasePlaceholder
      title="Reports"
      description="Generate inventory snapshots as CSV without holding the request thread open."
      phase={11}
      icon={FileChartColumn}
      planned={[
        "Request CSV reports without blocking the HTTP request.",
        "Bounded executor and CompletableFuture job processing.",
        "Persisted report jobs with status, timestamps, and file metadata.",
        "Authenticated downloads proxied through the Next.js server.",
      ]}
    />
  );
}
