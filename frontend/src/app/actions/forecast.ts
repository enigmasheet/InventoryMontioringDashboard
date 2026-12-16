"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { ApiError, ApiUnavailableError } from "@/lib/api";
import type { DemandImportSummary } from "@/lib/api-types";
import { requireSessionToken } from "@/lib/auth";
import { importDemandCsv } from "@/lib/forecast";
import { destroySession } from "@/lib/session";

const MAX_FILE_BYTES = 2 * 1024 * 1024;

export type DemandImportState = {
  status: "idle" | "error" | "success";
  message?: string;
  /** Field, header, row (`line N`), or SKU validation problems from Spring Boot. */
  errors?: Record<string, string>;
  summary?: DemandImportSummary;
  completedAt?: number;
};

export async function importDemandCsvAction(
  _previousState: DemandImportState,
  formData: FormData,
): Promise<DemandImportState> {
  const entry = formData.get("file");
  if (!(entry instanceof File) || entry.size === 0) {
    return {
      status: "error",
      message: "Choose a non-empty CSV file to import.",
      errors: { file: "No CSV file was selected." },
    };
  }
  if (entry.size > MAX_FILE_BYTES) {
    return {
      status: "error",
      message: "The CSV file is too large. Upload a file no larger than 2 MB.",
      errors: { file: "The CSV file exceeds the 2 MB limit." },
    };
  }

  const token = await requireSessionToken();
  try {
    const summary = await importDemandCsv(entry, token);
    revalidatePath("/forecast");
    revalidatePath("/forecast/import");
    revalidatePath("/dashboard");
    const skuLabel = summary.productsImported === 1 ? "SKU" : "SKUs";
    return {
      status: "success",
      message: `Imported ${summary.monthlyObservations} monthly demand observations for ${summary.productsImported} ${skuLabel}. Forecasts below are up to date.`,
      summary,
      completedAt: Date.now(),
    };
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      await expireSession();
    }
    if (error instanceof ApiError && error.status === 400) {
      const errors = error.problem?.errors;
      return {
        status: "error",
        message: errors
          ? "The CSV file was rejected. Fix the issues below and upload it again."
          : error.message,
        ...(errors ? { errors } : {}),
      };
    }
    if (error instanceof ApiError && error.status === 413) {
      return {
        status: "error",
        message: "The CSV file is too large. Upload a file no larger than 2 MB.",
        errors: { file: "The CSV file exceeds the 2 MB limit." },
      };
    }
    if (error instanceof ApiUnavailableError) {
      console.error("Demand import failed: the inventory API is unavailable");
      return {
        status: "error",
        message:
          "Unable to reach the inventory API. Check that the backend is running and try again.",
      };
    }
    console.error("Demand import failed", error instanceof Error ? error.message : error);
    return {
      status: "error",
      message: "Something went wrong while importing the CSV. Try again.",
    };
  }
}

async function expireSession(): Promise<never> {
  await destroySession();
  redirect("/login");
}
