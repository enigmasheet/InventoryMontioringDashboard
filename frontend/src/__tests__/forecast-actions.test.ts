/** @jest-environment node */

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("next/navigation", () => ({ redirect: jest.fn() }));
jest.mock("@/lib/auth", () => ({ requireSessionToken: jest.fn() }));
jest.mock("@/lib/forecast", () => ({ importDemandCsv: jest.fn() }));
jest.mock("@/lib/session", () => ({ destroySession: jest.fn() }));

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { importDemandCsvAction, type DemandImportState } from "@/app/actions/forecast";
import { ApiError, ApiUnavailableError } from "@/lib/api";
import type { DemandImportSummary } from "@/lib/api-types";
import { requireSessionToken } from "@/lib/auth";
import { importDemandCsv } from "@/lib/forecast";
import { destroySession } from "@/lib/session";

const revalidate = revalidatePath as jest.MockedFunction<typeof revalidatePath>;
const redirectTo = redirect as jest.MockedFunction<typeof redirect>;
const sessionToken = requireSessionToken as jest.MockedFunction<typeof requireSessionToken>;
const uploadCsv = importDemandCsv as jest.MockedFunction<typeof importDemandCsv>;
const destroy = destroySession as jest.MockedFunction<typeof destroySession>;

const IDLE: DemandImportState = { status: "idle" };

const SUMMARY: DemandImportSummary = {
  productsImported: 2,
  productsCreated: 1,
  categoriesCreated: 2,
  suppliersCreated: 1,
  monthlyObservations: 24,
  periodStart: "2023-01-01",
  periodEnd: "2023-12-01",
  products: [
    {
      sku: "SKU-1",
      name: "Cola",
      category: "Beverages",
      supplier: "Acme",
      created: true,
      historyMonths: 12,
      totalDemand: 120,
      periodStart: "2023-01-01",
      periodEnd: "2023-12-01",
    },
    {
      sku: "SKU-2",
      name: "Chips",
      category: "Snacks",
      created: false,
      historyMonths: 12,
      totalDemand: 240,
      periodStart: "2023-01-01",
      periodEnd: "2023-12-01",
    },
  ],
  stockSkusSeeded: 1,
  stockMovementsCreated: 24,
  lowStockProducts: 1,
  outOfStockProducts: 0,
};

function formWithFile(file?: File): FormData {
  const data = new FormData();
  if (file) {
    data.set("file", file);
  }
  return data;
}

function csvFile(name = "demand-history.csv", size?: number): File {
  const content = size === undefined ? "sku,date,demand_qty\n" : new Uint8Array(size);
  return new File([content], name, { type: "text/csv" });
}

