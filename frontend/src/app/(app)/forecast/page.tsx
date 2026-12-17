import { Suspense } from "react";
import type { Metadata } from "next";

import { InsightsDataActions } from "@/components/insights/insights-data-actions";
import { InsightsTabs } from "@/components/insights/insights-tabs";
import { PageHeader } from "@/components/layout/page-header";

import {
  ForecastContent,
  ForecastSkeleton,
  type ForecastSearchParams,
} from "./forecast-content";

export const metadata: Metadata = {
  title: "Demand forecast",
};

interface ForecastPageProps {
  searchParams: ForecastSearchParams;
}

/**
 * Synchronous shell: header, Insights tabs, and demo-data actions prerender
 * immediately while URL-dependent forecast data streams in behind Suspense.
 */
export default function ForecastPage({ searchParams }: ForecastPageProps) {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Demand forecast"
        description="Project demand across your stocked SKUs from stored monthly history. Forecasts are computed on request and are never saved as predictions."
        actions={<InsightsDataActions />}
      />

      <InsightsTabs active="forecast" />

      <Suspense fallback={<ForecastSkeleton />}>
        <ForecastContent searchParams={searchParams} />
      </Suspense>
    </div>
  );
}
