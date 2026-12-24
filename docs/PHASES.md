# Implementation Phase Tracker

Status values: `Pending`, `In progress`, `Done`, `Blocked`.

| Phase | Scope | Acceptance criteria | Status |
|---|---|---|---|
| 0 | Repository foundation | `.env.example`, `.gitignore`, Docker Compose PostgreSQL 18, README setup, phase tracker; `docker compose up -d` reports healthy | Done |
| 1 | Backend skeleton | Spring Boot 4.2 / Java 25 target, Maven Wrapper, profiles, Actuator health, database connection | Done |
| 2 | Schema and entities | Flyway `V1__init.sql`, JPA entities/enums/repositories, `ddl-auto=validate` | Done |
| 3 | Authentication backend | Seeded admin, BCrypt, JWT login/me endpoints, role-based security | Done |
| 4 | Frontend shell and login | Next.js App Router, Tailwind, login Server Action, httpOnly cookie, proxy gate, dashboard shell | Done |
| 5 | Categories | Category CRUD API + UI, validation, pagination, duplicate handling | Done |
| 6 | Suppliers | Supplier CRUD API + UI, validation, pagination | Done |
| 7 | Products | Product CRUD, category/supplier relations, search/filter/pagination, optimistic version handling, UI | Done |
| 8 | Stock | Stock in/out/adjustment, transactional consistency, history, product stock panel | Done |
| 9 | Dashboard | Summary endpoint, KPI cards, charts, recent transactions, low-stock table | Done |
| 10 | Alerts and notifications | Strategy-based rules, notifications table/API, scheduled monitor, UI | Done |
| 11 | Reports | Bounded executor, `CompletableFuture` CSV generation, download proxy, reports page | Done |
| 12 | Tests and hardening | Unit/slice/integration/concurrency tests, security and performance review, CI | Done |
| 13 | Documentation and demo | README, ER/use-case diagrams, Postman collection, screenshots, optional deployment | Done |
| 14 | Demand CSV import and forecasting | Validated atomic CSV import (`POST /api/forecast/import`), seasonal+trend and moving-average forecasts (`GET /api/forecast`), Flyway `V3`, `/forecast` UI with chart and table, tests and docs | Done |
| 14 (extension) | Demo data controls | Deterministic CSV generator + local download, one-click generate & import, admin-only workspace reset (`POST /api/admin/reset`) with optional sample reload, tests and docs | Done |
| 15 | Forecast views, dashboard card, frontend hardening | Split `/forecast`, `/forecast/import`, `/forecast/generate`; granularity (`WEEKLY`/`MONTHLY`/`QUARTERLY`/`YEARLY`) via API + URL; holdout backtest MAE/MAPE; forecast CSV export, insights, methodology card, history-window filter; dashboard forecast overview card; runtime API guards, shared `apiStream`, validated `API_URL`, CSS variable chart colors | Done |
| 16 | Monitoring and analytics improvements | Alert lifecycle (`RESOLVED`, `resolvedAt`, Flyway `V4`) with transactional reconciliation, re-alert rules, and resolved UI filter; inventory analytics API (`GET /api/analytics/inventory?window=30\|90\|365`) and `/analytics` page; dashboard `days=7\|14\|30\|90` trend window; ADMIN-only `GET /api/admin/monitor/status` and `/notifications` monitor card; tests and docs | Done |
| 16 (extension) | Insights UX, instant navigation, and stock-seeded demo data | Unified **Insights** nav entry and two-tab `Inventory health` / `Demand forecast` switch with shared Import CSV and Generate demo data actions; `'use cache: private'` auth and Suspense-streamed layout and Insights shells with no Instant Insight overlay; optional `stock_in_qty`/`stock_out_qty` CSV columns seeding a backdated stock ledger for new or zero-stock/no-ledger products so generated demo data populates analytics; updated generator/sample/OpenAPI/Postman/tests/docs | Done |
| 17 | Realistic demo data | Frontend generator only (`frontend/src/lib/demand-csv-generator.ts`; backend/API/CSV schema unchanged): 14 SKUs across 5 categories and 10 suppliers with varied prices, minimums, and lifecycle shapes (launch ramp, mature flatliner, declining, strong grower, slow mover, overstocked); stochastic per-month demand via seeded PRNG with per-SKU promo months and Nov/Dec holiday lift; `stock_in_qty`/`stock_out_qty` written for every generated month from a periodic-review `(s, S)` policy (reorder point/order-up-to, case-pack rounding, lost-sales stockouts) yielding sawtooth on-hand, occasional below-minimum months, one SKU closing at 0, one with no outbound for ~4 recent months (dormant at 30/90 days, not 365), and one high days-of-cover SKU; regenerate `docs/sample-demand-history.csv` and `frontend/public/sample-demand-history.csv`; update generator preview stats/copy, Jest fixtures/tests, UI copy mentioning nine SKUs, README, PHASES, and Postman description. Acceptance: parser invariants hold (integer values, consistent per-SKU metadata, non-negative running balance), output is deterministic per seed for 12/24/36/60-month windows, default 60-month output is 840 rows, samples match generator byte-for-byte, and lint/typecheck/Jest/build/`verify:docs` pass. Local DB is not reset by this phase (new seed applies after a manual Reset data → Load sample) | Done |

## Current focus

Phases 0–17 are complete. **Phase 17 (realistic demo data) is complete.**

Phase 17 upgraded only the frontend demo CSV generator: 14 SKUs across
5 categories and 10 suppliers with varied prices, minimums, and lifecycle
shapes; stochastic per-month demand with per-SKU promo months, a Nov/Dec holiday
lift, occasional unplanned spikes, and a full-history periodic-review `(s, S)`
inventory ledger with case-pack rounding and lost-sales stockouts (one stock-in
on day 1 and one stock-out on day 15 per SKU-month, matching the existing
`ForecastService` seeding). Accepted defaults: 60 months, end month `2026-12`,
seed `313`; 12/24/36/60-month output is deterministic per seed and passes
`DemandCsvParser` validation (non-negative running balance, integer quantities,
consistent metadata). Default output is 840 rows / 68,781 bytes with 1,362
seeded stock movements closing at 4,702 units / 18,014.05 (2 low-stock,
1 out-of-stock closing at zero, 1 dormant with no outbound in the last four
months, and 1 high days-of-cover SKU); a 12-month window emits 261 movements and
closes at 5,161 units. Prices remain fixed per SKU because the parser requires
one `unit_price` per SKU per file; time-varying prices or multiple movements per
month would require a backend contract change and are out of scope. The local
demo workspace is not reset by this phase — existing stocked products skip stock
seeding on re-import, so the new ledger becomes visible after a manual
**Reset data → Load sample**.

Phase 16 adds the alert lifecycle
(`RESOLVED` status, `resolvedAt`, Flyway `V4__notification_lifecycle.sql`,
transactional reconciliation on stock movements plus scheduled-monitor
recovery), inventory analytics (`GET /api/analytics/inventory` and `/analytics`),
the dashboard trend window (`days=7|14|30|90`), and the ADMIN-only stock monitor
status endpoint and notifications card.

The Phase 16 extension adds the unified **Insights** navigation entry and
two-tab `Inventory health` / `Demand forecast` switch with shared Import CSV and
Generate demo data actions, static streaming route shells
(`(app)/layout.tsx`, `/analytics`, `/forecast`) with private-cached
authentication (`'use cache: private'`), and optional
`stock_in_qty`/`stock_out_qty` CSV columns that seed a backdated stock ledger so
generated demo data populates analytics across 30/90/365-day windows.

Phase 15 splits forecasting into a forecast-only
explorer (`/forecast`) plus focused `/forecast/import` and `/forecast/generate`
pages, adds time granularity (`WEEKLY`, `MONTHLY`, `QUARTERLY`, `YEARLY`) and
historical holdout backtest accuracy to `GET /api/forecast`, and adds a compact
forecast overview card to `/dashboard`.

