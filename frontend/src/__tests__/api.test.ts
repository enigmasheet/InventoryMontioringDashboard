/** @jest-environment node */

import {
  ApiError,
  ApiUnavailableError,
  apiRequest,
  apiStream,
  parseProblem,
} from "@/lib/api";

const fetchMock = jest.fn<Promise<Response>, [RequestInfo | URL, RequestInit?]>();

beforeEach(() => {
  fetchMock.mockReset();
  global.fetch = fetchMock as unknown as typeof fetch;
});

afterEach(() => {
  jest.restoreAllMocks();
});

function jsonResponse(body: unknown, status = 200, contentType = "application/json"): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": contentType },
  });
}

describe("api transport helpers", () => {
  it("streams non-JSON responses with auth and no-store settings", async () => {
    fetchMock.mockResolvedValue(
      new Response("SKU,Name\r\n", { status: 200, headers: { "Content-Type": "text/csv" } }),
    );

    const response = await apiStream("/api/reports/7/download", {
      accept: "text/csv",
      token: "jwt-token",
    });

    expect(response.status).toBe(200);
    expect(await response.text()).toBe("SKU,Name\r\n");
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://localhost:8080/api/reports/7/download");
    expect(init?.cache).toBe("no-store");
    expect(init?.redirect).toBe("manual");
    const headers = init?.headers as Headers;
    expect(headers.get("Accept")).toBe("text/csv");
    expect(headers.get("Authorization")).toBe("Bearer jwt-token");
  });

  it("wraps network failures in ApiUnavailableError for streams and requests", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));

    await expect(apiStream("/api/reports/7/download")).rejects.toBeInstanceOf(
      ApiUnavailableError,
    );
    await expect(apiRequest("/api/dashboard/summary")).rejects.toBeInstanceOf(
      ApiUnavailableError,
    );
  });

  it("returns undefined for 204 No Content responses", async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));

    await expect(apiRequest("/api/products/1", { method: "DELETE" })).resolves.toBeUndefined();
  });

  it("normalizes a JSON problem response into an ApiError with field errors", async () => {
    fetchMock.mockResolvedValue(
      jsonResponse(
        {
          type: "about:blank",
          title: "Validation failed",
          status: 400,
          detail: "Invalid adjustment",
          instance: "/api/stock/movements",
          timestamp: "2026-12-16T10:00:00Z",
          errors: { quantity: "must not be zero", ignored: 42 },
        },
        400,
        "application/problem+json",
      ),
    );

    const failure = apiRequest("/api/stock/movements", { method: "POST", body: { quantity: 0 } });
    await expect(failure).rejects.toBeInstanceOf(ApiError);
    await failure.catch((error: ApiError) => {
      expect(error.status).toBe(400);
      expect(error.message).toBe("Invalid adjustment");
      expect(error.problem).toEqual({
        type: "about:blank",
        title: "Validation failed",
        status: 400,
        detail: "Invalid adjustment",
        instance: "/api/stock/movements",
        timestamp: "2026-12-16T10:00:00Z",
        errors: { quantity: "must not be zero" },
      });
    });
  });

  it("falls back to the HTTP status for non-JSON error bodies", async () => {
    fetchMock.mockResolvedValue(
      new Response("gateway timeout", { status: 502, headers: { "Content-Type": "text/plain" } }),
    );

    await expect(apiRequest("/api/dashboard/summary")).rejects.toMatchObject({
      name: "ApiError",
      status: 502,
      message: "Request failed with status 502",
    });
  });
});

describe("parseProblem", () => {
  it("keeps only recognized string and finite number fields", () => {
    expect(
      parseProblem({
        title: "Conflict",
        status: Number.NaN,
        detail: 12,
        errors: { sku: "duplicate", count: 3 },
        extra: "ignored",
      }),
    ).toEqual({ title: "Conflict", errors: { sku: "duplicate" } });
  });

  it("returns undefined for non-object or unrecognized payloads", () => {
    expect(parseProblem(null)).toBeUndefined();
    expect(parseProblem("problem")).toBeUndefined();
    expect(parseProblem({ errors: {} })).toBeUndefined();
    expect(parseProblem({ status: "400" })).toBeUndefined();
  });
});
