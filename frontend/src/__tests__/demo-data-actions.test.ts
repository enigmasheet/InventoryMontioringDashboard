/** @jest-environment node */

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("next/navigation", () => ({ redirect: jest.fn() }));
jest.mock("@/lib/auth", () => ({ requireSessionToken: jest.fn() }));
jest.mock("@/lib/forecast", () => ({ importDemandCsvContent: jest.fn() }));
jest.mock("@/lib/admin", () => ({ resetDemoData: jest.fn() }));
jest.mock("@/lib/session", () => ({ destroySession: jest.fn() }));

import { resetDemoData } from "@/lib/admin";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import {
  generateAndImportDemandCsvAction,
  resetDemoDataAction,
  type DemoResetState,
  type GenerateDemandCsvState,
} from "@/app/actions/demo-data";
import { ApiError, ApiUnavailableError } from "@/lib/api";
import type { DemandImportSummary, ResetSummaryResponse } from "@/lib/api-types";
import { requireSessionToken } from "@/lib/auth";
import { buildDemandCsv } from "@/lib/demand-csv-generator";
import { importDemandCsvContent } from "@/lib/forecast";
import { destroySession } from "@/lib/session";

const revalidate = revalidatePath as jest.MockedFunction<typeof revalidatePath>;
const redirectTo = redirect as jest.MockedFunction<typeof redirect>;
const sessionToken = requireSessionToken as jest.MockedFunction<typeof requireSessionToken>;
const importContent = importDemandCsvContent as jest.MockedFunction<typeof importDemandCsvContent>;
const reset = resetDemoData as jest.MockedFunction<typeof resetDemoData>;
const destroy = destroySession as jest.MockedFunction<typeof destroySession>;

const IDLE_GENERATE: GenerateDemandCsvState = { status: "idle" };
const IDLE_RESET: DemoResetState = { status: "idle" };

const IMPORT_SUMMARY: DemandImportSummary = {
  productsImported: 14,
  productsCreated: 14,
  categoriesCreated: 5,
  suppliersCreated: 10,
  monthlyObservations: 840,
  periodStart: "2022-01-01",
  periodEnd: "2026-12-01",
  products: [],
  stockSkusSeeded: 14,
  stockMovementsCreated: 1362,
  lowStockProducts: 2,
  outOfStockProducts: 1,
};

const RESET_SUMMARY: ResetSummaryResponse = {
  demandHistoryDeleted: 840,
  notificationsDeleted: 2,
  reportJobsDeleted: 1,
  stockMovementsDeleted: 5,
  productsDeleted: 14,
  suppliersDeleted: 10,
  categoriesDeleted: 5,
  usersPreserved: 1,
};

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
];

function generateForm(
  values: Partial<Record<"months" | "endMonth" | "seed", string>> = {},
): FormData {
  const data = new FormData();
  data.set("months", values.months ?? "60");
  data.set("endMonth", values.endMonth ?? "2026-12");
  data.set("seed", values.seed ?? "313");
  return data;
}

function resetForm(options: { confirm?: boolean; loadSample?: boolean } = {}): FormData {
  const data = new FormData();
  if (options.confirm ?? true) {
    data.set("confirmReset", "on");
  }
  if (options.loadSample) {
    data.set("loadSample", "on");
  }
  return data;
}