Phase 14 (demand CSV import and
forecasting) is complete: Flyway `V3__demand_forecast.sql`, validated
all-or-nothing CSV import with row-level errors, on-request forecasts using
seasonal decomposition + linear trend (or recent 6-month moving average for
12–23 month series), the `/forecast` dashboard page with Recharts chart, sample
CSV, tests, and OpenAPI/Postman/README updates.

Phase 14 extension (demo data controls) is complete: the `/forecast` page now
has a **Demo data and reset** card backed by a shared pure-TypeScript
deterministic CSV generator (12/24/36/60 months, `YYYY-MM` end month, seed;
defaults reproduce the bundled sample byte-for-byte — 9 SKUs / 540 rows when
this extension shipped, now 14 SKUs / 840 rows after Phase 17), local
**Download CSV**, one-click **Generate & import** through the existing
validated import endpoint, and an administrator-only **Reset data** Server
Action backed by `POST /api/admin/reset` (`TRUNCATE ... RESTART IDENTITY
CASCADE` in one transaction, keeping users and Flyway history, `409` while a
report job is active, optional post-reset sample reload).

## Local toolchain

| Tool | Installed | Target / note |
|---|---|---|
| JDK | 26.0.1 | Compile with `--release 25` so the artifact targets Java 25 |
| Maven | Not installed | Maven Wrapper 3.10.2 verified in `backend/` |
| Node.js | 24.14.1 | Next.js 16 requires 20.9+; Node 24 is compatible |
| npm | 11.13.0 | Use the package lockfile |
| Docker | 29.9.2 | Docker Desktop is running |
| Docker Compose | 5.6.1 | PostgreSQL 18.7 container verified |

## Verification log

