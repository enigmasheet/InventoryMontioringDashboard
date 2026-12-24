/** @jest-environment node */

import { ApiError } from "@/lib/api";
import type { ResetSummaryResponse } from "@/lib/api-types";
import { resetDemoData } from "@/lib/admin";

const fetchMock = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>();

const SUMMARY: ResetSummaryResponse = {
  demandHistoryDeleted: 840,
  notificationsDeleted: 2,
  reportJobsDeleted: 1,
  stockMovementsDeleted: 5,
  productsDeleted: 14,
  suppliersDeleted: 10,
  categoriesDeleted: 5,
  usersPreserved: 1,
};

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  jest.restoreAllMocks();
});

describe("admin API helpers", () => {
  it("posts to the reset endpoint with the bearer token and no request body", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify(SUMMARY), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    const result = await resetDemoData("jwt-token");

    expect(result).toEqual(SUMMARY);
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toMatch(/\/api\/admin\/reset$/);
    expect(init?.method).toBe("POST");
    expect(init?.body).toBeUndefined();
    const headers = init?.headers as Headers;
    expect(headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(headers.get("Accept")).toBe("application/json");
    expect(headers.get("Content-Type")).toBeNull();
  });

  it("surfaces a 409 problem detail message for active report jobs", async () => {
    fetchMock.mockResolvedValue(
      new Response(
        JSON.stringify({
          title: "Reset unavailable",
          status: 409,
          detail: "Report generation is in progress. Wait for active reports to finish and try again.",
        }),
        { status: 409, headers: { "Content-Type": "application/problem+json" } },
      ),
    );

    await expect(resetDemoData("jwt-token")).rejects.toMatchObject({
      status: 409,
      message: "Report generation is in progress. Wait for active reports to finish and try again.",
    });
    await expect(resetDemoData("jwt-token")).rejects.toBeInstanceOf(ApiError);
  });
});
