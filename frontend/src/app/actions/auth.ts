"use server";

import { redirect } from "next/navigation";

import { ApiError, ApiUnavailableError, apiRequest } from "@/lib/api";
import type { LoginResponse } from "@/lib/api-types";
import { createSession, destroySession } from "@/lib/session";

export type LoginState = {
  status: "idle" | "error";
  message?: string;
  fieldErrors?: Partial<Record<"username" | "password", string>>;
  username?: string;
};

export async function loginAction(_previousState: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get("username") ?? "").trim();
  const password = String(formData.get("password") ?? "");

  const fieldErrors: LoginState["fieldErrors"] = {};
  if (!username) {
    fieldErrors.username = "Enter your username.";
  }
  if (!password) {
    fieldErrors.password = "Enter your password.";
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { status: "error", message: "Check the highlighted fields.", fieldErrors, username };
  }

  try {
    const result = await apiRequest<LoginResponse>("/api/auth/login", {
      method: "POST",
      body: { username, password },
    });

    if (!result.accessToken) {
      return { status: "error", message: "The API returned an invalid response. Try again.", username };
    }

    await createSession(result.accessToken, result.expiresInSeconds);
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return { status: "error", message: "Invalid username or password.", username };
    }
    if (error instanceof ApiUnavailableError) {
      console.error("Login failed: the Spring Boot API is unreachable");
    } else {
      console.error("Login failed", error instanceof Error ? error.message : error);
    }
    return {
      status: "error",
      message: "Unable to sign in right now. Check that the API is running and try again.",
      username,
    };
  }

  // Outside the try/catch because redirect() throws a control-flow error.
  redirect("/dashboard");
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/login");
}
