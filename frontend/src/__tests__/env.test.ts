/** @jest-environment node */

import { getApiUrl, resolveApiUrl } from "@/lib/env";

describe("resolveApiUrl", () => {
  it("falls back to localhost only in development and test", () => {
    expect(resolveApiUrl(undefined, "test")).toBe("http://localhost:8080");
    expect(resolveApiUrl("  ", "development")).toBe("http://localhost:8080");
  });

  it("drops trailing slashes from a valid HTTP(S) base URL", () => {
    expect(resolveApiUrl("http://localhost:8080/", "production")).toBe("http://localhost:8080");
    expect(resolveApiUrl("https://api.example.test/inventory///", "production")).toBe(
      "https://api.example.test/inventory",
    );
  });

  it("requires API_URL outside development and test", () => {
    expect(() => resolveApiUrl(undefined, "production")).toThrow(
      "API_URL is required outside development and test.",
    );
    expect(() => resolveApiUrl(undefined, "staging")).toThrow(
      "API_URL is required outside development and test.",
    );
  });

  it("rejects malformed URLs and non-HTTP(S) protocols", () => {
    expect(() => resolveApiUrl("not a url", "production")).toThrow(
      "API_URL must be a valid absolute HTTP(S) URL.",
    );
    expect(() => resolveApiUrl("ftp://internal.example", "production")).toThrow(
      "API_URL must use the http or https protocol.",
    );
    expect(() => resolveApiUrl("javascript:alert(1)", "production")).toThrow(
      "API_URL must use the http or https protocol.",
    );
  });
});

describe("getApiUrl", () => {
  const originalApiUrl = process.env.API_URL;

  afterEach(() => {
    if (originalApiUrl === undefined) {
      delete process.env.API_URL;
    } else {
      process.env.API_URL = originalApiUrl;
    }
  });

  it("reads API_URL lazily on each call instead of at module load", () => {
    process.env.API_URL = "https://first.example/";
    expect(getApiUrl()).toBe("https://first.example");

    process.env.API_URL = "https://second.example/inventory/";
    expect(getApiUrl()).toBe("https://second.example/inventory");
  });

  it("falls back to localhost when API_URL is unset in test", () => {
    delete process.env.API_URL;
    expect(getApiUrl()).toBe("http://localhost:8080");
  });
});
