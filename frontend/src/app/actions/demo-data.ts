"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { resetDemoData } from "@/lib/admin";
import { ApiError, ApiUnavailableError } from "@/lib/api";
import type { DemandImportSummary, ResetSummaryResponse } from "@/lib/api-types";
import { requireSessionToken } from "@/lib/auth";
import {
  buildDemandCsv,
  DEMAND_CSV_MONTH_OPTIONS,
  type ResolvedDemandCsvOptions,
} from "@/lib/demand-csv-generator";
import { importDemandCsvContent } from "@/lib/forecast";
import { destroySession } from "@/lib/session";

const WORKSPACE_PATHS = [
  "/forecast",
  "/forecast/import",
  "/forecast/generate",
  "/dashboard",
  "/products",
  "/categories",
  "/suppliers",
  "/stock",
  "/notifications",
  "/reports",
  "/analytics",
] as const;

const ALLOWED_MONTHS: readonly number[] = DEMAND_CSV_MONTH_OPTIONS;
const MONTH_PATTERN = /^\d{4}-(0[1-9]|1[0-2])$/;

export interface GenerateDemandCsvState {
  status: "idle" | "error" | "success";
  message?: string;
  errors?: Record<string, string>;
  summary?: DemandImportSummary;
  completedAt?: number;
}

export interface DemoResetState {
  status: "idle" | "error" | "success" | "partial";
  message?: string;
  summary?: ResetSummaryResponse;
  importSummary?: DemandImportSummary;
  completedAt?: number;
}

function parseGeneratorOptions(formData: FormData): {
  options: ResolvedDemandCsvOptions;
  errors: Record<string, string>;
} {
  const rawMonths = formData.get("months");
  const rawEndMonth = formData.get("endMonth");
  const rawSeed = formData.get("seed");
  const months = Number(rawMonths);
  const seed = Number(rawSeed);
  const endMonth = typeof rawEndMonth === "string" ? rawEndMonth.trim() : "";
  const errors: Record<string, string> = {};

  if (!Number.isInteger(months) || !ALLOWED_MONTHS.includes(months)) {
    errors.months = "Choose 12, 24, 36, or 60 months.";
  }
  if (!MONTH_PATTERN.test(endMonth)) {
    errors.endMonth = "Enter the end month as YYYY-MM.";
  }
  if (!Number.isInteger(seed) || seed < 1 || seed > 999999) {
    errors.seed = "Seed must be a whole number between 1 and 999999.";
  }

  return { options: { months, endMonth, seed }, errors };
}

function revalidateWorkspace(): void {
  for (const path of WORKSPACE_PATHS) {
    revalidatePath(path);
  }
}

function countOf(value: number, singular: string, plural = `${singular}s`): string {
  return `${value} ${value === 1 ? singular : plural}`;
}

