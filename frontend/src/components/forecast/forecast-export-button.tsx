"use client";

import { useState } from "react";
import { Download } from "lucide-react";

import { Button } from "@/components/ui/button";
import type { DemandForecastResponse } from "@/lib/api-types";
import { buildForecastCsv } from "@/lib/forecast-export";

interface ForecastExportButtonProps {
  forecast: DemandForecastResponse;
}

export function ForecastExportButton({ forecast }: ForecastExportButtonProps) {
  const [exported, setExported] = useState<{ filename: string; rowCount: number } | null>(null);

  function handleExport() {
    const csv = buildForecastCsv(forecast);
    const blob = new Blob([csv.content], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = csv.filename;
    link.rel = "noopener";
    document.body.appendChild(link);
    link.click();
    link.remove();
    // Revoking in the same task can cancel the blob download in some browsers.
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    setExported({ filename: csv.filename, rowCount: csv.rowCount });
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Button type="button" variant="outline" size="sm" onClick={handleExport}>
        <Download aria-hidden="true" />
        Export CSV
      </Button>
      {exported && (
        <span role="status" className="text-xs text-muted-foreground">
          Exported {exported.rowCount.toLocaleString("en-US")} rows to {exported.filename}
        </span>
      )}
    </div>
  );
}
