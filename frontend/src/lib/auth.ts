import "server-only";

import { cache } from "react";
import { redirect } from "next/navigation";

import { ApiError, apiRequest } from "@/lib/api";
import type { AuthUser } from "@/lib/api-types";
import { getSessionToken } from "@/lib/session";

/**
 * Data Access Layer for the current user. Verifies the JWT against Spring Boot
 * instead of trusting the cookie's presence, and deduplicates the lookup within
 * a single request.
 */
export const getCurrentUser = cache(async (): Promise<AuthUser | null> => {
  const token = await getSessionToken();
  if (!token) {
    return null;
  }

  try {
    return await apiRequest<AuthUser>("/api/auth/me", { token });
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null;
    }
    throw error;
  }
});

export async function requireUser(): Promise<AuthUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login");
  }
  return user;
}

/**
 * Verifies the current user with Spring Boot and returns the raw JWT for
 * server-to-server API calls. Used by Server Actions and data-loading pages.
 */
export async function requireSessionToken(): Promise<string> {
  const user = await getCurrentUser();
  const token = await getSessionToken();
  if (!user || !token) {
    redirect("/login");
  }
  return token;
}