export async function generateAndImportDemandCsvAction(
  _previousState: GenerateDemandCsvState,
  formData: FormData,
): Promise<GenerateDemandCsvState> {
  const { options, errors } = parseGeneratorOptions(formData);
  const errorEntries = Object.entries(errors);
  if (errorEntries.length > 0) {
    return {
      status: "error",
      message: "Choose valid generator options and try again.",
      errors,
    };
  }

  const generated = buildDemandCsv(options);
  const token = await requireSessionToken();
  try {
    const summary = await importDemandCsvContent(generated.content, generated.filename, token);
    revalidateWorkspace();
    const skuLabel = summary.productsImported === 1 ? "SKU" : "SKUs";
    const stockMessage =
      summary.stockSkusSeeded > 0
        ? ` Stock ledger seeded: ${countOf(summary.stockMovementsCreated, "movement")} across ${summary.stockSkusSeeded} ${summary.stockSkusSeeded === 1 ? "SKU" : "SKUs"} (${summary.lowStockProducts} low stock, ${summary.outOfStockProducts} out of stock).`
        : "";
    return {
      status: "success",
      message: `Generated and imported ${summary.monthlyObservations} monthly demand observations for ${summary.productsImported} ${skuLabel} (${generated.stats.startMonth} to ${generated.stats.endMonth}). Existing history for those SKUs was replaced.${stockMessage}`,
      summary,
      completedAt: Date.now(),
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    if (error instanceof ApiError && error.status === 400) {
      const importErrors = error.problem?.errors;
      return {
        status: "error",
        message: importErrors
          ? "The generated CSV was rejected. Check the generator options and try again."
          : error.message,
        ...(importErrors ? { errors: importErrors } : {}),
      };
    }
    if (error instanceof ApiError && error.status === 413) {
      return {
        status: "error",
        message: "The generated CSV is too large. Choose fewer months and try again.",
      };
    }
    if (error instanceof ApiUnavailableError) {
      console.error("Generated CSV import failed: the inventory API is unavailable");
      return {
        status: "error",
        message:
          "Unable to reach the inventory API. Check that the backend is running and try again.",
      };
    }
    console.error(
      "Generated CSV import failed",
      error instanceof Error ? error.message : error,
    );
    return {
      status: "error",
      message: "Something went wrong while importing the generated CSV. Try again.",
    };
  }
}

export async function resetDemoDataAction(
  _previousState: DemoResetState,
  formData: FormData,
): Promise<DemoResetState> {
  if (formData.get("confirmReset") !== "on") {
    return {
      status: "error",
      message: "Confirm that all business data should be deleted before resetting.",
    };
  }
  const loadSample = formData.get("loadSample") === "on";
  const token = await requireSessionToken();

  let summary: ResetSummaryResponse;
  try {
    summary = await resetDemoData(token);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    if (error instanceof ApiError && error.status === 403) {
      return {
        status: "error",
        message: "Administrator access is required to reset data.",
      };
    }
    if (error instanceof ApiError && error.status === 409) {
      return {
        status: "error",
        message:
          error.message ||
          "Report generation is still in progress. Wait for it to finish and try again.",
      };
    }
    if (error instanceof ApiError && error.status === 400) {
      return {
        status: "error",
        message: "The reset request was not accepted. Reload the page and try again.",
      };
    }
    if (error instanceof ApiUnavailableError) {
      console.error("Demo reset failed: the inventory API is unavailable");
      return {
        status: "error",
        message:
          "Unable to reach the inventory API. Check that the backend is running and try again.",
      };
    }
    console.error("Demo reset failed", error instanceof Error ? error.message : error);
    return {
      status: "error",
      message: "Something went wrong while resetting data. Try again.",
    };
  }

  revalidateWorkspace();
  const baseMessage = `Reset complete: deleted ${countOf(summary.productsDeleted, "product")}, ${countOf(summary.categoriesDeleted, "category", "categories")}, ${countOf(summary.suppliersDeleted, "supplier")}, ${countOf(summary.stockMovementsDeleted, "stock movement")}, ${countOf(summary.notificationsDeleted, "notification")}, ${countOf(summary.reportJobsDeleted, "report job")} and ${countOf(summary.demandHistoryDeleted, "monthly demand observation")}. ${countOf(summary.usersPreserved, "user account")} preserved.`;

  if (!loadSample) {
    return {
      status: "success",
      message: `${baseMessage} The workspace is back to its initial state.`,
      summary,
      completedAt: Date.now(),
    };
  }

  try {
    const generated = buildDemandCsv();
    const importSummary = await importDemandCsvContent(generated.content, generated.filename, token);
    // Revalidate again so the freshly seeded history and stock appear even if
    // the reset's revalidation ran before the import committed.
    revalidateWorkspace();
    const stockClause =
      importSummary.stockSkusSeeded > 0
        ? ` and a seeded stock ledger of ${countOf(importSummary.stockMovementsCreated, "movement")} (${importSummary.lowStockProducts} low stock, ${importSummary.outOfStockProducts} out of stock)`
        : "";
    return {
      status: "success",
      message: `${baseMessage} Loaded the sample CSV: ${importSummary.productsImported} SKUs with ${importSummary.monthlyObservations} monthly observations${stockClause}.`,
      summary,
      importSummary,
      completedAt: Date.now(),
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    if (!(error instanceof ApiError && error.status === 400)) {
      console.error(
        "Loading the sample CSV after reset failed",
        error instanceof Error ? error.message : error,
      );
    }
    const reason =
      error instanceof ApiUnavailableError
        ? "the inventory API became unavailable"
        : error instanceof ApiError && error.status === 400
          ? "the generated sample did not pass validation"
          : "an unexpected API error occurred";
    return {
      status: "partial",
      message: `${baseMessage} However, loading the sample CSV failed because ${reason}. The workspace is empty; try again or upload a CSV manually.`,
      summary,
      completedAt: Date.now(),
    };
  }
}

async function expireSession(): Promise<never> {
  await destroySession();
  redirect("/login");
}
