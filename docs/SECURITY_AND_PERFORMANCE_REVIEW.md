# Security and Performance Review (Phase 12)

Date: 2026-12-16

Scope: the Spring Boot 4.2 REST API (`backend/`) and the Next.js 16.5 BFF
(`frontend/`) delivered in Phases 0–11. The review covered authentication,
authorization, error contracts, actuator exposure, headers, input handling,
secrets, query patterns, locking, and background work. Every fix listed below is
covered by an automated test or a live HTTP check recorded in
[`PHASES.md`](PHASES.md).

## Findings and fixes

| # | Area | Finding | Resolution |
|---|---|---|---|
| 1 | Error handling | Failed report jobs stored `"Report generation failed: " + ex.getMessage()` on the job row, which is returned to the browser and exposed database/driver detail. | `ReportProcessor` now logs the exception server-side and stores only `ReportProcessor.FAILED_MESSAGE` ("Report generation failed. Please try again."). `ReportProcessorTest` asserts the generic text for exceptions with and without a message. |
| 2 | Error handling | Framework-level failures (unknown path, wrong method, wrong content type) bypassed `ApiExceptionHandler` and returned Spring's default error shape instead of `problem+json`. | Added explicit `NoResourceFoundException` (404), `HttpRequestMethodNotSupportedException` (405 with `Allow`) and `HttpMediaTypeNotSupportedException` (415) handlers. Enabling `spring.mvc.problemdetails.enabled` was tried and rejected because it intercepted validation errors and broke the documented `errors` field contract; the explicit handlers keep one contract. Covered by `ApiExceptionHandlerTest` and `SecurityHardeningTest`. |
| 3 | Actuator exposure | `/actuator/info` was publicly reachable. | Removed from the permit list; it now requires a valid JWT (and returns `{}`). `env`, `configprops`, `beans`, and `metrics` are not exposed and return 404 even when authenticated. |
| 4 | Information disclosure | The public `/actuator/health` body included component details, including the backend disk path and disk sizes. | Added `management.endpoint.health.show-components: never`; the public probe now returns overall `status` and groups only. Asserted in `SecurityHardeningTest` and verified live. |
| 5 | Browser headers | Next.js responses had no explicit hardening headers and advertised `X-Powered-By`. | `next.config.ts` disables `poweredByHeader` and sends `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Permissions-Policy: camera=(), microphone=(), geolocation=()`. Verified with `curl -I /login`. |
| 6 | Report copy | Reports page still described failed jobs as keeping "the reason", which is no longer true. | Copy now explains that failed jobs show generation did not finish so the request can be retried. |
| 7 | CSV proxy | The report download proxy's error path is hardened: malformed job ids are rejected before any backend call, upstream error bodies are never forwarded, `401` destroys the session cookie and redirects to `/login`, and CSV responses are sent with `Cache-Control: no-store` and `X-Content-Type-Options: nosniff` (with a `text/csv; charset=UTF-8` fallback if upstream omits the type). | Covered by eight tests in `report-download-route.test.ts` and the existing live CSV verification. |

## Verified controls

### Authentication and authorization

- Stateless Spring Security filter chain with a Nimbus HS256 JWT decoder that
  validates signature, issuer, and expiry. `SecurityHardeningTest` confirms that
  expired tokens, wrong-issuer tokens, tokens signed with a different secret,
  tampered tokens, and malformed tokens are rejected with `401`.
- Only `POST /api/auth/login` and `GET /actuator/health` are public. Missing
  tokens receive `401` on every protected GET and POST tested: auth, categories,
  suppliers, products, stock movements, dashboard, notifications, reports, and
  actuator info.
- `@EnableMethodSecurity` stays enabled and passwords are hashed with BCrypt
  (`AdminSeeder` stores the hash only). Login error responses do not reveal
  whether the username exists.
- CORS is disabled and no `Access-Control-Allow-Origin` header is returned, even
  to requests with an `Origin` header or preflight `OPTIONS` (tested in
  `SecurityHardeningTest`). The browser only talks to the same-origin Next.js
  server; the JWT is held in an `httpOnly`, `Secure`, `SameSite=Lax` cookie and is
  never readable by browser JavaScript.
- CSRF is disabled on the stateless API because it does not accept cookie
  credentials; every state-changing request requires `Authorization: Bearer`.
  The browser-facing writes are Next.js Server Actions, which are same-origin
  POSTs and re-verify the session token with the backend before acting.

### Input, errors, and files

- Request DTOs use Jakarta Bean Validation with `@Valid`; query-parameter type
  mismatches return `400` problem+json naming the parameter. The service layer
  remains authoritative for stock, uniqueness, and relation rules.