| Date | Phase | Command | Result |
|---|---|---|---|
| 2026-12-15 | 0 | `docker compose config --quiet` | Exit code 0 |
| 2026-12-15 | 0 | `docker compose up -d` | Network, volume, and `imd-postgres` created |
| 2026-12-15 | 0 | `docker compose ps` | `imd-postgres` reported `healthy` |
| 2026-12-15 | 0 | `docker compose exec -T db psql -U imd -d imd -c "select version();"` | PostgreSQL 18.7 |
| 2026-12-15 | 0 | `git check-ignore -v .env` | `.env` matched `.gitignore:2` |
| 2026-12-15 | 1 | `.\mvnw.cmd test` | Tests passed; Spring Boot 4.2.0, Spring 7.1.0, Hibernate 7.4.15 |
| 2026-12-15 | 1 | `.\mvnw.cmd spring-boot:run` + `GET /actuator/health` | HTTP 200, `status: UP`, `db: UP` (PostgreSQL 18.7) |
| 2026-12-15 | 2 | `.\mvnw.cmd test` | `BUILD SUCCESS`; Flyway applied `V1 - init`; Hibernate `ddl-auto=validate` passed; 7 repositories found |
| 2026-12-15 | 3 | `.\mvnw.cmd test` | `BUILD SUCCESS`; 6 tests passed (login/me, wrong password, blank input, missing and invalid token) |
| 2026-12-15 | 3 | `spring-boot:run` + live HTTP calls | Seeded `admin`; login returned 8h JWT (`ADMIN`); `/api/auth/me` returned the user; wrong password and unauthenticated call both `401` |
| 2026-12-15 | 4 | `npm run lint` | Exit code 0 after aliasing the TypeScript 6 API for `typescript-eslint` |
| 2026-12-15 | 4 | `npm run typecheck` | Exit code 0 with TypeScript 7.0.2 (`tsc --noEmit`) |
| 2026-12-15 | 4 | `npm run build` | `next build` succeeded with Cache Components and the proxy registered |
| 2026-12-15 | 4 | Live HTTP + `agent-browser` (production build) | No cookie on `/dashboard` → 307 `/login`; real login reached `/dashboard` with "Welcome back, System"; `imd_session` cookie was httpOnly, Secure, SameSite=Lax, Path `/`, and `document.cookie` was empty; valid cookie on `/login` → `/dashboard`; forged cookie on `/dashboard` settled on `/login` with no redirect loop; Sign out returned to `/login` and removed the cookie; wrong password stayed on `/login` with "Invalid username or password." |
| 2026-12-15 | 5 | `.\mvnw.cmd test` | `BUILD SUCCESS`; 13 tests passed (5 auth, 7 category, 1 context); category tests cover CRUD, case-insensitive duplicate create/update, validation, search pagination, 404, and 401 |
| 2026-12-15 | 5 | `npm run lint` / `npm run typecheck` | Exit code 0 after adding the Categories UI and Server Actions |
| 2026-12-15 | 5 | `npm run build` | `next build` succeeded; `/categories` is a dynamic server-rendered route |
| 2026-12-15 | 5 | Live `agent-browser` (production build) | Created and listed categories from the UI; blank name showed "Name is required."; case-insensitive duplicate create and duplicate rename showed the backend 409 message and kept the form open with input preserved; edit saved and closed the inline form; delete cancel/confirm worked and removed the row; search narrowed results, showed an empty state, and cleared; pagination showed 10 per page ("Page 1 of 2"), Next/Previous worked, and search survived paging. Temporary test categories (13) were deleted afterwards; the list returned to the empty state. |
| 2026-12-15 | 6 | `.\mvnw.cmd test` | `BUILD SUCCESS`; 22 tests passed (5 auth, 7 category, 8 supplier, 1 environment probe, 1 context); supplier tests cover CRUD, case-insensitive duplicate create/update, optional-field normalization, validation, search pagination, 404, and 401 |
| 2026-12-15 | 6 | `npm run lint` / `npm run typecheck` | Exit code 0 after adding the Suppliers UI and Server Actions |
| 2026-12-15 | 6 | `npm run build` | `next build` succeeded; `/suppliers` is a dynamic server-rendered route |
| 2026-12-15 | 6 | Live `agent-browser` (production build) | Created suppliers with all contact fields; blank name showed "Name is required."; backend email validation returned "Email must be a valid email address" with input preserved; case-insensitive duplicate create and duplicate rename showed the backend 409 message and kept the form open; edit saved and closed the inline form; delete cancel/confirm removed the row; search, paging ("Showing 1–10 of 13", "Page 1 of 2"), no-match and out-of-range states worked; deleting a supplier referenced by a product showed the friendly 409 conflict and kept the row. Unauthenticated `/suppliers` returned 307 `/login`. Temporary test data was removed and the UI returned to the empty state. |
| 2026-12-16 | 9 | `.\mvnw.cmd test` | `BUILD SUCCESS`; 46 tests passed (5 auth, 7 category, 4 dashboard, 10 product, 8 supplier, 8 stock API, 3 stock concurrency, 1 context). `DashboardSummaryApiTest` covers the empty summary (zero counts, empty lists, 14-day zero trend ending today), a seeded aggregate summary (3 products, 3 categories including one without products, 1 supplier, 8 units on hand, stock value `62.00`, 2 low-stock, 1 out-of-stock, 5 movements, category stock `Beverages 5 units / 50.00` and `Snacks 3 units / 12.00`, low-stock ordering with category and price, recent movements newest-first with product/actor enrichment and previous/new quantities, and trend sums of 11 units in, 3 out, 2 absolute adjustment units), the recent-movements cap at 8 while the trend still counts all 10 movements, and 401 without a token. Flyway remained at `V2` with no new migration. |
| 2026-12-16 | 9 | `npm install recharts@3.11.3` | Added 35 packages, 0 vulnerabilities; Recharts 3.11.3 installed as listed in the proposal technology table |
| 2026-12-16 | 9 | `npm run lint` / `npm run typecheck` | Exit code 0 after adding dashboard API types, the `getDashboardSummary` server-only helper, KPI cards, Recharts chart wrapper, low-stock table, recent-movements card, and the new dashboard page |
| 2026-12-16 | 9 | `npm run build` | `next build` succeeded; `/dashboard` is a dynamic server-rendered route and the Recharts client chart module compiled |
| 2026-12-16 | 9 | Live `agent-browser` + `curl.exe` (production build) | Empty state: header "Inventory dashboard" with greeting, KPIs `0`, `0`, `0.00`, `0`, trend message "No movements in the last 14 days", category message "No category stock yet", "Nothing needs restocking" and "No stock movements yet". Seeded 3 categories (one empty), 1 supplier, 4 products and 10 movements: KPI cards showed 4 products (3 categories · 1 supplier), 9 units on hand, stock value 12.75, 4 low stock (Restock badge, 1 out of stock · 10 movements recorded); the 14-day trend chart rendered an SVG with legend "Stock in", "Stock out", "Adjustment (absolute)", daily ticks 03–16 Dec, and summary "Last 14 days: 40 units in, 18 units out, 13 units adjusted."; the category chart listed Beverages and Snacks (excluding the empty category) with "2 categories holding 9 units.". Low-stock table listed Biscuits 200 g (Out of stock), Chips 100 g (2 vs min 3), Water 1 L (3 vs min 4), Cola 500 ml (4 vs min 5) with Restock links `/stock?productId=20/19/18/17`; recent movements showed the newest 8 of 10 (`-2 6→4`, `-10 10→0`, `+10 0→10`, …) with signed changes and timestamps. "Review low-stock items" navigated to `/dashboard#low-stock-heading`; the first Restock link opened `/stock?productId=20` filtered to Biscuits' two movements. Unauthenticated `/dashboard` returned 307 to `/login`. Temporary data was deleted (all counts back to 0) and the dashboard returned to its empty state. |
| 2026-12-16 | 10 | `.\mvnw.cmd test` | `BUILD SUCCESS`; 57 tests passed (5 auth, 7 category, 4 dashboard, 10 product, 8 supplier, 8 stock API, 3 stock concurrency, 5 alert-rule unit tests, 5 notification API/monitor tests, 1 monitor concurrency test, 1 context). `AlertRuleTest` covers out-of-stock precedence over low stock (including minimum level 0), low stock below and exactly at the threshold, healthy stock matching no rule, and first-match ordering. `NotificationApiTest` covers 401 on all notification endpoints; monitor creation for out-of-stock and low-stock products with exact messages, quantities and thresholds while skipping healthy products; repeated runs creating no duplicates; newest-first ordering and pagination; unread/read filters; unread count; idempotent mark-as-read preserving `readAt`; mark-all-read; 404 for an unknown alert; and re-alerting only after a stock movement changes the product. `StockMonitorConcurrencyTest` runs 6 overlapping monitor passes over 3 low-stock products and asserts exactly one unread alert per product plus a stable single-run result. Flyway remained at `V2`; no new migration was needed. |
| 2026-12-16 | 10 | `npm run lint` / `npm run typecheck` | Exit code 0 after adding notification API types, server-only notification helpers, mark-as-read and mark-all-read Server Actions, the alert components, the notifications page, and the shell unread badge |
| 2026-12-16 | 10 | `npm run build` | `next build` succeeded; `/notifications` is a dynamic server-rendered route |
| 2026-12-16 | 10 | Live `agent-browser` + `curl.exe` (production build, scheduled monitor enabled) | Empty state: "0 unread", "No notifications yet", the All/Unread/Read filters each showed their empty message, `/notifications?page=2` showed "This page is empty" with "Go to page 1", and the navigation had no badge. Seeded 2 categories and 4 products (Biscuits 200 g 0 vs min 5, Chips 100 g 2 vs min 5, Water 1 L 3 vs min 4, Cola 500 ml 10 vs min 3). The scheduled monitor ran on its own on `scheduling-1` at 16:02:40 and logged "Stock monitor evaluated 3 low-stock products and created 3 notifications": Biscuits as "Out of stock" and Chips/Water as "Low stock", with the healthy Cola skipped. `/notifications` then showed "3 unread", "Mark all read (3)", newest-first rows Water/Chips/Biscuits with severity and Unread badges, timestamps "16 Dec 2026, 10:17 UTC", quantities "3 on hand vs minimum 4", "Showing 1–3 of 3", disabled Previous/Next, and the shell badge `3` (`aria-label="3 unread notifications"`). Marking Chips read updated the row to Read with "Read 16 Dec 2026, 10:18 UTC", removed its button, changed the header to "2 unread" and the shell badge to `2`, and persisted `READ` with `read_at` in PostgreSQL. The Unread filter showed 2 rows; the Read filter showed only Chips, and its "View stock history" link opened `/stock?productId=22` with the ledger filtered to Chips. "Mark all read (2)" made all 3 alerts Read, changed the header to "0 unread", removed the button and the shell badge, and the API returned `unread-count` 0. The next scheduled pass at 16:03:40 evaluated 3 low-stock products and created no new notifications while all 3 stayed Read. After `STOCK_OUT` 1 on Water 1 L (3 → 2, movement 30), the 16:04:40 pass created exactly 1 new notification ("Water 1 L is low on stock: 2 on hand, minimum 4.", UNREAD, quantity 2, threshold 4) while the 3 earlier alerts stayed Read; the page showed "1 unread" and 4 newest-first rows, and marking the new alert read returned the page to "0 unread" with all 4 Read and no shell badge. Unauthenticated `/notifications` returned 307 to `/login` and `/api/notifications/unread-count` returned 401. Temporary data was deleted (categories, suppliers, products, stock transactions, notifications all back to 0; Flyway still `V2`) and the page returned to "No notifications yet". |
| 2026-12-16 | 8 | `.\mvnw.cmd test` | `BUILD SUCCESS`; 42 tests passed (5 auth, 7 category, 10 product, 8 supplier, 8 stock API, 3 stock concurrency, 1 context). Stock API tests cover stock-in/out/adjustment ledger entries and previous/new quantities, rejection of zero or negative stock-in/out and zero adjustments, insufficient-stock rejection without side effects, overflow guards, request validation, malformed enum/parameter values, unknown product 404, newest-first pagination and product/type filters, and 401. The concurrency test runs real committed transactions: 8 parallel stock-ins lost no updates (final 8 with gapless ledger pairs), 14 parallel stock-outs against 10 units produced exactly 10 successes and 4 business rejections with zero oversell, and a rejected stock-out left no ledger row or quantity change. Flyway remains at `V2`; no new migration was needed. |
| 2026-12-16 | 8 | `npm run lint` / `npm run typecheck` | Exit code 0 after adding stock types, server-only stock API helpers, the `recordStockMovementAction` Server Action, the movement form, and the ledger page |
| 2026-12-16 | 8 | `npm run build` | `next build` succeeded; `/stock` is a dynamic server-rendered route and the Phase 8 dashboard edits compiled |
| 2026-12-16 | 8 | Live `agent-browser` + `curl.exe` (production build) | With no products, `/stock` showed "No stock movements yet" and a "Go to products" card. With two seeded products, client validation showed "Quantity must be greater than zero.", "Adjustment quantity must not be zero.", and "Quantity must be a whole number." while preserving product, type, quantity, and note; stock in of 10 showed "Stock in recorded: 10 units added to “Cola 500 ml”. Stock on hand is now 10.", reset the form, updated the option to "10 on hand", and wrote a ledger row (`+10`, `0→10`, trimmed note "Initial delivery", actor `admin`); stock out of 12 showed "Insufficient stock: only 10 units are available." with the row count unchanged; stock out of 4 produced `-4`, `10→6`; adjustment `-2` produced `-2`, `6→4` with a "Low stock" badge; adjustment `+6` produced `+6` for `4→10`. Seeded data gave 15 movements: page 1 showed "Showing 1–10 of 15", "Page 1 of 2", newest row `-1`, `3→2`, "Low stock", and page 2 showed 5 rows with "Previous". Product filter showed 12 Cola rows, 10 per page, and page 2 preserved `productId=15` ("Showing 11–12 of 12"); combined product+type filter returned the single Chips adjustment with selects preserved; out-of-range filtered page showed "Go to page 1" keeping `productId=16&type=ADJUSTMENT`; unknown product filter showed "No stock movements match the current filters" with "Clear filters". `/products` reflected Cola `2` with "Low stock" and Chips `17`. Dashboard showed "Phase 8 of 13", stock marked "Available", the stock milestone complete, and "Inventory dashboard analytics and charts" as Next. Unauthenticated `/stock` returned 307 `/login`. Temporary data was removed (stock transactions, products, categories, suppliers all back to 0) and `/stock` returned to the empty state. |
| 2026-12-16 | 11 | `.\mvnw.cmd test -Dtest=CsvWriterTest,ReportJobTest,ReportProcessorTest,ReportJobRecoveryTest,ReportApiTest` | `BUILD SUCCESS`; 23 targeted tests passed. `CsvWriterTest` covers RFC 4180 quoting/escaping, CRLF row endings, null/empty cells, and formula-trigger guarding for `=`, `+`, `-`, `@`, tab and carriage-return prefixes while leaving plain signed numbers untouched. `ReportJobTest` covers microsecond timestamp truncation. `ReportProcessorTest` covers async completion, failed generation with a truncated error message, duplicate dispatch, missing content, and queue rejection. `ReportJobRecoveryTest` re-queues `PENDING` jobs and fails interrupted `PROCESSING` jobs on startup. `ReportApiTest` covers 401 on every report endpoint, 202 job creation and validation 400, worker completion with `COMPLETED` status and row count, CSV headers/rows/quoting per report type, `text/csv;charset=UTF-8` with attachment filename and `no-store`/`nosniff`, 409 for pending/failed downloads, 404 for unknown jobs, newest-first history, and the bounded executor's thread naming. |
| 2026-12-16 | 11 | `.\mvnw.cmd test` | `BUILD SUCCESS`; 80 tests passed (5 auth, 7 category, 4 dashboard, 10 product, 8 supplier, 8 stock API, 3 stock concurrency, 5 alert-rule, 5 notification API/monitor, 1 monitor concurrency, 7 CSV writer, 3 report job, 6 report processor, 2 report recovery, 5 report API, 1 context). Flyway remained at `V2`; `report_jobs` already existed in `V1__init.sql`. |
| 2026-12-16 | 11 | `npm run lint` / `npm run typecheck` | Exit code 0 after adding report API types, server-only report helpers, the `requestReportAction` Server Action, the download proxy route, `ReportRequestForm`, `ReportAutoRefresh`, and the Reports page. |
| 2026-12-16 | 11 | `npm run build` | `next build` succeeded; `/reports` and `/reports/[id]/download` are dynamic server-rendered routes. |
| 2026-12-16 | 11 | Live `agent-browser` + `curl.exe` (production build) | Seeded 2 categories, 1 supplier, 5 products and 6 movements (including a `=SUM(A1:A2)` note and a quoted comma note). Empty `/reports` showed the request form and empty history. Requesting each report type from the form queued a job with a `202`-backed status message; the new job appeared as Generating and the history refreshed automatically to Completed without a manual reload. `GET /reports/{id}/download` through the Next.js proxy returned `200` with `Content-Type: text/csv;charset=UTF-8`, `Content-Disposition: attachment; filename="inventory-summary-..."`, `Cache-Control: no-store`, `X-Content-Type-Options: nosniff`, and the correct header row plus 5 summary rows for `inventory-summary` (quoted `"Juice, ""Fresh"" 1 L"` preserved), 6 movement rows for `stock-movements` (`=SUM(A1:A2)` guarded with a leading apostrophe, `"Opening ""count"", day 1"` escaped, actor `admin`), and 3 low-stock rows for `low-stock`. Radio selection survived the Server Action reset after fixing a form-reset bug. Pagination with 14 jobs showed 10 newest on page 1 and 4 older jobs on page 2 with "Showing 11–14 of 14"; `?page=9` showed the empty state and "Go to page 2". Unknown/invalid/pending/failed downloads redirected to `/reports?error=not-found|not-ready`; queued downloads also returned `307` to `?error=not-ready`, and a direct proxy error-body cancellation bug was fixed so redirects no longer hang. Unauthenticated `/reports` and `/reports/1/download` returned `307` to `/login`; an invalid session on the proxy cleared the cookie and redirected to `/login`. Direct backend checks returned `401` without a token, `400` problem+json for an invalid or missing report type, `404` for unknown job/download, and `409` problem+json for pending/failed downloads. Verified the bounded executor settings in `.env.example` (`APP_REPORT_WORKERS=2`, `APP_REPORT_QUEUE_CAPACITY=25`). Temporary data was deleted (categories, suppliers, products, movements, notifications, report jobs all back to 0; Flyway still `V2`) and `/reports` returned to the empty state. |
| 2026-12-16 | 7 | `.\mvnw.cmd test` | `BUILD SUCCESS`; 31 tests passed (5 auth, 7 category, 10 product, 8 supplier, 1 context). Product tests cover CRUD, category/supplier relations, case-insensitive duplicate SKU create/update, protected version updates under stale-version 409, validation (blank, length, numeric bounds, required version), missing relations 404, search/filter/pagination, referenced-delete 409, unknown 404, and 401. Flyway `V2__products_sku_lower_unique.sql` applied. Fixed the unfiltered list query so PostgreSQL never receives an untyped null string parameter, and made the supplier email-length assertion deterministic. |
| 2026-12-16 | 7 | `npm run lint` / `npm run typecheck` | Exit code 0 after adding the Products UI, Server Actions, native Select primitive, and currency formatting |
| 2026-12-16 | 7 | `npm run build` | `next build` succeeded; `/products` is a dynamic server-rendered route and `/dashboard` Phase 7 edits compiled |
| 2026-12-16 | 7 | Live `agent-browser` + `curl.exe` (production build) | With no categories, `/products` showed "No products yet" and a "Go to categories" card. With categories/suppliers, validation errors appeared inline, preserved typed values and select choices; creating two products worked and reset the form ("Product … was created."); duplicate SKU on create ("zz-bev-001" vs "ZZ-BEV-001") and on edit showed the backend 409 message with input kept; inline edit saved name, supplier, price, minimum stock, and description, closed the row, and refreshed the table; a stale edit after an API bump showed "This product was modified by another request. Refresh and try again."; delete cancel kept the row, delete confirm removed it, and deleting a product with a stock transaction showed "This product has stock movement history and cannot be deleted." Search by name and lowercase SKU, combined category+supplier filters (6 rows), "Showing 11–12 of 12" page 2 with the category filter and select value preserved, out-of-range page guidance with "Go to page 2", and Clear filters resetting the form all worked. Unauthenticated `/products` returned 307 `/login`. Dashboard showed "Phase 7 of 13", products marked Available, and stock as the next milestone. Temporary data was removed (products, categories, suppliers, stock transactions all back to 0) and `/products` returned to the empty state. |

