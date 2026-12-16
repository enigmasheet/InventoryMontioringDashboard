import "server-only";

const DEFAULT_API_URL = "http://localhost:8080";

/**
 * Validates the server-only Spring Boot base URL. Local development and tests
 * fall back to localhost; production deployments must configure an HTTP(S) URL
 * explicitly so a missing environment variable fails fast instead of silently
 * calling a developer machine.
 */
export function resolveApiUrl(
  raw: string | undefined,
  nodeEnv: string | undefined = process.env.NODE_ENV,
): string {
  const value = raw?.trim();
  const allowLocalFallback = nodeEnv === "development" || nodeEnv === "test";
  if (!value && !allowLocalFallback) {
    throw new Error("API_URL is required outside development and test.");
  }

  let parsed: URL;
  try {
    parsed = new URL(value || DEFAULT_API_URL);
  } catch {
    throw new Error("API_URL must be a valid absolute HTTP(S) URL.");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new Error("API_URL must use the http or https protocol.");
  }
  return parsed.toString().replace(/\/+$/, "");
}

/**
 * The browser never talks to Spring Boot directly. All API calls happen on the
 * Next.js server, which keeps the JWT in an httpOnly cookie. Resolve the URL
 * lazily so production builds do not require runtime configuration at import
 * time; a missing or invalid URL still fails fast on the first server request.
 */
export function getApiUrl(): string {
  return resolveApiUrl(process.env.API_URL);
}
