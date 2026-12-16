/** @jest-environment node */

import { ApiError, ApiUnavailableError, apiRequest } from "@/lib/api";

jest.mock("@/lib/env", () => ({ getApiUrl: () => "https://api.test" }));

const fetchMock = jest.fn();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

function jsonResponse(body: unknown, status = 200, contentType = "application/json") {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": contentType },
  });
}

describe("apiRequest", () => {
  it("calls the backend with auth, accept, and no-store options", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: 3 }));

    const result = await apiRequest<{ id: number }>("/api/products/3", { token: "jwt-token" });

    expect(result).toEqual({ id: 3 });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.test/api/products/3");
    expect(init.method).toBe("GET");
    expect(init.cache).toBe("no-store");
    expect(init.redirect).toBe("manual");
    expect(init.body).toBeUndefined();
    const headers = init.headers as Headers;
    expect(headers.get("Accept")).toBe("application/json");
    expect(headers.get("Authorization")).toBe("Bearer jwt-token");
    expect(headers.has("Content-Type")).toBe(false);
  });

  it("omits Authorization when there is no token and serializes JSON bodies", async () => {
    fetchMock.mockResolvedValue(jsonResponse({ id: 9 }));

    await apiRequest("/api/reports", {
      method: "POST",
      token: null,
      body: { type: "LOW_STOCK" },
    });

    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(init.method).toBe("POST");
    expect(init.body).toBe(JSON.stringify({ type: "LOW_STOCK" }));
    const headers = init.headers as Headers;
    expect(headers.get("Content-Type")).toBe("application/json");
    expect(headers.has("Authorization")).toBe(false);
  });

  it("returns undefined for 204 No Content", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(
      apiRequest("/api/categories/1", { method: "DELETE", token: "jwt-token" }),
    ).resolves.toBeUndefined();
  });

  it("maps RFC 9457 problem+json errors to ApiError", async () => {
    const problem = {
      type: "about:blank",
      title: "Report not ready",
      status: 409,
      detail: "Report 7 is still queued. Try again shortly.",
      instance: "/api/reports/7/download",
    };
    fetchMock.mockResolvedValue(jsonResponse(problem, 409, "application/problem+json"));

    const error = await apiRequest("/api/reports/7/download", { token: "jwt-token" }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiError);
    const apiError = error as ApiError;
    expect(apiError.status).toBe(409);
    expect(apiError.message).toBe("Report 7 is still queued. Try again shortly.");
    expect(apiError.problem).toEqual(problem);
  });

  it("falls back to the problem title and then the HTTP status", async () => {
    fetchMock.mockResolvedValueOnce(
      jsonResponse({ title: "Forbidden", status: 403 }, 403, "application/problem+json"),
    );
    const titleError = (await apiRequest("/api/x").catch((caught: unknown) => caught)) as ApiError;
    expect(titleError).toBeInstanceOf(ApiError);
    expect(titleError.message).toBe("Forbidden");

    fetchMock.mockResolvedValueOnce(
      new Response("Internal error", { status: 500, headers: { "content-type": "text/plain" } }),
    );
    const plainError = (await apiRequest("/api/x").catch((caught: unknown) => caught)) as ApiError;
    expect(plainError).toBeInstanceOf(ApiError);
    expect(plainError.status).toBe(500);
    expect(plainError.message).toBe("Request failed with status 500");
    expect(plainError.problem).toBeUndefined();
  });

  it("handles a malformed JSON error body without throwing", async () => {
    fetchMock.mockResolvedValue(
      new Response("not-json", { status: 500, headers: { "content-type": "application/json" } }),
    );

    const error = (await apiRequest("/api/x").catch((caught: unknown) => caught)) as ApiError;

    expect(error).toBeInstanceOf(ApiError);
    expect(error.status).toBe(500);
    expect(error.message).toBe("Request failed with status 500");
    expect(error.problem).toBeUndefined();
  });

  it("wraps network failures in ApiUnavailableError and keeps the cause", async () => {
    const cause = new TypeError("fetch failed");
    fetchMock.mockRejectedValue(cause);

    const error = await apiRequest("/api/x", { token: "jwt-token" }).catch(
      (caught: unknown) => caught,
    );

    expect(error).toBeInstanceOf(ApiUnavailableError);
    expect((error as ApiUnavailableError).cause).toBe(cause);
  });
});