beforeEach(() => {
  revalidate.mockReset();
  redirectTo.mockReset();
  redirectTo.mockImplementation(((url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  }) as never);
  sessionToken.mockReset();
  sessionToken.mockResolvedValue("jwt-token");
  uploadCsv.mockReset();
  destroy.mockReset();
  destroy.mockResolvedValue(undefined);
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("importDemandCsvAction", () => {
  it("rejects a missing or empty file before reading the session", async () => {
    const missing = await importDemandCsvAction(IDLE, formWithFile());
    const empty = await importDemandCsvAction(IDLE, formWithFile(csvFile("empty.csv", 0)));

    for (const result of [missing, empty]) {
      expect(result.status).toBe("error");
      expect(result.message).toBe("Choose a non-empty CSV file to import.");
      expect(result.errors).toEqual({ file: "No CSV file was selected." });
    }
    expect(sessionToken).not.toHaveBeenCalled();
    expect(uploadCsv).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("rejects files larger than 2 MB without calling the API", async () => {
    const result = await importDemandCsvAction(
      IDLE,
      formWithFile(csvFile("huge.csv", 2 * 1024 * 1024 + 1)),
    );

    expect(result.status).toBe("error");
    expect(result.message).toBe("The CSV file is too large. Upload a file no larger than 2 MB.");
    expect(result.errors).toEqual({ file: "The CSV file exceeds the 2 MB limit." });
    expect(sessionToken).not.toHaveBeenCalled();
    expect(uploadCsv).not.toHaveBeenCalled();
  });

  it("uploads a valid CSV, revalidates the forecast page, and returns the summary", async () => {
    uploadCsv.mockResolvedValue(SUMMARY);
    const file = csvFile();

    const result = await importDemandCsvAction(IDLE, formWithFile(file));

    expect(sessionToken).toHaveBeenCalledTimes(1);
    expect(uploadCsv).toHaveBeenCalledWith(file, "jwt-token");
    expect(revalidate).toHaveBeenCalledWith("/forecast");
    expect(revalidate).toHaveBeenCalledWith("/forecast/import");
    expect(revalidate).toHaveBeenCalledWith("/dashboard");
    expect(result).toMatchObject({
      status: "success",
      message:
        "Imported 24 monthly demand observations for 2 SKUs. Forecasts below are up to date.",
      summary: SUMMARY,
    });
    expect(typeof result.completedAt).toBe("number");
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it("uses the singular label when one SKU is imported", async () => {
    uploadCsv.mockResolvedValue({ ...SUMMARY, productsImported: 1 });
    const result = await importDemandCsvAction(IDLE, formWithFile(csvFile()));

    expect(result.message).toBe(
      "Imported 24 monthly demand observations for 1 SKU. Forecasts below are up to date.",
    );
  });

  it("returns row-level validation errors from a 400 problem response", async () => {
    const errors = {
      header: "Missing required column(s): demand_qty",
      "line 4": "demand_qty must be a whole number greater than or equal to 0",
      "SKU SKU-1": "Demand history has a gap after 2023-05-01; months must be consecutive",
    };
    uploadCsv.mockRejectedValue(
      new ApiError(400, "The CSV file has validation errors", { status: 400, errors }),
    );

    const result = await importDemandCsvAction(IDLE, formWithFile(csvFile()));

    expect(result).toEqual({
      status: "error",
      message: "The CSV file was rejected. Fix the issues below and upload it again.",
      errors,
    });
    expect(revalidate).not.toHaveBeenCalled();
    expect(destroy).not.toHaveBeenCalled();
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it("passes through a 400 message when no field errors are attached", async () => {
    uploadCsv.mockRejectedValue(
      new ApiError(400, "The request must be multipart/form-data with a 'file' part"),
    );

    const result = await importDemandCsvAction(IDLE, formWithFile(csvFile()));

    expect(result).toEqual({
      status: "error",
      message: "The request must be multipart/form-data with a 'file' part",
    });
  });

  it("maps a 413 response to the 2 MB upload limit", async () => {
    uploadCsv.mockRejectedValue(new ApiError(413, "Maximum upload size exceeded"));

    const result = await importDemandCsvAction(IDLE, formWithFile(csvFile()));

    expect(result).toEqual({
      status: "error",
      message: "The CSV file is too large. Upload a file no larger than 2 MB.",
      errors: { file: "The CSV file exceeds the 2 MB limit." },
    });
  });

  it("clears the session and redirects to /login on 401", async () => {
    uploadCsv.mockRejectedValue(new ApiError(401, "Unauthorized"));

    await expect(importDemandCsvAction(IDLE, formWithFile(csvFile()))).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(redirectTo).toHaveBeenCalledWith("/login");
  });

  it("explains an unavailable backend without leaking internals", async () => {
    uploadCsv.mockRejectedValue(new ApiUnavailableError("connect ECONNREFUSED"));

    const result = await importDemandCsvAction(IDLE, formWithFile(csvFile()));

    expect(result).toEqual({
      status: "error",
      message:
        "Unable to reach the inventory API. Check that the backend is running and try again.",
    });
    expect(JSON.stringify(result)).not.toContain("ECONNREFUSED");
  });

  it("uses a generic message for unexpected failures", async () => {
    uploadCsv.mockRejectedValue(new Error("SQL state 42000 secret detail"));

    const result = await importDemandCsvAction(IDLE, formWithFile(csvFile()));

    expect(result).toEqual({
      status: "error",
      message: "Something went wrong while importing the CSV. Try again.",
    });
    expect(JSON.stringify(result)).not.toContain("SQL state");
  });
});
