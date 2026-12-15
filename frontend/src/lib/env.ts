import "server-only";

/**
 * The browser never talks to Spring Boot directly. All API calls happen on the
 * Next.js server, which keeps the JWT in an httpOnly cookie.
 */
export const API_URL = (process.env.API_URL?.trim() || "http://localhost:8080").replace(/\/+$/, "");
