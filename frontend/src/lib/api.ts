import "server-only";

import { getApiUrl } from "@/lib/env";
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

/** Narrows an untrusted JSON value to a plain object before reading fields. */
export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

interface RequestOptions {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  /** Multipart payload sent as-is; mutually exclusive with `body`. */
  formData?: FormData;
  token?: string | null;
  signal?: AbortSignal;
}

interface StreamOptions {
  method?: "GET" | "POST";
  /** Response content type expected from the upstream stream. */
  accept?: string;
  token?: string | null;
  signal?: AbortSignal;
}

async function send(path: string, init: RequestInit): Promise<Response> {
  const baseUrl = getApiUrl();
  try {
    return await fetch(`${baseUrl}${path}`, init);
  } catch (error) {
    throw new ApiUnavailableError("The inventory API is unavailable", { cause: error });
  }
}

/**
 * Single entry point for JSON calls to the Spring Boot API. Runs on the server
 * only: the access token is attached here and never reaches browser JavaScript.
 */
export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const headers = new Headers({ Accept: "application/json" });
  if (options.body !== undefined && options.formData === undefined) {
    headers.set("Content-Type", "application/json");
  }
  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`);
  }

  const response = await send(path, {
    method: options.method ?? "GET",
    headers,
    body: options.formData ?? (options.body === undefined ? undefined : JSON.stringify(options.body)),
    cache: "no-store",
    redirect: "manual",
    signal: options.signal,
  });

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

/**
 * Opens a non-JSON upstream response, such as a CSV download, without parsing
 * its body. Callers own status handling and streaming the returned Response.
 */
export async function apiStream(path: string, options: StreamOptions = {}): Promise<Response> {
  const headers = new Headers({ Accept: options.accept ?? "application/octet-stream" });
  if (options.token) {
    headers.set("Authorization", `Bearer ${options.token}`);
  }
  return send(path, {
    method: options.method ?? "GET",
    headers,
    cache: "no-store",
    redirect: "manual",
    signal: options.signal,
  });
}

/** Keeps only recognized RFC 9457 fields from an untrusted error payload. */
export function parseProblem(payload: unknown): ProblemDetail | undefined {
  if (!isRecord(payload)) {
    return undefined;
  }
  const problem: ProblemDetail = {};
  if (typeof payload.type === "string") {
    problem.type = payload.type;
  }
  if (typeof payload.title === "string") {
    problem.title = payload.title;
  }
  if (typeof payload.status === "number" && Number.isFinite(payload.status)) {
    problem.status = payload.status;
  }
  if (typeof payload.detail === "string") {
    problem.detail = payload.detail;
  }
  if (typeof payload.instance === "string") {
    problem.instance = payload.instance;
  }
  if (typeof payload.timestamp === "string") {
    problem.timestamp = payload.timestamp;
  }
  if (isRecord(payload.errors)) {
    const errors: Record<string, string> = {};
    for (const [field, reason] of Object.entries(payload.errors)) {
      if (typeof reason === "string") {
        errors[field] = reason;
      }
    }
    if (Object.keys(errors).length > 0) {
      problem.errors = errors;
    }
  }
  return Object.keys(problem).length > 0 ? problem : undefined;
}

function messageFor(status: number, problem: ProblemDetail | undefined): string {
  return problem?.detail || problem?.title || `Request failed with status ${status}`;
}
