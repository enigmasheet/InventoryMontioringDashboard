/** @jest-environment node */

jest.mock("@/lib/reports", () => ({ openReportDownload: jest.fn() }));
jest.mock("@/lib/session", () => ({
  getSessionToken: jest.fn(),
  destroySession: jest.fn(),
}));

import { NextRequest } from "next/server";

import { GET } from "@/app/(app)/reports/[id]/download/route";
import { openReportDownload } from "@/lib/reports";
import { destroySession, getSessionToken } from "@/lib/session";

const openDownload = openReportDownload as jest.MockedFunction<typeof openReportDownload>;
const sessionToken = getSessionToken as jest.MockedFunction<typeof getSessionToken>;
const destroy = destroySession as jest.MockedFunction<typeof destroySession>;

function callRoute(id: string): Promise<Response> {
  return GET(new NextRequest(`http://localhost:3000/reports/${id}/download`), {
    params: Promise.resolve({ id }),
  });
}

function redirectTarget(response: Response): string {
  const location = response.headers.get("location");
  expect(location).toBeTruthy();
  const url = new URL(location as string, "http://localhost:3000");
  return `${url.pathname}${url.search}`;
}

beforeEach(() => {
  openDownload.mockReset();
  sessionToken.mockReset();
  destroy.mockReset();
  destroy.mockResolvedValue(undefined);
});

describe("report CSV download proxy", () => {
  it("rejects a malformed job id before reading the session", async () => {
    for (const id of ["abc", "0", "-1", "1.5", "1%20"]) {
      const response = await callRoute(id);

      expect(response.status).toBe(307);
      expect(redirectTarget(response)).toBe("/reports?error=not-found");
    }
    expect(sessionToken).not.toHaveBeenCalled();
    expect(openDownload).not.toHaveBeenCalled();
  });

  it("redirects to /login when there is no session token", async () => {
    sessionToken.mockResolvedValue(null);

    const response = await callRoute("7");

    expect(response.status).toBe(307);
    expect(redirectTarget(response)).toBe("/login");
    expect(openDownload).not.toHaveBeenCalled();
  });

  it("streams a completed CSV with safe headers", async () => {
    const csv = "SKU,Name\r\nBEV-COLA,Cola 500 ml\r\n";
    sessionToken.mockResolvedValue("jwt-token");
    openDownload.mockResolvedValue(
      new Response(csv, {
        status: 200,
        headers: {
          "content-type": "text/csv;charset=UTF-8",
          "content-disposition": 'attachment; filename="inventory-summary-20261216-103519Z.csv"',
        },
      }),
    );

    const response = await callRoute("7");

    expect(openDownload).toHaveBeenCalledWith(7, "jwt-token");
    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/csv;charset=UTF-8");
    expect(response.headers.get("content-disposition")).toBe(
      'attachment; filename="inventory-summary-20261216-103519Z.csv"',
    );
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
    await expect(response.text()).resolves.toBe(csv);
    expect(destroy).not.toHaveBeenCalled();
  });

  it("falls back to a CSV content type when upstream omits it", async () => {
    sessionToken.mockResolvedValue("jwt-token");
    const upstream = new Response("A,B\r\n", { status: 200 });
    upstream.headers.delete("content-type");
    openDownload.mockResolvedValue(upstream);

    const response = await callRoute("7");

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toBe("text/csv; charset=UTF-8");
    expect(response.headers.get("content-disposition")).toBeNull();
  });

  it.each([
    [409, "/reports?error=not-ready"],
    [404, "/reports?error=not-found"],
    [500, "/reports?error=failed"],
    [403, "/reports?error=failed"],
  ])("maps upstream %i to %s without exposing the body", async (status, target) => {
    sessionToken.mockResolvedValue("jwt-token");
    openDownload.mockResolvedValue(
      new Response('{"detail":"internal detail"}', {
        status,
        headers: { "content-type": "application/json" },
      }),
    );

    const response = await callRoute("7");

    expect(response.status).toBe(307);
    expect(redirectTarget(response)).toBe(target);
    expect(destroy).not.toHaveBeenCalled();
  });

  it("clears an expired session on upstream 401 and redirects to /login", async () => {
    sessionToken.mockResolvedValue("expired-token");
    openDownload.mockResolvedValue(new Response(null, { status: 401 }));

    const response = await callRoute("7");

    expect(response.status).toBe(307);
    expect(redirectTarget(response)).toBe("/login");
    expect(destroy).toHaveBeenCalledTimes(1);
  });

  it("redirects to unavailable when the backend cannot be reached", async () => {
    sessionToken.mockResolvedValue("jwt-token");
    openDownload.mockRejectedValue(new Error("connect ECONNREFUSED"));

    const response = await callRoute("7");

    expect(response.status).toBe(307);
    expect(redirectTarget(response)).toBe("/reports?error=unavailable");
  });

  it("redirects to failed when upstream returns ok without a body", async () => {
    sessionToken.mockResolvedValue("jwt-token");
    openDownload.mockResolvedValue(new Response(null, { status: 200 }));

    const response = await callRoute("7");

    expect(response.status).toBe(307);
    expect(redirectTarget(response)).toBe("/reports?error=failed");
  });
});
