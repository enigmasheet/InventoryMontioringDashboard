import { NextResponse, type NextRequest } from "next/server";

import { AUTH_COOKIE_NAME } from "@/lib/auth-cookie";

const PROTECTED_PREFIXES = [
  "/dashboard",
  "/products",
  "/categories",
  "/suppliers",
  "/stock",
  "/reports",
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

  if (pathname === "/login" && hasSessionCookie) {
    return NextResponse.redirect(new URL("/dashboard", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/login",
    "/dashboard/:path*",
    "/products/:path*",
    "/categories/:path*",
    "/suppliers/:path*",
    "/stock/:path*",
    "/reports/:path*",
    "/notifications/:path*",
  ],
};
