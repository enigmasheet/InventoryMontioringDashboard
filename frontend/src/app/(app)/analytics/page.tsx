import { Suspense } from "react";
import type { Metadata } from "next";

import { InsightsDataActions } from "@/components/insights/insights-data-actions";
import { InsightsTabs } from "@/components/insights/insights-tabs";
import { PageHeader } from "@/components/layout/page-header";

import {
  AnalyticsContent,
  AnalyticsSkeleton,
  type AnalyticsSearchParams,
} from "./analytics-content";

export const metadata: Metadata = {
  title: "Inventory health",
};

interface AnalyticsPageProps {
  searchParams: AnalyticsSearchParams;
}

/**
 * Synchronous shell: header, Insights tabs, and demo-data actions prerender
 * immediately while URL-dependent analytics data streams in behind Suspense.
 */
export default function AnalyticsPage({ searchParams }: AnalyticsPageProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory health"
        description="Stock valuation, ABC classification, concentration, and movement trends across your catalog."
        actions={<InsightsDataActions />}
      />

      <InsightsTabs active="analytics" />

      <Suspense fallback={<AnalyticsSkeleton />}>
        <AnalyticsContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