| 2026-12-16 | 12 | `.\mvnw.cmd test -Dtest=ApiExceptionHandlerTest,SecurityHardeningTest,ReportProcessorTest` + full `.\mvnw.cmd test` | `BUILD SUCCESS`; full suite 92 tests, 0 failures. New `SecurityHardeningTest` (5 tests) covers missing tokens on every protected GET/POST, public health only with `status` and no component details, `/actuator/info` 401 and unexposed actuator endpoints 404, expired/wrong-issuer/wrong-secret/tampered/malformed JWT rejection, no CORS headers, and `problem+json` for 404/405/415 framework errors. `ApiExceptionHandlerTest` grew to 5 tests (report queue full 429, not ready 409, unknown resource 404, method not allowed 405 with `Allow`, unsupported media type 415). `ReportProcessorTest` (6 tests) asserts failed jobs store the generic message instead of raw exception text. `ReportExecutorConfigTest` (2 tests) verifies non-positive worker/queue settings are rejected and the pool has fixed size, bounded queue, and abort policy. |
| 2026-12-16 | 12 | `npm test -- --ci` (Jest via `next/jest`, jsdom) | 6 suites, 47 tests passed. `format.test.ts` (UTC timestamp, 2-decimal price, placeholders), `api.test.ts` (auth header, no-store, JSON body, 204, problem+json mapping, malformed/plain errors, network wrapper), `proxy.test.ts` (protected prefixes redirect without cookie, pass with cookie, `/login` not redirected, lookalikes unaffected, matcher families), `report-download-route.test.ts` (malformed ids, no token, CSV headers, fallback content type, 404/409/500/403 mapping without body leakage, 401 session clear, network failure, empty 200), `report-actions.test.ts` (validation, success revalidation, 429 pass-through, 400 mapping, 401 redirect, unavailable/unknown errors), `report-request-form.test.tsx` (radio selection survives Server Action reset, error display keeps selection, pending button disabled). |
| 2026-12-16 | 12 | `npm run lint` / `npm run typecheck` / `npm run build` | Exit code 0 for all three; 6 test suites, 47 tests; production build compiled with `/reports` and `/reports/[id]/download` dynamic routes. |
| 2026-12-16 | 12 | Live HTTP hardening checks (restarted backend and frontend) | `GET /actuator/health` returned `{"groups":["liveness","readiness"],"status":"UP"}` with no components or paths; `GET /actuator/info` returned `401` unauthenticated and `{}` with a valid JWT; authenticated unknown path returned `404 application/problem+json`; `DELETE /api/auth/login` returned `405 application/problem+json` with `Allow: POST`; `GET /api/reports` with a token returned `200`; `GET /login` headers included `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Permissions-Policy`, and no `X-Powered-By`. |
| 2026-12-16 | 12 | `.github/workflows/ci.yml` parsed with `js-yaml` | Valid YAML; jobs `backend` (PostgreSQL 18 service mapped `5433:5432`, DB `imd_test`, Temurin JDK 25, Maven wrapper tests, Surefire artifact on failure) and `frontend` (Node 24, npm cache, `npm ci`, lint, typecheck, `npm test -- --ci`, production build). Security and performance findings recorded in `docs/SECURITY_AND_PERFORMANCE_REVIEW.md`. |
| 2026-12-16 | 13 | OpenAPI/Postman validation script (`js-yaml`, Node 24) | OpenAPI 3.0.3 parsed: 19 paths, 30 operations (28 controller-matched API operations plus public `/actuator/health` and authenticated `/actuator/info`), 40 `$ref`s resolved, every operation has tags, summary, and responses. Postman v2.1 parsed: 9 folders, 53 requests, 53 test scripts compile, 16 template variables resolved, and every raw body is valid JSON after variable substitution. |
| 2026-12-16 | 13 | Live capture (`agent-browser`, production build, demo data) | Seeded 3 categories, 2 suppliers, 6 products, 15 stock movements (backdated across 10 days), 4 low-stock/out-of-stock notifications raised by the scheduled monitor (3 unread, 1 read), and 3 completed report jobs (inventory summary, stock movements, low stock). Captured `docs/screenshots/01-login.png`, `02-dashboard.png` (both Recharts charts rendered), `03-products.png`, `04-stock.png`, `05-notifications.png`, and `06-reports.png`. Temporary data was removed afterwards: users=1 (admin), all other tables 0, Flyway `V2`. |
| 2026-12-16 | 13 | `.\mvnw.cmd --batch-mode --no-transfer-progress test` | `BUILD SUCCESS` — 92 tests, 0 failures, 0 errors, 0 skipped. |
| 2026-12-16 | 13 | `npm run lint` / `npm run typecheck` / `npm test -- --ci` / `npm run build` | Exit codes 0, 0, 0, 0; Jest 6 suites / 47 tests passed; production build succeeded with dynamic routes compiled. |
| 2026-12-17 | 16 | `.\mvnw.cmd --batch-mode --no-transfer-progress test` | `BUILD SUCCESS` — 164 tests, 0 failures, 0 errors, 0 skipped. Flyway validated 4 migrations (schema version 4). New/updated tests cover `V4` alert lifecycle (automatic resolution, resolved filter, re-alerting only after a stock change, transactional reconciliation and concurrency), dashboard `days` validation and `trendDays`, inventory analytics calculator/API (ABC rules, zero-value fallback, concentration, dormant stock, rankings, days of cover, invalid windows), `MonitorRunTracker`, `MonitorStatusApiTest` (ADMIN-only `200`, staff `403`, anonymous `401`), and security hardening for the new endpoints. |
| 2026-12-17 | 16 | `npm run lint` / `npm run typecheck` / `npm test -- --ci` / `npm run verify:docs` | Lint exit 0 with no warnings; typecheck exit 0; Jest 30 suites / 200 tests passed; docs validation passed (OpenAPI 24 paths / 35 operations / 33 controller-matched API ops / 62 refs; Postman 12 folders / 66 requests / 66 scripts / 16 template variables). |
| 2026-12-17 | 16 | `npm run build` | Exit code 0; `/analytics` compiled as a dynamic route alongside the existing workspace routes (15 app routes). |
| 2026-12-17 | 16 | `.\run.ps1 test` (root convenience script) | Started PostgreSQL (`imd-postgres` healthy), ran backend tests (`BUILD SUCCESS`, 164 tests), frontend lint (exit 0, no warnings), typecheck (exit 0), Jest (30 suites / 200 tests passed), and docs validation (24 paths / 35 operations / 33 API ops / 62 refs; Postman 12 folders / 66 requests / 66 scripts / 16 vars). |
| 2026-12-17 | 16 | `.\run.ps1 build` (root convenience script) | Backend `clean package -DskipTests` produced `inventory-dashboard-api-0.0.1-SNAPSHOT.jar` (`BUILD SUCCESS`, 131 main and 29 test sources compiled); frontend production build succeeded with 15 app routes including the dynamic `/analytics` route. |
| 2026-12-17 | 16 (extension) | `.\mvnw.cmd --batch-mode --no-transfer-progress test` | `BUILD SUCCESS` — 170 tests across 29 suites, 0 failures, 0 errors, 0 skipped. `DemandCsvParserTest` grew to 17 tests covering optional stock seed columns, daily-row summation, zero/blank omission, invalid values, and running stock-out balance rejection; `ForecastApiTest` grew to 13 tests covering stock ledger seeding, analytics population, alert sync, timestamped day-1/day-15 movements, and no-duplicate/existing-stock preservation on re-import. |
| 2026-12-17 | 16 (extension) | `npm run lint` / `npm run typecheck` / `npm test -- --ci` / `npm run verify:docs` | Lint exit 0; typecheck exit 0; Jest 33 suites / 215 tests passed; docs validation passed (OpenAPI 24 paths / 35 operations / 33 controller-matched API ops / 62 refs; Postman 12 folders / 66 requests / 66 scripts / 16 template variables). |
| 2026-12-17 | 16 (extension) | `npm run build` | Exit code 0; Next.js 16.5.1 with Cache Components and Partial Prefetching compiled 15 app routes. Workspace routes including `/analytics` and `/forecast` report partial prerender (◐), `/` is static, `/login` is dynamic, and `/reports/[id]/download` is a dynamic route handler. |
| 2026-12-17 | 16 (extension) | Live `agent-browser` + HTTP checks (production build) | Generated and imported the default 60-month CSV from `/forecast/generate`: `540` monthly observations for `9` SKUs, `209` seeded stock movements, `3` low stock, `1` out of stock. `/analytics` showed stock value `9,691.00`, `2,435` units on hand, `3` low stock, `1` out of stock, ABC/concentration/rankings/dormant sections, `6,260` units out for 90 days and `35.01` days of cover; `?window=30` showed `2,201` units out and `?window=365` showed `23,888` units out with `37.21` days of cover. `/forecast` showed `9 SKUs · 12-month horizon` with forecast summary, methodology, quick insights, and `0.47%` average holdout MAPE. On both routes the sidebar active item was **Insights**, the expected Insights tab had `aria-current="page"`, there was no Instant Insight or Blocking Route overlay, and the shared Import CSV / Generate demo data actions reached `/forecast/import` and `/forecast/generate`. Unauthenticated `/forecast`, `/analytics`, `/forecast/import`, and `/forecast/generate` returned `307` to `/login`; authenticated `/forecast` HTML included `sidebar-nav-skeleton`, `header-user-skeleton`, and `forecast-skeleton` markers with the streamed shell. The demo workspace remains populated with the generated sample. |
| 2026-12-24 | 17 | `docker compose up -d --wait` then `.\mvnw.cmd --batch-mode --no-transfer-progress test` (backend) | `imd-postgres` started and reported `Healthy`. `BUILD SUCCESS` — 170 tests, 0 failures, 0 errors, 0 skipped; Flyway validated 4 migrations, schema version 4. |
| 2026-12-24 | 17 | `npm run lint` / `npm run typecheck` / `npm test -- --ci` / `npm run verify:docs` | Lint exit 0; typecheck exit 0; Jest 33 suites / 218 tests passed; docs validation passed (OpenAPI 24 paths / 35 operations / 33 controller-matched API ops / 62 refs; Postman 12 folders / 66 requests / 66 scripts / 16 template variables). |
| 2026-12-24 | 17 | `npm run build` | Exit code 0; Next.js 16.5.1 with Cache Components and Partial Prefetching compiled 15 app routes (16 static pages including `/_not-found`). Workspace routes including `/analytics` and `/forecast` report partial prerender (◐), `/` and `/_not-found` are static, `/login` is dynamic, and `/reports/[id]/download` is a dynamic route handler. |

