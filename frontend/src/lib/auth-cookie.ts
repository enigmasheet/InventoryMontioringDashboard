/**
 * Shared between the proxy and server-only helpers, so it must not import
 * `server-only` or any Node-specific module.
 */
export const AUTH_COOKIE_NAME = process.env.AUTH_COOKIE_NAME?.trim() || "imd_session";
