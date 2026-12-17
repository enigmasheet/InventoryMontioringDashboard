/** @jest-environment node */

jest.mock("@/lib/auth-cookie", () => ({ AUTH_COOKIE_NAME: "imd_session" }));

import { NextRequest } from "next/server";

import { config, proxy } from "@/proxy";

function target(response: Response): string {
  const location = response.headers.get("location");
  expect(location).toBeTruthy();
  return new URL(location as string, "http://localhost:3000").pathname;
}

describe("proxy gate", () => {
  it.each([
    "/dashboard",
    "/analytics",
    "/products",
    "/products/12",
    "/categories",
    "/suppliers",
    "/stock",
    "/reports",
    "/reports/7/download",
    "/forecast",
    "/notifications",
  ])("redirects %s to /login without a session cookie", (path) => {
    const response = proxy(new NextRequest(`http://localhost:3000${path}`));

    expect(response.status).toBe(307);
    expect(target(response)).toBe("/login");
  });

  it.each(["/dashboard", "/analytics", "/reports/7/download", "/forecast", "/notifications"])(
    "lets %s through when a session cookie is present",
    (path) => {
      const request = new NextRequest(`http://localhost:3000${path}`, {
        headers: { cookie: "imd_session=opaque-token" },
      });

      const response = proxy(request);

      expect(response.status).toBe(200);
      expect(response.headers.get("location")).toBeNull();
    },
  );

  it("never redirects /login based on cookie presence alone", () => {
    const withoutCookie = proxy(new NextRequest("http://localhost:3000/login"));
    const withCookie = proxy(
      new NextRequest("http://localhost:3000/login", {
        headers: { cookie: "imd_session=expired-token" },
      }),
    );

    expect(withoutCookie.status).toBe(200);
    expect(withoutCookie.headers.get("location")).toBeNull();
    expect(withCookie.status).toBe(200);
    expect(withCookie.headers.get("location")).toBeNull();
  });

  it("does not treat lookalike path prefixes as protected", () => {
    const reportsLike = proxy(new NextRequest("http://localhost:3000/reports-archive"));
    const stockLike = proxy(new NextRequest("http://localhost:3000/stockroom"));

    expect(reportsLike.status).toBe(200);
    expect(reportsLike.headers.get("location")).toBeNull();
    expect(stockLike.status).toBe(200);
    expect(stockLike.headers.get("location")).toBeNull();
  });

  it("registers every protected route family in the matcher", () => {
    expect(config.matcher).toEqual(
      expect.arrayContaining([
        "/dashboard/:path*",
        "/analytics/:path*",
        "/products/:path*",
        "/categories/:path*",
        "/suppliers/:path*",
        "/stock/:path*",
        "/reports/:path*",
        "/forecast/:path*",
        "/notifications/:path*",
      ]),
    );
  });
});