## Update log

- 2026-12-24 — Phase 17 completed. Upgraded only the frontend demo CSV
  generator (`frontend/src/lib/demand-csv-generator.ts`) to 14 SKUs across
  5 categories and 10 suppliers with fixed prices from $0.95 to $18.50, varied
  minimums, and lifecycle shapes (launch ramp, mature flatliner, declining,
  slow mover, strong grower, overstocked). Demand now uses seeded per-month
  noise keyed on seed, SKU, and absolute calendar month, per-SKU promo months,
  a November/December holiday lift, and occasional unplanned spikes; every row
  carries `stock_in_qty`/`stock_out_qty` from a full-history periodic-review
  `(s, S)` policy with case-pack rounding and lost-sales stockouts, producing
  sawtooth replenishment, occasional below-minimum months, one runout SKU
  closing at 0, one dormant SKU with no outbound in the last four months
  (dormant at 30/90 days, not 365), and one high days-of-cover SKU. Regenerated
  `docs/sample-demand-history.csv` and
  `frontend/public/sample-demand-history.csv` byte-for-byte from the generator
  (default 60 months / end `2026-12` / seed `313`: 840 rows, 68,781 bytes,
  1,362 stock movements, 4,702 closing units worth 18,014.05, 2 low-stock,
  1 out-of-stock, 1 dormant; 12-month window: 168 rows, 261 movements, 5,161
  closing units). Updated generator tests (parser invariants, determinism
  across 12/24/36/60-month windows and multiple seeds, holiday lift, per-SKU
  closing balances, lifecycle behavior, sample byte equality),
  demo-data/reset/panel/lib/action test fixtures, UI copy on `/forecast/generate`,
  `/forecast/import`, `/forecast`, and the reset panel, README, PHASES, and the
  Postman description. No backend, API, Flyway migration, CSV schema, or local
  database changes. Verification on 2026-12-24: backend `mvnw test` passed
  (170 tests, 0 failures/errors/skips, after starting `imd-postgres` with
  `docker compose up -d --wait`), lint and typecheck exit 0, 33 Jest suites /
  218 tests passed, production build succeeded (15 app routes), and docs
  validation passed. The local demo database remains unchanged; run a manual
  **Reset data → Load sample** to see the new 14-SKU seed.
