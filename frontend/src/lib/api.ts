import "server-only";

import { API_URL } from "@/lib/env";
import type { ProblemDetail } from "@/lib/api-types";

export class ApiError extends Error {
  readonly status: number;
  readonly problem?: ProblemDetail;

  constructor(status: number, message: string, problem?: ProblemDetail) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.problem = problem;
  }
}

export class ApiUnavailableError extends Error {
  constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = "ApiUnavailableError";
  }
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Multipart payload sent as-is; mutually exclusive with `body`. */
  formData?: FormData;
  token?: string | null;
  signal?: AbortSignal;
}

/**
 * Single entry point for calls to the Spring Boot API. Runs on the server only:
 * the access token is attached here and never reaches browser JavaScript.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers({ Accept: "application/json" });
  if (options.body !== undefined && options.formData === undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`);
  }

  let response: Response;
  try {
    response = await fetch(`${API_URL}${path}`, {
      method: options.method ?? "GET",
      headers,
      body: options.formData ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
      cache: "no-store",
      redirect: "manual",
      signal: options.signal,
    });
  } catch (error) {
    throw new ApiUnavailableError("The inventory API is unavailable", { cause: error });
  }

  if (response.status === 204) {
    return undefined as T;
  }

  // RFC 9457 errors use `application/problem+json`, which is JSON too.
  const contentType = response.headers.get("content-type") ?? "";
  const payload: unknown = contentType.includes("json")
    ? await response.json().catch(() => null)
    : await response.text();

  if (!response.ok) {
    const problem = parseProblem(payload);
    throw new ApiError(response.status, messageFor(response.status, problem), problem);
  }

  return payload as T;
}

function parseProblem(payload: unknown): ProblemDetail | undefined {
  if (payload !== null && typeof payload === "object" && !Array.isArray(payload)) {
    return payload as ProblemDetail;
  }
  return undefined;
}

function messageFor(status: number, problem: ProblemDetail | undefined): string {
  return problem?.detail || problem?.title || `Request failed with status ${status}`;
}
