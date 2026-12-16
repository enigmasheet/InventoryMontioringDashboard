"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { ApiError, ApiUnavailableError } from "@/lib/api";
import type { ReportType } from "@/lib/api-types";
import { requireSessionToken } from "@/lib/auth";
import { requestReport } from "@/lib/reports";
import { destroySession } from "@/lib/session";

const REPORT_TYPES: readonly ReportType[] = ["INVENTORY_SUMMARY", "STOCK_MOVEMENTS", "LOW_STOCK"];

const REPORT_TYPE_LABELS: Record<ReportType, string> = {
  INVENTORY_SUMMARY: "Inventory summary",
  STOCK_MOVEMENTS: "Stock movements",
  LOW_STOCK: "Low stock",
};

export type ReportRequestState = {
  status: "idle" | "error" | "success";
  message?: string;
  reportId?: number;
  completedAt?: number;
};

function isReportType(value: string): value is ReportType {
  return (REPORT_TYPES as readonly string[]).includes(value);
}

export async function requestReportAction(
  _previousState: ReportRequestState,
  formData: FormData,
): Promise<ReportRequestState> {
  const rawType = formData.get("type");
  if (typeof rawType !== "string" || !isReportType(rawType)) {
    return { status: "error", message: "Choose one of the three report types and try again." };
  }

  const token = await requireSessionToken();
  try {
    const job = await requestReport(rawType, token);
    revalidatePath("/reports");
    return {
      status: "success",
      message: `${REPORT_TYPE_LABELS[rawType]} report #${job.id} queued. Generation runs in the background and the status below updates automatically.`,
      reportId: job.id,
      completedAt: Date.now(),
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    if (error instanceof ApiError && error.status === 429) {
      return { status: "error", message: error.message };
    }
    if (error instanceof ApiError && error.status === 400) {
      return {
        status: "error",
        message: "The report request was not accepted. Choose a report type and try again.",
      };
    }
    if (error instanceof ApiUnavailableError) {
      console.error("Report request failed: the inventory API is unavailable");
      return {
        status: "error",
        message:
          "Unable to reach the inventory API. Check that the backend is running and try again.",
      };
    }
    console.error("Report request failed", error instanceof Error ? error.message : error);
    return {
      status: "error",
      message: "Something went wrong while requesting the report. Try again.",
    };
  }
}

async function expireSession(): Promise<never> {
  await destroySession();
  redirect("/login");
}