- 2026-12-17 — Phase 17 planned (status `Pending`, no code or data changes).
  Upcoming generator-only realism upgrade: 14 SKUs across 5 categories and 10
  suppliers, stochastic seeded monthly demand with promos and holiday lifts,
  full-history `(s, S)` stock ledger columns, regenerated sample CSVs, updated
  preview copy/tests/docs. Backend contract, Flyway migrations, and the local
  demo database are unchanged until the phase is implemented and the workspace
  is manually reset.
- 2026-12-17 — Phase 16 extension completed. Unified `/analytics` and
  `/forecast` under one **Insights** sidebar entry with an `Inventory health` /
  `Demand forecast` tab switch and shared Import CSV / Generate demo data header
  actions. Replaced request-scoped `cache()` auth with `'use cache: private'`
  (`cacheLife({ stale: 300 })`), made `(app)/layout.tsx` and the two Insights
  pages static shells with Suspense fallbacks for session chrome
  (`HeaderUser`, sidebar/mobile nav, unread badge) and URL-dependent content
  (`ForecastContent`, `AnalyticsContent`), eliminating Instant Insight
  validation overlays. Extended the demo CSV to 10 columns with optional
  `stock_in_qty`/`stock_out_qty` in the most recent 13 months: `DemandCsvParser`
  validates and aggregates monthly stock seeds, `ForecastService` seeds
  backdated day-1 08:00 UTC stock-in and day-15 09:00 UTC stock-out ledger rows
  (note `Seeded from demo demand CSV`) only for new products or zero-stock
  products without ledger rows, updates closing stock and alerts, and returns
  the four additive `ImportSummaryResponse` stock fields. Default generated
  sample is 540 rows / 41,382 bytes with 209 stock movements closing at 2,435
  units / 9,691.00 (3 low stock, 1 out of stock, 1 dormant); 12-month output has
  193 movements. Updated generator preview/summaries, import/reset panels,
  demo-data Server Actions, API types, OpenAPI, Postman, sample CSVs, tests, and
  docs. Verification: 170 backend tests, lint/typecheck clean, 33 Jest suites /
  215 tests, docs validation, production build, and live browser/HTTP checks
  across both Insights tabs and all three analytics windows pass.
- 2026-12-17 — Phase 16 completed. Added the alert lifecycle migration
  `V4__notification_lifecycle.sql` (`RESOLVED` status, nullable `resolved_at`,
  `(product_id, status)` index, partial unique index kept on `UNREAD`),
  `AlertNotificationWriter` plain-`@Transactional` reconciliation with a
  product row lock invoked inside `StockMovementService.record` and by the
  monitor, `MonitorRunTracker`/`MonitorStatusService` with
  `GET /api/admin/monitor/status` (`ADMIN` only), inventory analytics
  (`GET /api/analytics/inventory?window=30|90|365`,
  `InventoryAnalyticsCalculator`, `AnalyticsService`, `AnalyticsController`)
  and the `/analytics` page, dashboard `GET /api/dashboard/summary?days=7|14|30|90`
  with `trendDays`, and frontend updates (`/analytics` nav/proxy/revalidation,
  dashboard trend selector, Notifications Resolved filter/badge/timestamp and
  ADMIN-only monitor status card). Added Jest coverage for analytics lib/format/
  page/window selector, dashboard lib/page/selector, notifications lifecycle
  and admin card, side-nav analytics, proxy and demo-reset revalidation; added
  backend tests for lifecycle, monitor status, analytics, and dashboard windows.
  Updated OpenAPI (24 paths / 35 operations / 62 refs), Postman collection
  (12 folders / 66 requests), `scripts/verify-docs.mjs`, README, and this
  tracker. Verification: 164 backend tests, lint/typecheck clean, 30 Jest
  suites / 200 tests, production build, and documentation checks pass.