- CSV output quotes fields per RFC 4180 and prefixes formula triggers (`=`, `+`,
  `-`, `@`, tab, carriage return) with an apostrophe while leaving plain signed
  numbers intact; report filenames are generated server-side and never contain
  user input.
- Server Actions map backend failures to stable user-facing messages and never
  forward raw exceptions; the CSV proxy never forwards upstream error bodies.
- No secrets are committed: `.env` is ignored, `.env.example` contains
  placeholders, the backend refuses to start without a 256-bit `JWT_SECRET`, and
  tests use a dedicated `imd_test` database and test-only credentials.

### Known limitations (accepted for this academic deployment)

- JWTs are valid until expiry (8 hours by default) and cannot be revoked
  individually; sign-out clears the httpOnly cookie. A production system would
  add short-lived access tokens with refresh-token rotation or a denylist.
- Login has no rate limiting or account lockout; a production deployment should
  add it at the edge or with a filter.
- A Content-Security-Policy header is intentionally not set because Next.js
  emits inline hydration scripts; adding one requires a tested nonce setup.
- Local development is plain HTTP; production must terminate TLS in front of
  Next.js and Spring Boot. The cookie is marked `Secure` when
  `NODE_ENV=production` (`frontend/src/lib/session.ts`); local HTTP development
  relaxes only that flag while keeping `httpOnly` and `SameSite=Lax`.
- The application has a single administrator role; the JWT `roles` claim and
  `ROLE_` authority mapping are in place for future roles.

## Performance review

- **Query shapes:** Hibernate runs with `open-in-view: false` and
  `default_batch_fetch_size: 50`. Product search uses a fetch-joined query with
  filters and pagination (max 100 rows per page). The dashboard summary uses
  count/sum aggregate JPQL grouped by category plus a capped recent-movements
  query, avoiding N+1 loads.
- **Indexes:** Flyway migrations define indexes matching the read patterns:
  case-insensitive unique indexes on category/supplier names and product SKU,
  product category/supplier foreign keys, a low-stock composite index,
  stock-transaction `(product_id, created_at)` and `created_at` indexes, a
  partial unique index for active low-stock notifications, notification
  `(status, created_at)`, and report-job requester ordering. No new migration
  was needed in Phase 12.
- **Concurrency:** Stock movements lock the product row with
  `SELECT ... FOR UPDATE` inside one transaction and write an immutable ledger
  row. Product edits use `@Version` optimistic locking and return `409` on stale
  writes. Multi-threaded tests prove no lost stock updates, no overselling, and
  no duplicate alerts under overlapping monitor runs.
- **Background work:** Report generation uses a bounded
  `ThreadPoolExecutor` (2 workers, 25-slot queue, abort policy turning overload
  into `429`) and dispatches `CompletableFuture` jobs so `POST /api/reports`
  returns `202` immediately. Job state transitions use short per-step
  transactions, and interrupted jobs are recovered at startup.
- **Monitor:** The scheduled stock monitor evaluates low-stock candidates with an
  ordered Strategy chain and only writes notifications when the product's stock
  version changed since the last unread alert, backed by the partial unique index
  as a final guard.
- **Frontend:** Server Components render data on the server; client components
  are limited to charts, forms, and the report auto-refresh timer. CSV downloads
  stream through the Next.js route handler with `no-store`, and the browser never
  holds the JWT.
- **Capacity note:** Generated CSV bytes live in the `report_jobs` row while a
  job is retained (bounded by small report sizes and the queue limit). If report
  data grows substantially, move generated files to object storage and add a
  retention job.

## Verification summary

| Check | Result |
|---|---|
| `backend/mvnw.cmd test` | 92 tests, 0 failures (includes `SecurityHardeningTest`, `ApiExceptionHandlerTest`, `ReportExecutorConfigTest`) |
| `frontend/npm test -- --ci` | 6 suites, 47 tests passed (`format`, `api`, `proxy`, download route, report Server Action, `ReportRequestForm`) |
| `frontend/npm run lint` / `typecheck` / `build` | Exit code 0; production build succeeded |
| Live HTTP checks | `/actuator/health` public status only; `/actuator/info` 401; authenticated unknown path 404 `problem+json`; wrong method 405 `problem+json` with `Allow`; frontend hardening headers present, no `X-Powered-By` |
| CI workflow | `.github/workflows/ci.yml` parsed with `js-yaml`: backend job (PostgreSQL 18 service on `5433:5432`, Temurin 25) and frontend job (Node 24, `npm ci`, lint, typecheck, test, build) |
