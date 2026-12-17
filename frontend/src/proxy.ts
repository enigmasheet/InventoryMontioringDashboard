import { NextResponse, type NextRequest } from "next/server";

import { AUTH_COOKIE_NAME } from "@/lib/auth-cookie";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/analytics",
  "/products",
  "/categories",
  "/suppliers",
  "/stock",
  "/reports",
  "/forecast",
  "/notifications",
];

/**
 * Optimistic gate only: a cookie can be expired or forged, so the dashboard
 * layout and every Server Action still verify the session with Spring Boot.
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSessionCookie = request.cookies.has(AUTH_COOKIE_NAME);
  const isProtected = PROTECTED_PREFIXES.some(
    (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`),
  );

  if (isProtected && !hasSessionCookie) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  // `/login` is intentionally not redirected based on cookie presence alone: an
  // expired or forged cookie would bounce between /login and /dashboard. The
  // login page verifies the token with Spring Boot and redirects only when valid.
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/dashboard/:path*",
    "/analytics/:path*",
    "/products/:path*",
    "/categories/:path*",
    "/suppliers/:path*",
    "/stock/:path*",
    "/reports/:path*",
    "/forecast/:path*",
    "/notifications/:path*",
  ],
};