- 2026-12-16 — Phase 13 completed. Finalized `README.md` (status, features,
  architecture, environment variables, API overview, testing results, and
  documentation links), added `docs/openapi.yaml` (OpenAPI 3.0.3 covering all
  28 controller-matched API operations plus public `/actuator/health` and
  authenticated `/actuator/info`), `docs/MCS313.postman_collection.json`
  (9 folders, 53 requests with login token capture and assertions), and
  `docs/DIAGRAMS.md` (Mermaid ER diagram for the 7 tables with index notes,
  administrator/scheduler use-case diagram, and asynchronous CSV report
  sequence). Added `docs/DEPLOYMENT.md` (environment variables, database
  provisioning, production build, TLS reverse proxy example, operating
  checklist, and troubleshooting) and captured 6 production-build screenshots
  in `docs/screenshots/`. Removed `show-details: always` from the `dev` profile
  so health details stay hidden in every profile. Captured screenshots with
  seeded demo data, then removed all temporary records (database back to the
  seeded administrator only; Flyway still `V2`). Verified documentation
  parsing, 92 backend tests, frontend lint/typecheck, 47 Jest tests, and the
  production build. All phases complete.
- 2026-12-16 — Phase 12 completed. Hardened both tiers: failed report jobs now
  store only a generic client message while the exception is logged server-side;
  `ApiExceptionHandler` maps framework 404/405/415 failures to `problem+json`
  (the `spring.mvc.problemdetails` flag was rejected after it broke the
  validation `errors` contract); `/actuator/info` is no longer public and
  `/actuator/health` hides components/paths (`show-components: never`); Next.js
  now drops `X-Powered-By` and sends `X-Content-Type-Options`, `X-Frame-Options`,
  `Referrer-Policy`, and `Permissions-Policy`. Added backend tests
  (`SecurityHardeningTest`, expanded `ApiExceptionHandlerTest`,
  `ReportExecutorConfigTest`, updated `ReportProcessorTest`) for 92 backend tests
  total, and Jest + Testing Library tests for the frontend (6 suites, 47 tests)
  covering formatting, API error mapping, the proxy gate, the CSV download
  proxy, the report Server Action, and the report request form. Added
  `.github/workflows/ci.yml` with backend (PostgreSQL 18, Java 25) and frontend
  (Node 24) quality-gate jobs, and documented the review in
  `docs/SECURITY_AND_PERFORMANCE_REVIEW.md`. All backend tests, frontend lint,
  typecheck, tests, and production build pass; live HTTP checks confirm the
  hardened behavior. Next: Phase 13 (documentation and demo).
- 2026-12-16 — Phase 11 completed. Added asynchronous CSV reports: a bounded
  `ThreadPoolExecutor` (`app.reports.workers`, `app.reports.queue-capacity`,
  `APP_REPORT_WORKERS`/`APP_REPORT_QUEUE_CAPACITY`) dispatching `CompletableFuture`
  work, a Strategy-per-`ReportType` CSV generator family (inventory summary,
  stock movements, low stock) with an RFC 4180 `CsvWriter` that quotes fields,
  emits CRLF, and guards spreadsheet formula prefixes while preserving plain
  signed numbers, microsecond-truncated job timestamps, per-step transactional
  job processing with startup recovery for interrupted jobs, and a `429`
  problem+json response when the queue is full. Added `POST /api/reports`,
  `GET /api/reports`, `GET /api/reports/{id}`, and
  `GET /api/reports/{id}/download` (attachment CSV with `no-store` and
  `nosniff`, `409` until completed). Added the Reports UI: report-type request
  form, server-rendered history with status badges, auto-refresh while jobs are
  active, authenticated same-origin CSV download proxy route, pagination and
  empty/error states. Verified 82 backend tests, lint, typecheck, production
  build, live browser and HTTP flows for all three report types plus error and
  auth redirects; temporary data was removed.
- 2026-12-16 — Phase 10 completed. Added Strategy-based alert rules (`AlertRule`
  with an ordered `AlertEvaluator`, `OutOfStockRule` taking precedence, and
  `LowStockRule`), a per-product `REQUIRES_NEW` `AlertNotificationWriter` that
  re-checks fresh stock, skips existing unread alerts, and re-alerts only after
  a stock change, and `StockMonitorService` driven by `ScheduledStockMonitor`
  (`app.monitor.*`, disabled in the test profile) with the partial unique index
  as the final duplicate guard. Added `GET /api/notifications`,
  `GET /api/notifications/unread-count`, `POST /api/notifications/{id}/read`,
  and `POST /api/notifications/read-all` backed by `NotificationService` and
  DTO mapping, truncating notification timestamps to the microsecond precision
  PostgreSQL stores. Added the Notifications UI with severity and read badges,
  All/Unread/Read filters, pagination, mark-as-read and mark-all-read Server
  Actions, stock-history deep links, and an unread count badge in the
  navigation shell. Verified 57 backend tests, lint, typecheck, production
  build, live scheduled runs (creation, dedupe, re-alert after a stock change),
  browser flows, and access redirects; temporary data was removed.
- 2026-12-16 — Phase 9 completed. Added `GET /api/dashboard/summary` backed by
  a single read model and read-only service: inventory counts, units on hand,
  stock valuation, low-stock/out-of-stock counts, per-category stock totals
  (aggregate JPQL grouped by category), a 14-day UTC movement trend of units in,
  units out, and absolute adjusted units, low-stock products ordered lowest
  first, and the newest eight enriched movements. Added the dashboard UI with
  four KPI cards, Recharts bar charts for movement trend and category stock
  (Recharts 3.11.3), low-stock table with Restock deep links, recent movements
  table, and empty states. Verified 46 backend tests, lint, typecheck,
  production build, live browser flows, and access redirect; temporary data was
  removed.
- 2026-12-16 — Phase 8 completed. Added the stock movement API
  (`GET/POST /api/stock-movements`) with DTO validation, type-specific quantity
  rules (positive stock in/out, signed non-zero adjustments, overflow guards,
  insufficient-stock rejection), pessimistic `SELECT ... FOR UPDATE` locking on
  the product row inside `@Transactional`, immutable ledger entries recording
  previous/new quantities, product and type filters, and newest-first
  pagination. Added `BusinessValidationException` and query-parameter type
  mismatch handling to the RFC 9457 error contract. Added the Stock UI with a
  ledger table, product/type filters preserved across paging, low-stock badges,
  the movement form with validation and Server Action error mapping, and empty
  states. Verified 42 backend tests including real multi-threaded concurrency
  tests, lint, typecheck, production build, browser flows, and access redirect;
  temporary test data was removed.
- 2026-12-16 — Phase 7 completed. Added the Product CRUD API
  (`/api/products`, filters `search`, `categoryId`, `supplierId`, pagination) with
  DTO validation, category/supplier relation checks, case-insensitive SKU
  uniqueness enforced in the service and by migration
  `V2__products_sku_lower_unique.sql`, optimistic version checks returning 409,
  and a fetch-joined search query. Added the Products UI with an inline create
  card, inline edit rows carrying the hidden version, two-step delete
  confirmation, search plus category/supplier filters preserved across paging,
  low-stock display, and empty states. Verified backend tests, lint, typecheck,
  production build, browser flows, and access redirect; temporary test data was
  removed.
- 2026-12-15 — Phase 0 started. Added root `.gitignore`, `.gitattributes`,
  `.editorconfig`, `.env.example`, PostgreSQL 18 `docker-compose.yml`, README
  quick-start instructions, and this tracker.
- 2026-12-15 — Phase 0 completed. PostgreSQL 18.7 is running and healthy; local
  `.env` is ignored by Git.
- 2026-12-15 — Phase 1 completed. Generated Spring Boot 4.2.0 backend with Java 25
  target. Replaced properties with environment-driven YAML profiles, removed
  template metadata, and verified tests plus `/actuator/health` with PostgreSQL.
- 2026-12-15 — Local container port changed to `5433` because a host PostgreSQL
  instance already listens on `5432`; `.env.example`, `.env`, compose, and README
  updated to match.
- 2026-12-15 — Phase 2 completed. Added `V1__init.sql` (users, categories,
  suppliers, products, stock transactions, notifications, report jobs) and the
  matching JPA entities, enums, and repositories. Flyway and Hibernate schema
  validation succeeded.