beforeEach(() => {
  revalidate.mockReset();
  redirectTo.mockReset();
  redirectTo.mockImplementation(((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }) as never);
  sessionToken.mockReset();
  sessionToken.mockResolvedValue("jwt-token");
  importContent.mockReset();
  reset.mockReset();
  destroy.mockReset();
  destroy.mockResolvedValue(undefined);
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("generateAndImportDemandCsvAction", () => {
  it("rejects invalid generator options before reading the session", async () => {
    const result = await generateAndImportDemandCsvAction(
      IDLE_GENERATE,
      generateForm({ months: "13", endMonth: "2026-13", seed: "0" }),
    );

    expect(result).toEqual({
      status: "error",
      message: "Choose valid generator options and try again.",
      errors: {
        months: "Choose 12, 24, 36, or 60 months.",
        endMonth: "Enter the end month as YYYY-MM.",
        seed: "Seed must be a whole number between 1 and 999999.",
      },
    });
    expect(sessionToken).not.toHaveBeenCalled();
    expect(importContent).not.toHaveBeenCalled();
  });

  it("generates the CSV on the server, imports it and returns the summary", async () => {
    importContent.mockResolvedValue(IMPORT_SUMMARY);

    const result = await generateAndImportDemandCsvAction(
      IDLE_GENERATE,
      generateForm({ months: "60", endMonth: "2026-12", seed: "42" }),
    );

    const expected = buildDemandCsv({ months: 60, endMonth: "2026-12", seed: 42 });
    expect(sessionToken).toHaveBeenCalledTimes(1);
    expect(importContent).toHaveBeenCalledWith(
      expected.content,
      "demand-history-2026-12.csv",
      "jwt-token",
    );
    for (const path of WORKSPACE_PATHS) {
      expect(revalidate).toHaveBeenCalledWith(path);
    }
    expect(result).toMatchObject({
      status: "success",
      message:
        "Generated and imported 840 monthly demand observations for 14 SKUs (2022-01 to 2026-12). Existing history for those SKUs was replaced. Stock ledger seeded: 1362 movements across 14 SKUs (2 low stock, 1 out of stock).",
      summary: IMPORT_SUMMARY,
    });
    expect(typeof result.completedAt).toBe("number");
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it("uses singular SKU wording for a single-product import", async () => {
    importContent.mockResolvedValue({
      ...IMPORT_SUMMARY,
      productsImported: 1,
      monthlyObservations: 12,
      stockSkusSeeded: 1,
      stockMovementsCreated: 24,
      lowStockProducts: 0,
      outOfStockProducts: 0,
    });

    const result = await generateAndImportDemandCsvAction(
      IDLE_GENERATE,
      generateForm({ months: "12" }),
    );

    expect(result.status).toBe("success");
    expect(result.message).toContain("12 monthly demand observations for 1 SKU (2026-01 to 2026-12)");
    expect(result.message).toContain(
      "Stock ledger seeded: 24 movements across 1 SKU (0 low stock, 0 out of stock).",
    );
  });

  it("omits the stock sentence when no stock ledger was seeded", async () => {
    importContent.mockResolvedValue({
      ...IMPORT_SUMMARY,
      productsCreated: 0,
      stockSkusSeeded: 0,
      stockMovementsCreated: 0,
      lowStockProducts: 0,
      outOfStockProducts: 0,
    });

    const result = await generateAndImportDemandCsvAction(IDLE_GENERATE, generateForm());

    expect(result.message).toBe(
      "Generated and imported 840 monthly demand observations for 14 SKUs (2022-01 to 2026-12). Existing history for those SKUs was replaced.",
    );
  });

  it("returns validation errors from a 400 problem response", async () => {
    const errors = { "line 2": "demand_qty must be a whole number" };
    importContent.mockRejectedValue(
      new ApiError(400, "The CSV file has validation errors", { status: 400, errors }),
    );

    const result = await generateAndImportDemandCsvAction(IDLE_GENERATE, generateForm());

    expect(result).toEqual({
      status: "error",
      message: "The generated CSV was rejected. Check the generator options and try again.",
      errors,
    });
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("maps 413, unavailable and unexpected failures to safe messages", async () => {
    importContent.mockRejectedValueOnce(new ApiError(413, "too large"));
    const tooLarge = await generateAndImportDemandCsvAction(IDLE_GENERATE, generateForm());
    expect(tooLarge).toEqual({
      status: "error",
      message: "The generated CSV is too large. Choose fewer months and try again.",
    });

    importContent.mockRejectedValueOnce(new ApiUnavailableError("connect ECONNREFUSED"));
    const unavailable = await generateAndImportDemandCsvAction(IDLE_GENERATE, generateForm());
    expect(unavailable).toEqual({
      status: "error",
      message:
        "Unable to reach the inventory API. Check that the backend is running and try again.",
    });
    expect(JSON.stringify(unavailable)).not.toContain("ECONNREFUSED");

    importContent.mockRejectedValueOnce(new Error("SQL state 42000 secret detail"));
    const unexpected = await generateAndImportDemandCsvAction(IDLE_GENERATE, generateForm());
    expect(unexpected).toEqual({
      status: "error",
      message: "Something went wrong while importing the generated CSV. Try again.",
    });
    expect(JSON.stringify(unexpected)).not.toContain("SQL state");
  });

  it("clears the session and redirects to /login on 401", async () => {
    importContent.mockRejectedValue(new ApiError(401, "Unauthorized"));

    await expect(
      generateAndImportDemandCsvAction(IDLE_GENERATE, generateForm()),
    ).rejects.toThrow("NEXT_REDIRECT:/login");

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(redirectTo).toHaveBeenCalledWith("/login");
  });
});

describe("resetDemoDataAction", () => {
  it("requires the confirmation checkbox before calling the API", async () => {
    const result = await resetDemoDataAction(IDLE_RESET, resetForm({ confirm: false }));

    expect(result).toEqual({
      status: "error",
      message: "Confirm that all business data should be deleted before resetting.",
    });
    expect(sessionToken).not.toHaveBeenCalled();
    expect(reset).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("resets the workspace and reports deleted counts while keeping users", async () => {
    reset.mockResolvedValue(RESET_SUMMARY);

    const result = await resetDemoDataAction(IDLE_RESET, resetForm());

    expect(sessionToken).toHaveBeenCalledTimes(1);
    expect(reset).toHaveBeenCalledWith("jwt-token");
    for (const path of WORKSPACE_PATHS) {
      expect(revalidate).toHaveBeenCalledWith(path);
    }
    expect(importContent).not.toHaveBeenCalled();
    expect(result.status).toBe("success");
    expect(result.summary).toEqual(RESET_SUMMARY);
    expect(result.importSummary).toBeUndefined();
    expect(result.message).toBe(
      "Reset complete: deleted 14 products, 5 categories, 10 suppliers, 5 stock movements, 2 notifications, 1 report job and 840 monthly demand observations. 1 user account preserved. The workspace is back to its initial state.",
    );
    expect(typeof result.completedAt).toBe("number");
  });

  it("loads the default sample CSV when the option is checked", async () => {
    reset.mockResolvedValue(RESET_SUMMARY);
    importContent.mockResolvedValue(IMPORT_SUMMARY);

    const result = await resetDemoDataAction(IDLE_RESET, resetForm({ loadSample: true }));

    const expected = buildDemandCsv();
    expect(importContent).toHaveBeenCalledWith(
      expected.content,
      "demand-history-2026-12.csv",
      "jwt-token",
    );
    for (const path of WORKSPACE_PATHS) {
      expect(revalidate.mock.calls.filter(([candidate]) => candidate === path)).toHaveLength(2);
    }
    expect(result.status).toBe("success");
    expect(result.summary).toEqual(RESET_SUMMARY);
    expect(result.importSummary).toEqual(IMPORT_SUMMARY);
    expect(result.message).toBe(
      "Reset complete: deleted 14 products, 5 categories, 10 suppliers, 5 stock movements, 2 notifications, 1 report job and 840 monthly demand observations. 1 user account preserved. Loaded the sample CSV: 14 SKUs with 840 monthly observations and a seeded stock ledger of 1362 movements (2 low stock, 1 out of stock).",
    );
  });

  it("keeps the plain sample message when the imported CSV seeds no stock", async () => {
    reset.mockResolvedValue(RESET_SUMMARY);
    importContent.mockResolvedValue({
      ...IMPORT_SUMMARY,
      stockSkusSeeded: 0,
      stockMovementsCreated: 0,
      lowStockProducts: 0,
      outOfStockProducts: 0,
    });

    const result = await resetDemoDataAction(IDLE_RESET, resetForm({ loadSample: true }));

    expect(result.status).toBe("success");
    expect(result.message).toContain(
      "Loaded the sample CSV: 14 SKUs with 840 monthly observations.",
    );
    expect(result.message).not.toContain("stock ledger");
  });

  it("reports a partial result when the reset succeeds but loading the sample fails", async () => {
    reset.mockResolvedValue(RESET_SUMMARY);
    importContent.mockRejectedValue(new ApiUnavailableError("connect ECONNREFUSED"));

    const result = await resetDemoDataAction(IDLE_RESET, resetForm({ loadSample: true }));

    expect(result.status).toBe("partial");
    expect(result.summary).toEqual(RESET_SUMMARY);
    expect(result.importSummary).toBeUndefined();
    expect(result.message).toContain(
      "However, loading the sample CSV failed because the inventory API became unavailable. The workspace is empty; try again or upload a CSV manually.",
    );
    expect(JSON.stringify(result)).not.toContain("ECONNREFUSED");
  });

  it("reports validation failure details safely when the sample load is rejected", async () => {
    reset.mockResolvedValue(RESET_SUMMARY);
    importContent.mockRejectedValue(
      new ApiError(400, "secret parser detail", { status: 400, detail: "secret parser detail" }),
    );

    const result = await resetDemoDataAction(IDLE_RESET, resetForm({ loadSample: true }));

    expect(result.status).toBe("partial");
    expect(result.message).toContain(
      "loading the sample CSV failed because the generated sample did not pass validation",
    );
    expect(JSON.stringify(result)).not.toContain("secret parser detail");
  });

  it("returns a clear error for a 403 non-admin response without revalidating", async () => {
    reset.mockRejectedValue(new ApiError(403, "You do not have permission to perform this action"));

    const result = await resetDemoDataAction(IDLE_RESET, resetForm());

    expect(result).toEqual({
      status: "error",
      message: "Administrator access is required to reset data.",
    });
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("passes through the API message when a report job is still active", async () => {
    reset.mockRejectedValue(
      new ApiError(409, "Report generation is in progress. Wait for active reports to finish and try again."),
    );

    const result = await resetDemoDataAction(IDLE_RESET, resetForm());

    expect(result).toEqual({
      status: "error",
      message: "Report generation is in progress. Wait for active reports to finish and try again.",
    });
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("maps a 400 reset response to a generic message", async () => {
    reset.mockRejectedValue(new ApiError(400, "internal detail"));

    const result = await resetDemoDataAction(IDLE_RESET, resetForm());

    expect(result).toEqual({
      status: "error",
      message: "The reset request was not accepted. Reload the page and try again.",
    });
  });

  it("maps unavailable and unexpected failures to safe messages", async () => {
    reset.mockRejectedValueOnce(new ApiUnavailableError("connect ECONNREFUSED"));
    const unavailable = await resetDemoDataAction(IDLE_RESET, resetForm());
    expect(unavailable).toEqual({
      status: "error",
      message:
        "Unable to reach the inventory API. Check that the backend is running and try again.",
    });
    expect(JSON.stringify(unavailable)).not.toContain("ECONNREFUSED");

    reset.mockRejectedValueOnce(new Error("SQL state 42000 secret detail"));
    const unexpected = await resetDemoDataAction(IDLE_RESET, resetForm());
    expect(unexpected).toEqual({
      status: "error",
      message: "Something went wrong while resetting data. Try again.",
    });
    expect(JSON.stringify(unexpected)).not.toContain("SQL state");
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("clears the session and redirects to /login on 401", async () => {
    reset.mockRejectedValue(new ApiError(401, "Unauthorized"));

    await expect(resetDemoDataAction(IDLE_RESET, resetForm())).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(redirectTo).toHaveBeenCalledWith("/login");
  });
});
