/** @jest-environment node */

jest.mock("next/cache", () => ({ revalidatePath: jest.fn() }));
jest.mock("next/navigation", () => ({ redirect: jest.fn() }));
jest.mock("@/lib/auth", () => ({ requireSessionToken: jest.fn() }));
jest.mock("@/lib/reports", () => ({ requestReport: jest.fn() }));
jest.mock("@/lib/session", () => ({ destroySession: jest.fn() }));

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { requestReportAction, type ReportRequestState } from "@/app/actions/reports";
import { ApiError, ApiUnavailableError } from "@/lib/api";
import { requireSessionToken } from "@/lib/auth";
import { requestReport } from "@/lib/reports";
import { destroySession } from "@/lib/session";

const revalidate = revalidatePath as jest.MockedFunction<typeof revalidatePath>;
const redirectTo = redirect as jest.MockedFunction<typeof redirect>;
const sessionToken = requireSessionToken as jest.MockedFunction<typeof requireSessionToken>;
const queueReport = requestReport as jest.MockedFunction<typeof requestReport>;
const destroy = destroySession as jest.MockedFunction<typeof destroySession>;

const IDLE: ReportRequestState = { status: "idle" };

function form(type?: string): FormData {
  const data = new FormData();
  if (type !== undefined) {
    data.set("type", type);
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
  queueReport.mockReset();
  destroy.mockReset();
  destroy.mockResolvedValue(undefined);
  jest.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("requestReportAction", () => {
  it("rejects missing and unknown report types without calling the API", async () => {
    const missing = await requestReportAction(IDLE, form());
    const unknown = await requestReportAction(IDLE, form("BOGUS"));

    expect(missing).toEqual({
      status: "error",
      message: "Choose one of the three report types and try again.",
    });
    expect(unknown).toEqual({
      status: "error",
      message: "Choose one of the three report types and try again.",
    });
    expect(sessionToken).not.toHaveBeenCalled();
    expect(queueReport).not.toHaveBeenCalled();
    expect(revalidate).not.toHaveBeenCalled();
  });

  it("queues a valid report, revalidates the page, and reports the job id", async () => {
    queueReport.mockResolvedValue({
      id: 9,
      type: "LOW_STOCK",
      status: "PENDING",
      createdAt: "2026-12-16T10:37:00Z",
    });

    const result = await requestReportAction(IDLE, form("LOW_STOCK"));

    expect(sessionToken).toHaveBeenCalledTimes(1);
    expect(queueReport).toHaveBeenCalledWith("LOW_STOCK", "jwt-token");
    expect(revalidate).toHaveBeenCalledWith("/reports");
    expect(result).toMatchObject({
      status: "success",
      reportId: 9,
      message:
        "Low stock report #9 queued. Generation runs in the background and the status below updates automatically.",
    });
    expect(typeof result.completedAt).toBe("number");
    expect(redirectTo).not.toHaveBeenCalled();
  });

  it("passes the queue-full 429 message through to the user", async () => {
    const message = "The report queue is full. Try again shortly.";
    queueReport.mockRejectedValue(new ApiError(429, message));

    const result = await requestReportAction(IDLE, form("INVENTORY_SUMMARY"));

    expect(result).toEqual({ status: "error", message });
    expect(revalidate).not.toHaveBeenCalled();
    expect(destroy).not.toHaveBeenCalled();
  });

  it("maps a 400 validation error to a stable message", async () => {
    queueReport.mockRejectedValue(new ApiError(400, "backend detail"));

    const result = await requestReportAction(IDLE, form("STOCK_MOVEMENTS"));

    expect(result).toEqual({
      status: "error",
      message: "The report request was not accepted. Choose a report type and try again.",
    });
    expect(destroy).not.toHaveBeenCalled();
  });

  it("clears the session and redirects to /login on 401", async () => {
    queueReport.mockRejectedValue(new ApiError(401, "Unauthorized"));

    await expect(requestReportAction(IDLE, form("LOW_STOCK"))).rejects.toThrow(
      "NEXT_REDIRECT:/login",
    );

    expect(destroy).toHaveBeenCalledTimes(1);
    expect(redirectTo).toHaveBeenCalledWith("/login");
  });

  it("explains an unavailable backend without leaking internals", async () => {
    queueReport.mockRejectedValue(new ApiUnavailableError("connect ECONNREFUSED"));

    const result = await requestReportAction(IDLE, form("LOW_STOCK"));

    expect(result).toEqual({
      status: "error",
      message: "Unable to reach the inventory API. Check that the backend is running and try again.",
    });
    expect(JSON.stringify(result)).not.toContain("ECONNREFUSED");
  });

  it("uses a generic message for unexpected failures", async () => {
    queueReport.mockRejectedValue(new Error("SQL state 42000 secret detail"));

    const result = await requestReportAction(IDLE, form("LOW_STOCK"));

    expect(result).toEqual({
      status: "error",
      message: "Something went wrong while requesting the report. Try again.",
    });
    expect(JSON.stringify(result)).not.toContain("SQL state");
  });
});