- 2026-12-15 — Phase 3 completed. Added Spring Security 7 with stateless JWT
  (Nimbus HS256), BCrypt, `/api/auth/login` and `/api/auth/me`, role claims,
  method security, RFC 9457 error handling, and an administrator seeder driven
  by `APP_ADMIN_*`. Integration tests run against a separate `imd_test` database.
- 2026-12-15 — Phase 6 completed. Added the Supplier CRUD API
  (`GET/POST /api/suppliers`, `GET/PUT/DELETE /api/suppliers/{id}`) with DTO
  validation, optional-field normalization, search, pagination, and
  case-insensitive duplicate checks, plus the Suppliers UI with an inline create
  card, inline edit rows, two-step delete confirmation, validation and 409/404
  handling, and session checks. Verified backend tests, lint, typecheck,
  production build, and the full browser flow including the referenced-supplier
  conflict, then removed temporary test data.
- 2026-12-15 — Phase 5 completed. Built the Categories UI on the existing Category
  CRUD API: a server-rendered list with search and pagination, an inline create
  card, inline edit rows, and two-step delete confirmation backed by Server
  Actions with server-side validation, 409/404 handling, session checks, and
  `revalidatePath("/categories")`. Fixed `apiRequest` to parse RFC 9457
  `application/problem+json` error bodies so backend validation and conflict
  messages reach the UI. Verified lint, typecheck, production build, and the full
  browser flow, then removed temporary test data.
- 2026-12-15 — Phase 4 completed. Verified the production build end-to-end in a
  real browser: unauthenticated redirect, form login with the httpOnly session
  cookie, dashboard rendering, streamed server-side redirect fallbacks without a
  cookie loop, invalid-credential error, and sign-out cookie removal.
- 2026-12-15 — Phase 4 in progress. Scaffolded the Next.js 16.5 App Router app
  with React 19.3, Tailwind 4.3, shadcn/ui (Base UI), server-only API/session
  libraries, a `src/proxy.ts` optimistic gate, login/logout Server Actions with
  an httpOnly cookie, and the authenticated dashboard shell with placeholder
  routes. Login verifies existing cookies server-side to avoid redirect loops.
  TypeScript 7 remains the compiler for `npm run typecheck`; tooling uses the
  official TypeScript 6 API compatibility alias.
- 2026-12-16 — Phase 14 completed. Added Flyway `V3__demand_forecast.sql`
  (`demand_history` with per-product monthly rows, non-negative quantity check,
  unique `(product_id, period_start)`, cascade on product deletion) and the
  `forecast` package: `DemandCsvParser` validates the whole UTF-8 CSV before any
  writes (required `sku`/`date`/`demand_qty`, optional metadata columns, strict
  header, daily-to-monthly aggregation, per-SKU metadata consistency, at least
  12 consecutive months per SKU, 10,000-row cap, location-keyed errors),
  `ForecastService` imports atomically (auto-creating/linking categories,
  suppliers, and products case-insensitively, replacing affected SKUs' prior
  history) and computes forecasts on request, and `DemandForecaster` applies
  12-month seasonal indices plus linear trend regression for 24+ month series or
  a recent 6-month moving average for 12–23 month series. Added `POST
  /api/forecast/import` (multipart, 2 MB limit, 400/401/413 problem responses)
  and `GET /api/forecast?months=12` (1–24). Added the `/forecast` page with CSV
  upload/validation feedback, sample CSV download (`9 SKUs`, 3 categories, 60
  months, 540 rows), per-SKU summary table, and Recharts history + forecast
  chart, plus proxy/auth gating and nav entry. Backend: 24 test classes /
  128 tests passing (including `CsvReaderTest`, `DemandCsvParserTest`,
  `DemandForecasterTest`, `ForecastApiTest`). Frontend: lint, typecheck,
  `11 suites / 73 tests`, and production build passing. Updated OpenAPI
  (21 paths / 32 operations), Postman collection (10 folders / 56 requests),
  and README. Live smoke test against the running backend (Flyway V3 applied to
  `imd`) and Next.js dev server passed 24/24 checks (auth, rejected CSV atomicity
  with row-level errors, 9-SKU/540-row sample import, `SEASONAL_TREND` 12/24-month
  forecasts, re-import replacement without duplicates, 401/400/415 responses,
  authenticated `/forecast` server render, unauthenticated redirects, sample CSV
  download); smoke-test products, suppliers, categories, and demand history were
  removed afterwards.
- 2026-12-16 — Phase 14 extension completed. Added the `/forecast` **Demo data
  and reset** card with a shared pure-TypeScript deterministic generator
  (`src/lib/demand-csv-generator.ts`; 12/24/36/60 months, `YYYY-MM` end month and
  seed; defaults reproduce the bundled 9-SKU/540-row sample byte-for-byte),
  browser-only **Download CSV**, one-click **Generate & import** via Server
  Action + existing import endpoint, and an administrator-only **Reset data**
  Server Action with a required confirmation checkbox and optional sample reload.
  Backend adds `POST /api/admin/reset` (`DemoResetController`,
  `DemoResetService`, `ResetSummaryResponse`): one transaction truncates
  `demand_history`, `notifications`, `report_jobs`, `stock_transactions`,
  `products`, `suppliers`, and `categories` with `RESTART IDENTITY CASCADE`,
  preserves users and Flyway history, returns `409 Reset unavailable` while a
  report job is `PENDING`/`PROCESSING`, and returns `403` for non-admins.
  Backend: 131 tests passing (including `AdminResetApiTest`). Frontend: lint,
  typecheck, production build, and `15 suites / 113 tests` passing. Updated
  OpenAPI (22 paths / 33 operations / 48 refs) and Postman collection (11
  folders / 57 requests / 57 scripts / 16 template vars), plus README and phase
  notes. Live verification with `agent-browser` against the production frontend
  covered deterministic preview, 60-month generate & import (540 rows, 9 SKUs),
  12-month generate & import (108 rows, Jan–Dec 2026), reset confirmation gating,
  and admin reset (deleted 9 products, 3 categories, 7 suppliers, 108 demand rows;
  preserved the admin user) leaving the workspace empty for demos.
- 2026-12-16 — Phase 15 completed. Split the forecast UI into `/forecast`
  (forecast-only explorer with URL-preserved granularity links, history-window
  display filter, quick insights, methodology/limitations card, backtest columns,
  and client-side forecast CSV export), `/forecast/import` (CSV upload with the
  sample download), and `/forecast/generate` (deterministic CSV generator and
  admin reset). Added a compact dashboard `ForecastOverviewCard` showing SKU
  count, total forecast demand, and the top three SKUs with empty and
  unavailable fallbacks. Backend adds additive `granularity`
  (`WEEKLY|MONTHLY|QUARTERLY|YEARLY`, default `MONTHLY`) and per-SKU holdout
  backtest fields (`backtestMae`, nullable `backtestMape`, `backtestHoldoutMonths`)
  to `GET /api/forecast` via `ForecastGranularity` and `ForecastAggregator`
  (weekly is a derived day-weighted allocation into Monday-start ISO weeks;
  quarterly/yearly sum calendar months; totals preserved; no migration).
  Frontend hardening adds runtime guards for untrusted API payloads and problem
  responses, shared `apiStream` for report downloads, lazily validated `API_URL`
  (`lib/env.ts`, resolved per server request so production builds need no
  runtime environment), and CSS-variable chart colors in light/dark themes.
  Updated OpenAPI (22 paths / 33 operations / 49 refs), Postman collection (11
  folders / 59 requests), README, and this phase tracker. Added
  `scripts/verify-docs.mjs` (`npm run verify:docs`) to catch OpenAPI/controller
  and Postman drift; CI and `run.ps1 test` run it automatically. Verification:
  146 backend tests, 23 frontend suites / 151 tests, production build (including
  without `.env.local` or `API_URL`), and documentation checks pass.
