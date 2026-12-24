# Inventory Monitoring Dashboard

A full-stack inventory management and monitoring application built for
**MCS313 Advanced Java** at Texas College of Management and IT.

The backend is a stateless Spring Boot REST API backed by PostgreSQL 18. The
frontend is a server-first Next.js App Router application that acts as a
server-side BFF: Server Components read data, Server Actions write it, and a
JWT stored in an `httpOnly` cookie is forwarded to Spring Boot server-to-server
so browser JavaScript never sees the token.

## Current status

**Phases 0–17 complete.**

- **Foundations** — Docker Compose PostgreSQL 18, Spring Boot 4.2 / Java 25
  target, Flyway `V1`–`V4` schema with Hibernate validation, BCrypt admin
  seeding, JWT authentication, and RFC 9457 Problem Details error responses.
- **Master data** — category, supplier, and product CRUD with validation,
  search/filter/pagination, case-insensitive uniqueness, protected deletion,
  and optimistic locking on products (`version` → `409` on stale updates).
- **Stock ledger** — stock-in, stock-out, and signed adjustment movements
  guarded by row-level pessimistic locking inside transactions, with an
  immutable previous/new quantity ledger and history filters.
- **Dashboard** — KPI cards (products, units on hand, stock value, low-stock
  count), a URL-driven UTC movement-trend window (`days=7|14|30|90`, default
  `14`) with a matching selector, category stock chart, low-stock table, and
  recent movements.
- **Inventory analytics** — `GET /api/analytics/inventory?window=30|90|365`
  (default `90`) returns stock value, low/out-of-stock counts, movement totals
  and average daily outbound, days of cover, ABC value classification, dormant
  stock, the top five SKUs by stock value and outbound units, and
  category/supplier concentration. `/analytics` is a server-rendered page with
  URL-driven window links, an ABC chart/table, concentration tables, rankings,
  and an empty state.
- **Insights UX and instant navigation** — `/analytics` (Inventory health) and
  `/forecast` (Demand forecast) share one **Insights** sidebar entry, a two-tab
  switch, and page-header **Import CSV** and **Generate demo data** actions.
  The authenticated layout and both Insights routes render a static shell
  immediately while session chrome and URL-dependent data stream in through
  `Suspense`; `getCurrentUser` uses `'use cache: private'` with a 300-second
  stale window so layout and page share one verification per request without
  cross-session caching.
- **Alerts and notifications** — Strategy-pattern alert rules (out-of-stock
  takes precedence over low-stock), persisted notifications with a partial
  unique index limiting one unread alert per product, a scheduled stock monitor
  (60 seconds by default), automatic resolution (`RESOLVED` with `resolvedAt`)
  when stock recovers above the product's minimum level, re-alerting only after
  a new stock change, All/Unread/Read/Resolved filters, mark-as-read and
  mark-all-read, a shell unread badge, and an ADMIN-only latest monitor-run card
  on `/notifications`.
- **Asynchronous reports** — inventory summary, stock movements, and low-stock
  CSV reports generated on a bounded `ThreadPoolExecutor` with
  `CompletableFuture`; `POST /api/reports` returns `202` immediately,
  `GET /api/reports` and `/api/reports/{id}` track status, and
  `GET /api/reports/{id}/download` streams completed CSV files with RFC 4180
  quoting and spreadsheet-formula guarding. Overflow returns `429`, and a
  Next.js proxy route downloads files without exposing the JWT.
- **Demand import and forecasting** — UTF-8 CSV demand-history import
  (`POST /api/forecast/import`) validated end-to-end before atomic
  all-or-nothing writes, creating/linking categories, suppliers, and products by
  name/SKU. On-request SKU forecasts (`GET /api/forecast?months=1..24`) use
  12-month seasonal decomposition plus linear trend regression for series with
  at least 24 months, and a recent 6-month moving average for 12–23 month
  series; forecasts are never persisted. The response supports a `granularity`
  parameter (`WEEKLY`, `MONTHLY`, `QUARTERLY`, `YEARLY`) and per-SKU holdout
  backtest metrics (MAE, nullable MAPE, holdout months). `/forecast` is a
  forecast-only explorer with a granularity selector stored in the URL, a
  history-window display filter, CSV export, quick insights, a methodology and
  limitations card, per-SKU summary table, and Recharts history-plus-forecast
  chart. CSV upload lives at `/forecast/import` with row-level error feedback,
  and the dashboard includes a compact forecast overview card that degrades
  gracefully if the forecast API fails. Optional `stock_in_qty` and
  `stock_out_qty` CSV columns seed backdated stock movements for new or empty
  products so analytics populates from the same import.
- **Demo data and reset** — `/forecast/generate` hosts the deterministic
  client/server CSV generator (14 SKUs, 5 categories, 10 suppliers;
  12/24/36/60-month windows, `YYYY-MM` end month and seed). The 10-column CSV
  models seasonal demand with seeded per-month noise, per-SKU promotions, a
  November/December holiday lift, and varied product lifecycles, and writes
  `stock_in_qty`/`stock_out_qty` for every generated month from a periodic-review
  `(s, S)` policy (reorder point/order-up-to, case-pack rounding, lost-sales
  stockouts). Default output: 840 rows, 68,781 bytes, 1,362 seeded stock
  movements closing at 4,702 units / 18,014.05 value with 2 low-stock,
  1 out-of-stock (closes at 0), 1 dormant (no outbound in the last four months),
  and 1 high days-of-cover SKU. The default seed `313` with 60 months ending
  `2026-12` reproduces the bundled sample byte-for-byte. **Download CSV** saves
  the generated file locally, **Generate & import** posts it through the
  validated import endpoint (seeding stock only for new products or zero-stock
  products with no ledger rows and summarizing seeded SKUs, movements, and stock
  alerts), and an administrator-only **Reset data** action
  (`POST /api/admin/reset`) truncates every business table, restarts identity
  sequences at 1, keeps users/Flyway history, rejects with `409` while a report
  job is active, and can optionally reload the 14-SKU sample with its stock
  seed.
- **Hardening, tests, and docs** — 170 backend tests, 218 frontend Jest tests
  across 33 suites, security/performance review, CI workflow, OpenAPI contract,
  Postman collection, diagrams, deployment notes, and screenshots.

See [docs/PHASES.md](docs/PHASES.md) for the full phase tracker, acceptance
criteria, verification log, and update history.

## Screenshots

Captured from the production build with demo data (the temporary demo records
were removed afterwards).

- [Login](docs/screenshots/01-login.png)
- [Dashboard](docs/screenshots/02-dashboard.png)
- [Products](docs/screenshots/03-products.png)
- [Stock movements](docs/screenshots/04-stock.png)
- [Notifications](docs/screenshots/05-notifications.png)
- [Reports](docs/screenshots/06-reports.png)

## Architecture

```text
Browser (React 19 / Next.js 16.5 App Router)
   │  Server Components · Server Actions · httpOnly cookie
   ▼
Next.js server (server-side BFF)
   │  REST / JSON + Bearer JWT (server-to-server)
   ▼
Spring Boot 4.2 controllers
   │
   ├── Services (rules, transactions, locking, report queue)
   ├── Strategy alert rules · Strategy CSV generators
   └── Spring Data JPA / Hibernate 7.4
   ▼
PostgreSQL 18 (Flyway-managed schema)
```

Key design choices:

- Layered backend: Controller → Service → Repository with DTO records at the
  boundary; JPA entities never leave the service layer.
- Hardened stateless security: JWT validated for signature, issuer, and expiry;
  only `POST /api/auth/login` and `GET /actuator/health` are public.
- Frontend gate: `frontend/src/proxy.ts` optimistically redirects
  unauthenticated requests; the authenticated layout verifies the session with
  Spring Boot and Server Actions re-check it before mutations.
- Streaming workspace shell: `(app)/layout.tsx` keeps the brand frame static
  while session-dependent header and navigation chrome stream through
  `Suspense`; `getCurrentUser` runs inside `'use cache: private'` so the layout
  and page share one backend verification per request. `/analytics` and
  `/forecast` prerender their headers, Insights tabs, and data actions, then
  stream URL-dependent content behind deterministic skeletons.
- Consistent errors: `/api/**` failures use RFC 9457
  `application/problem+json`; validation failures include an `errors` field map.
- Asynchronous reports: jobs are persisted as `PENDING`, dispatched to a
  bounded worker pool, and updated to `PROCESSING` → `COMPLETED`/`FAILED`.
  Failed jobs expose only a generic message while the cause is logged
  server-side.
- Safe CSV downloads: `Content-Disposition: attachment`, `Cache-Control:
  no-store`, and `X-Content-Type-Options: nosniff`.
- Atomic CSV demand import: the full file is parsed and validated (header,
  row-level types, per-SKU metadata consistency, and at least 12 consecutive
  months per SKU, with daily rows summed into calendar months) before a single
  transactional write; any failure rejects the whole file with location-keyed
  `errors` (`header`, `file`, `line N`, `SKU <sku>`).
- Demand forecasting on request: `DemandForecaster` applies 12-month seasonal
  indices and linear regression on deseasonalized demand for series of 24+
  months (clamped at zero), falling back to the mean of the recent 6 months for
  12–23 month series. SKUs with stored history are returned ordered by SKU.
  `ForecastAggregator` sums calendar months for quarterly/yearly views and
  derives weekly points as a day-weighted allocation into Monday-start ISO weeks
  (largest-remainder rounding, totals preserved, nothing persisted). A per-SKU
  holdout backtest trains on earlier months and reports MAE/MAPE against the
  last up to 3 actual months as a historical accuracy check.

## Technology stack

| Layer | Technology |
|---|---|
| Language | Java 25 target (JDK 25+; verified with JDK 26 compiling `--release 25`) |
| Backend | Spring Boot 4.2.0, Spring MVC, Spring Security 7 |
| Persistence | Spring Data JPA, Hibernate 7.4, Flyway |
| Database | PostgreSQL 18 |
| Frontend | Next.js 16.5, React 19.3, TypeScript 7.0 |
| Styling / charts | Tailwind CSS 4.3, Recharts 3.11 |
| Build | Maven Wrapper (npm for frontend) |
| Testing | JUnit 5, Mockito, Jest, Testing Library, Postman, CI (GitHub Actions) |

## Repository layout

```text
.
├── backend/                    # Spring Boot REST API
│   ├── src/main/java/          # Controllers, services, repositories, security, reports, forecast
│   ├── src/main/resources/
│   │   └── db/migration/       # Flyway V1__init.sql, V2__products_sku_lower_unique.sql,
│   │                           # V3__demand_forecast.sql, V4__notification_lifecycle.sql
│   └── src/test/java/          # Backend unit/integration/concurrency tests
├── frontend/                   # Next.js App Router application
│   ├── public/sample-demand-history.csv  # Sample import file (14 SKUs, 5 categories, 60 months, 10 columns)
│   ├── src/app/                # Login, dashboard, analytics, categories, suppliers,
│   │                           # products, stock, notifications, reports, forecast,
│   │                           # download proxy, demo-data Server Actions
│   ├── src/lib/                # Server-only API client, session cookie, formatting,
│   │                           # shared demand CSV generator
│   ├── src/__tests__/ + lib/__tests__/  # 33 Jest suites, 218 tests
│   └── jest.config.mjs         # Jest via next/jest
├── scripts/
│   └── verify-docs.mjs         # OpenAPI/controller/Postman drift validation
├── docs/
│   ├── PHASES.md
│   ├── openapi.yaml
│   ├── MCS313.postman_collection.json
│   ├── sample-demand-history.csv
│   ├── DIAGRAMS.md
│   ├── DEPLOYMENT.md
│   ├── SECURITY_AND_PERFORMANCE_REVIEW.md
│   └── screenshots/
├── docker/
│   └── init/01-create-test-database.sql
├── .github/workflows/ci.yml
├── docker-compose.yml          # PostgreSQL 18 on host port 5433
├── .env.example
└── README.md
```

## Prerequisites

- Docker Desktop with Docker Compose
- Java 25 or newer (`backend/pom.xml` targets Java 25; Maven Wrapper included,
  no global Maven needed)
- Node.js 20.9 or newer — Node.js 24 LTS is recommended and tested
- npm
- Git

## Quick start (local)

1. Create the local environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Replace the placeholders in `.env`: set `DB_PASSWORD`, generate a base64
   256-bit `JWT_SECRET`, and set `APP_ADMIN_PASSWORD`:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

   Keep `DB_PORT=5433` when using the included Compose file.

3. Start PostgreSQL 18:

   ```powershell
   docker compose up -d
   docker compose ps
   ```

   The `db` service should report `healthy`. Compose publishes PostgreSQL on
   `localhost:5433` to avoid clashing with a local `5432` instance.

4. Run the backend (Flyway applies migrations automatically):

   ```powershell
   cd backend
   .\mvnw.cmd spring-boot:run
   ```

   Verify the public probe returns `UP`:

   ```powershell
   curl.exe http://localhost:8080/actuator/health
   ```

   The seeded administrator is created on the first start from
   `APP_ADMIN_USERNAME` / `APP_ADMIN_PASSWORD`.

5. Verify authentication from the API:

   ```powershell
   $login = Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/auth/login `
     -ContentType 'application/json' `
     -Body (@{ username='admin'; password='<APP_ADMIN_PASSWORD>' } | ConvertTo-Json)
   Invoke-RestMethod -Uri http://localhost:8080/api/auth/me `
     -Headers @{ Authorization = "Bearer $($login.accessToken)" }
   ```

6. Configure and run the frontend (in a second terminal):

   ```powershell
   cd frontend
   Copy-Item .env.example .env.local
   npm ci
   npm run dev
   ```

   For the production build instead:

   ```powershell
   npm run build
   npm run start
   ```

7. Open `http://localhost:3000`, sign in with the administrator credentials
   from `.env`, and use the dashboard. Unauthenticated visits redirect to
   `/login`.

8. Stop the database without deleting data:

   ```powershell
   docker compose down
   ```

   `docker compose down -v` resets local data (destructive; development only).

## Convenience script

The repository includes `run.ps1` (and a `run.cmd` wrapper) for the common local
commands. Run it from the repository root:

```powershell
.\run.ps1 setup     # copy missing env files, npm ci, start PostgreSQL
.\run.ps1 dev       # start PostgreSQL, backend, and frontend in separate windows
.\run.ps1 build     # backend package (tests skipped) + frontend production build
.\run.ps1 test      # backend tests + frontend lint, typecheck, Jest, and docs check
.\run.ps1 verify    # test, then build
.\run.ps1 db up     # start PostgreSQL and wait for healthy
.\run.ps1 db down   # stop PostgreSQL without deleting data
.\run.ps1 help      # show all commands
```

`setup` never overwrites an existing `.env` or `frontend/.env.local`; edit the
created files to replace the placeholder secrets. `build` skips backend tests for
speed; use `test` or `verify` when you want the full quality gate. From `cmd.exe`
you can run `run.cmd` with the same arguments.

## Environment variables

Full descriptions and production guidance are in
[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

### Backend (process environment or optional `../.env`)

| Variable | Default | Purpose |
|---|---|---|
| `DB_HOST` / `DB_PORT` | `localhost` / `5433` | PostgreSQL address |
| `DB_NAME` / `DB_USERNAME` / `DB_PASSWORD` | `imd` / `imd` / required | Database credentials |
| `JWT_SECRET` | required | Base64-encoded 256-bit HMAC secret |
| `JWT_ISSUER` / `JWT_EXPIRATION_MINUTES` | `inventory-dashboard-api` / `480` | Token issuer and lifetime |
| `APP_ADMIN_USERNAME` / `APP_ADMIN_PASSWORD` / `APP_ADMIN_FULL_NAME` | `admin` / required / `System Administrator` | First-start administrator seeder |
| `APP_SEED_DEMO` | `false` | Demo-related configuration flag |
| `APP_MONITOR_ENABLED` / `APP_MONITOR_INTERVAL_MS` / `APP_MONITOR_INITIAL_DELAY_MS` | `true` / `60000` / `15000` | Scheduled low-stock monitor |
| `APP_REPORT_WORKERS` / `APP_REPORT_QUEUE_CAPACITY` | `2` / `25` | Bounded report executor |
| `SERVER_PORT` | `8080` | HTTP port |
| `SPRING_PROFILES_ACTIVE` | `dev` | Use `prod` in production |

### Frontend (`frontend/.env.local` or process environment)

| Variable | Default | Purpose |
|---|---|---|
| `API_URL` | `http://localhost:8080` | Server-only Spring Boot base URL |
| `AUTH_COOKIE_NAME` | `imd_session` | `httpOnly` session cookie name |

Never prefix these with `NEXT_PUBLIC_`; they are server-side only. `API_URL` is
resolved lazily on the first server request or Server Action rather than at
module load, so production builds succeed without runtime configuration while a
missing or invalid value still fails fast in the running server.

## API overview

Base URL: `http://localhost:8080`. All endpoints except `POST /api/auth/login`
and `GET /actuator/health` require `Authorization: Bearer <JWT>`. Pagination
uses zero-based `page`, `size` (default 20, max 100; reports default 10), and
`sort` (`field,direction`).

| Area | Endpoints |
|---|---|
| Auth | `POST /api/auth/login`, `GET /api/auth/me` |
| Categories | `GET/POST /api/categories`, `GET/PUT/DELETE /api/categories/{id}` |
| Suppliers | `GET/POST /api/suppliers`, `GET/PUT/DELETE /api/suppliers/{id}` |
| Products | `GET/POST /api/products`, `GET/PUT/DELETE /api/products/{id}` |
| Stock | `GET/POST /api/stock-movements` |
| Dashboard | `GET /api/dashboard/summary` (`days=7, 14, 30, or 90`; default `14`) |
| Analytics | `GET /api/analytics/inventory` (`window=30, 90, or 365`; default `90`) |
| Notifications | `GET /api/notifications` (`status=UNREAD, READ, or RESOLVED`), `GET /api/notifications/unread-count`, `POST /api/notifications/{id}/read`, `POST /api/notifications/read-all` |
| Reports | `POST /api/reports` (`202`), `GET /api/reports`, `GET /api/reports/{id}`, `GET /api/reports/{id}/download` |
| Forecast | `POST /api/forecast/import` (multipart `file`), `GET /api/forecast?months=1..24&granularity=WEEKLY|MONTHLY|QUARTERLY|YEARLY` (defaults 12, `MONTHLY`) |
| Admin | `POST /api/admin/reset` and `GET /api/admin/monitor/status` (`ADMIN` role only) |
| Actuator | `GET /actuator/health` (public, status only), `GET /actuator/info` (authenticated, `{}`) |

Error responses on `/api/**` are RFC 9457 `application/problem+json` with
`title`, `status`, `detail`, `instance`, `timestamp`, and an optional `errors`
map for validation/business failures.

- **OpenAPI contract:** [docs/openapi.yaml](docs/openapi.yaml) — OpenAPI 3.0.3,
  24 paths / 35 operations (33 API operations matching the controllers plus the
  two actuator endpoints) with 62 resolved schema/response references.
- **Postman collection:** [docs/MCS313.postman_collection.json](docs/MCS313.postman_collection.json)
  — 12 folders and 66 requests with test scripts; set the `password` collection
  variable and run **Auth → Login** first to capture the JWT for later
  requests. The Forecast folder imports `docs/sample-demand-history.csv`
  (run Postman from the repository root or re-select the file), checks monthly
  and quarterly forecasts plus invalid months/granularity `400` responses; the
  Analytics folder covers 30/90-day windows and invalid-window `400`; the
  Notifications folder includes a resolved-alert request; the Admin folder
  resets the demo workspace and reads the admin-only monitor status.

### Demand history CSV import and forecast

Upload a UTF-8 CSV (maximum 2 MB / 10,000 data rows) from the
[Import demand history](/forecast/import) page or `POST /api/forecast/import` as
a multipart `file` part. A sample file with 60 consecutive monthly rows for 14
SKUs across 5 categories (840 rows, 10 columns, 68,781 bytes) is available at
[docs/sample-demand-history.csv](docs/sample-demand-history.csv) (also served at
`/sample-demand-history.csv` for download from the UI).

- **Required columns:** `sku`, `date` (`YYYY-MM-DD`; monthly rows use the first
  of the month), and `demand_qty` (integer ≥ 0). Daily rows with the same schema
  are accepted and summed into calendar months.
- **Optional columns:** `product_name`, `category`, `unit_price` (plain decimal,
  no currency symbol or thousands separator), `supplier`, `minimum_stock_level`,
  `stock_in_qty`, and `stock_out_qty`. Extra columns are ignored. No customer,
  order, or personal data is accepted.
- **Validation:** the entire file is validated before anything is saved — strict
  header, row-level numbers/dates, consistent per-SKU metadata, and at least 12
  consecutive months per SKU (no gaps). Any error rejects the file with no
  partial writes and returns row-level reasons keyed by `header`, `file`,
  `line N`, or `SKU <sku>`.
- **Import behavior:** existing categories/suppliers/products are matched by
  case-insensitive name/SKU and missing ones are auto-created; affected SKUs have
  their previous monthly history replaced atomically. Existing product metadata
  is not overwritten. Missing metadata for new products defaults to name = SKU,
  category `Uncategorized`, unit price 0, minimum stock level 0, no supplier.
- **Optional stock seeding:** `stock_in_qty` and `stock_out_qty` accept
  non-negative whole numbers; blank cells are ignored, rows for the same
  SKU/month are summed (including daily rows), and a negative running stock
  balance is rejected with `stock_out_qty exceeds available stock for <date>`.
  Seeding runs only for products created by this import or existing products
  with zero on-hand units and no stock ledger rows, so existing stock is never
  overwritten and re-importing is idempotent. Seeded `STOCK_IN` posts on day 1
  at 08:00 UTC and `STOCK_OUT` on day 15 at 09:00 UTC with note
  `Seeded from demo demand CSV`; closing stock at or below the minimum counts as
  low stock (including zero), and alerts are synchronized for seeded products.
  The import response reports `stockSkusSeeded`, `stockMovementsCreated`,
  `lowStockProducts`, and `outOfStockProducts`.
- **Forecast model:** 12-month horizon by default (`months` accepts 1–24).
  SKUs with at least 24 monthly observations use 12-month seasonal indices plus
  a linear trend fitted to deseasonalized demand; 12–23 month series use the
  recent 6-month moving average. Forecast quantities are clamped at zero and
  computed on request (never stored).
- **Views and granularity:** `GET /api/forecast?months=12&granularity=…` accepts
  `WEEKLY`, `MONTHLY` (default), `QUARTERLY`, or `YEARLY` (case-insensitive;
  anything else returns `400` ProblemDetail). Monthly is the native period;
  quarterly and yearly sum calendar months (bucket starts are quarter starts and
  January 1); weekly points are a derived allocation of each month's history and
  forecast into Monday-start ISO weeks weighted by overlapping days with
  largest-remainder rounding so totals match. Invalid `months` (outside 1–24) or
  `granularity` returns `400` with an `errors` map.
- **Holdout accuracy:** each SKU holds out up to `min(3, historyMonths - 1)`
  most recent months, trains the same model on the earlier months, and reports
  `backtestMae` (units), `backtestMape` (percent, or `null` when held-out
  actuals are all zero), and `backtestHoldoutMonths`. This is a historical
  holdout check, not a guarantee of future accuracy.
- **Frontend explorer:** `/forecast` and `/analytics` share one **Insights**
  sidebar entry, a two-tab switch (`Inventory health` ↔ `Demand forecast`), and
  page-header **Import CSV** / **Generate demo data** actions. `/forecast` has
  granularity links in the URL (`/forecast?granularity=QUARTERLY`), a
  six-month/12/24/all display filter for history (the model always trains on all
  stored months), a per-SKU summary table with backtest columns, quick insights,
  a methodology and limitations card, and a client-side forecast CSV export
  (`sku, product, category, model, granularity, period, series, quantity,
  forecast_total`). Empty states link to `/forecast/import`,
  `/forecast/generate`, and the sample CSV. Both Insights routes prerender their
  header, tabs, and actions immediately and stream the URL-dependent data behind
  deterministic skeletons. The dashboard shows a compact 12-month forecast
  overview card (SKU count, total forecast, top three SKUs) that falls back to an
  unavailable message if the forecast API fails.

### Demo data generator and reset

The **Generate demo data** page (`/forecast/generate`) hosts the generator and
reset panels, making repeatable demos and clean resets possible without scripts:

- **CSV generator:** `src/lib/demand-csv-generator.ts` is pure TypeScript shared
  by the browser download and the Server Action. Options are months
  (`12`, `24`, `36`, or `60`; default `60`), end month (`YYYY-MM`; default
  `2026-12`), and seed (integer `1`–`999999`; default `313`). It emits the
  strict 10-column header
  (`sku,date,demand_qty,product_name,category,unit_price,supplier,minimum_stock_level,stock_in_qty,stock_out_qty`),
  fourteen SKUs across five categories and ten suppliers, calendar-month-aligned
  seasonality with seeded per-month demand noise keyed on seed, SKU, and
  calendar month, per-SKU promo months with a November/December holiday lift,
  occasional unplanned demand spikes, varied lifecycle shapes (launch ramp,
  flatliner, declining, slow mover, strong grower, overstocked), and one row per
  SKU per month. Every month carries stock columns from a periodic-review
  `(s, S)` policy with case-pack rounding and lost-sales stockouts, producing
  sawtooth replenishment, occasional below-minimum months, one SKU that closes at
  zero, one dormant SKU with no outbound in the last four months, and one high
  days-of-cover SKU. The defaults reproduce `docs/sample-demand-history.csv`
  (840 rows, 68,781 bytes) byte-for-byte with 1,362 stock movements and 4,702
  closing units worth 18,014.05 (2 low-stock, 1 out-of-stock, 1 dormant); a
  12-month window emits 261 movements and closes at 5,161 units. Other seeds
  vary demand and ledger quantities while keeping dates, SKUs, and metadata
  fixed; `unit_price` stays constant per SKU because the parser requires one
  price per SKU per file. A live preview shows SKU/category/supplier/row counts,
  the period range, and stock movement/unit totals; invalid options disable both
  actions and display the reason.
- **Download CSV:** creates a `Blob` URL in the browser and clicks a temporary
  download link (`demand-history-<endMonth>.csv`); no API call is involved.
- **Generate & import:** the Server Action generates the CSV on the server from
  the submitted options, uploads it to `POST /api/forecast/import` as a
  multipart `file`, revalidates all workspace routes (including `/forecast` and
  `/analytics`), and shows imported-observation and stock-seed totals (seeded
  SKUs, ledger movements, low-stock and out-of-stock counts) with links to both
  Insights tabs. Re-running replaces history for those fourteen SKUs without
  duplicates and never overwrites existing stock; products that already have
  stock or ledger rows are skipped for seeding. `400` responses surface
  row-level errors; `401` clears the session cookie and redirects to `/login`;
  `413`, unavailable, and unexpected failures map to safe messages.
- **Reset data:** shown only to administrators (`user.role === "ADMIN"` in the
  page and `@PreAuthorize("hasRole('ADMIN')")` on `POST /api/admin/reset`).
  Requires ticking the confirmation checkbox, then executes
  `TRUNCATE TABLE demand_history, notifications, report_jobs, stock_transactions, products, suppliers, categories RESTART IDENTITY CASCADE`
  in one transaction and returns the deleted row counts plus
  `usersPreserved`. User accounts and Flyway history stay intact, so the
  current JWT keeps working. Any `PENDING`/`PROCESSING` report job blocks the
  reset with `409` ProblemDetail (`Reset unavailable`); non-admin users receive
  `403`. The optional **Load the 14-SKU sample after reset** checkbox imports
  the default generated sample (including its stock seed) after the reset and
  reports a partial-success warning if that follow-up import fails. Success
  revalidates `/forecast`, `/forecast/import`, `/forecast/generate`,
  `/dashboard`, `/analytics`, and the other workspace routes.

### Analytics, dashboard trend window, alert lifecycle, and monitor status

- **Inventory analytics (`GET /api/analytics/inventory`):** `window` accepts
  `30`, `90` (default), or `365` UTC calendar days including today; anything
  else returns `400` ProblemDetail with an `errors.window` message. The response
  includes `windowDays`, `asOfDate`, an inventory snapshot (SKUs, units on
  hand, stock value, low-stock and out-of-stock counts), movement totals
  (`unitsIn`, `unitsOut`, absolute `adjustmentUnits`, `netChange`,
  `averageDailyOutbound`, and `daysOfCover` which is omitted when there was no
  outbound movement), ABC buckets, dormant stock plus its top five SKUs, top
  five SKUs by stock value and by outbound units, and category and supplier
  concentration (products without a supplier are grouped as `Unassigned`).
  ABC classification sorts SKUs by stock value descending and assigns A while
  cumulative value before the SKU is below 80%, B below 95%, and C otherwise;
  when total stock value is zero every SKU is C. Monetary values, shares,
  averages, and days of cover are rounded to two decimals and computed before
  rounding. The `/analytics` page shares the **Insights** sidebar entry and
  two-tab switch with `/forecast` and reads its window from
  `/analytics?window=30|90|365`. Default generated demo data seeds backdated
  stock-in/stock-out movements so all three windows populate immediately.
- **Dashboard trend window (`GET /api/dashboard/summary?days=…`):** `days`
  accepts `7`, `14` (default), `30`, or `90`; anything else returns `400`
  ProblemDetail with `errors.days`. The response adds `trendDays` alongside the
  existing fields, and `movementTrend` contains one entry per UTC day in that
  window, oldest first, ending today. `/dashboard?days=30` drives the trend
  selector links and chart labels; unsupported or repeated URL values fall back
  to the default.
- **Alert lifecycle:** Flyway `V4__notification_lifecycle.sql` adds `RESOLVED`
  to the notification status check constraint, a nullable `resolved_at`
  timestamp, and an index on `(product_id, status)` while keeping the partial
  unique index for one active `UNREAD` alert per product. Stock movement
  recording reconciles alerts inside the same transaction under a product row
  lock: moving above the minimum resolves every active (`UNREAD`/`READ`) alert
  with `resolvedAt` set, and moving into a low/out-of-stock state creates a new
  alert unless the latest alert is already unread or the product has not
  changed since that alert. The scheduled monitor evaluates low-stock products
  plus products with active alerts, so recovery is also detected without a
  movement. The Notifications UI adds a **Resolved** filter with a resolved
  badge and timestamp, and `Notification` responses include `resolvedAt`.
- **Admin monitor status (`GET /api/admin/monitor/status`):** `ADMIN` role only
  (`403` for staff, `401` without a token). Returns `enabled`, `intervalMs`,
  `initialDelayMs`, `totalRuns`, and the latest completed run (number, start/
  finish timestamps, duration, evaluated/created/resolved/skipped counts,
  outcome, and a sanitized error message of at most 240 characters when the
  run failed). Counts are held in memory and reset when the backend restarts.
  Administrators see a **Stock monitor** card on `/notifications`; non-admin
  users never request or render it, and if the status call fails the alert feed
  still renders.

## Testing and quality gates

Final verification run on 2026-12-24:

| Check | Command | Result |
|---|---|---|
| Backend tests | `cd backend; .\mvnw.cmd --batch-mode --no-transfer-progress test` | `BUILD SUCCESS` — 170 tests, 0 failures, 0 errors, 0 skipped (PostgreSQL started with `docker compose up -d --wait`) |
| Frontend lint | `cd frontend; npm run lint` | Exit code 0 |
| Frontend type check | `cd frontend; npm run typecheck` | Exit code 0 (TypeScript 7 compiler) |
| Frontend tests | `cd frontend; npm test -- --ci` | 33 suites, 218 tests passed |
| Frontend production build | `cd frontend; npm run build` | Exit code 0; 15 app routes, with workspace routes partial-prerendered (◐), `/` static, and `/login` dynamic |
| Documentation validation | `cd frontend; npm run verify:docs` | OpenAPI parsed, 24 paths / 35 operations (33 API ops), 62 refs resolved; Postman JSON/scripts valid (12 folders, 66 requests, 66 scripts, 16 template vars) |

The earlier 2026-12-17 live verification (before Phase 17, with the then-current
9-SKU sample) ran against the production build with the seeded demo workspace:
generated and imported the default 60-month CSV from `/forecast/generate` (540
observations, 9 SKUs, 209 seeded stock movements, 3 low stock, 1 out of stock),
confirmed `/analytics` populated across 30/90/365 day windows (stock value
9,691.00, 2,435 units on hand, units out 2,201 / 6,260 / 23,888, days of cover
35.01 for 90 days and 37.21 for 365 days), and verified both Insights tabs,
active nav on `/analytics` and `/forecast`, shared Import CSV and Generate demo
data actions, no Instant Insight overlay, static-shell streaming markers in the
authenticated `/forecast` HTML, and `307` redirects to `/login` for
unauthenticated `/forecast`, `/analytics`, `/forecast/import`, and
`/forecast/generate`. Phase 17 changed only the frontend generator, sample CSVs,
frontend tests, copy, and docs; its new 14-SKU seed was not re-verified live in
a browser, and the local demo workspace was not reset, so it appears after a
manual **Reset data → Load sample**.

Backend integration tests run against the separate `imd_test` database on
`localhost:5433` (created by `docker/init/01-create-test-database.sql` or by the
CI PostgreSQL service). The test profile disables the scheduled monitor and
uses its own administrator credentials.

Continuous integration is defined in
[.github/workflows/ci.yml](.github/workflows/ci.yml) and runs on pushes to
`main` and pull requests:

- **backend** — PostgreSQL 18 service (`5433:5432`, `imd_test`), Temurin JDK 25,
  Maven Wrapper tests, Surefire report artifact on failure.
- **frontend** — Node.js 24, `npm ci`, lint, type check, Jest tests,
  documentation validation (`npm run verify:docs`), production build.

## Documentation

- [Phase tracker and verification log](docs/PHASES.md)
- [OpenAPI 3.0.3 specification](docs/openapi.yaml)
- [Postman collection](docs/MCS313.postman_collection.json)
- [Diagrams: ER, use-case, and async report sequence](docs/DIAGRAMS.md)
- [Deployment notes](docs/DEPLOYMENT.md)
- [Security and performance review](docs/SECURITY_AND_PERFORMANCE_REVIEW.md)
- [Screenshots](docs/screenshots/)

## Frontend toolchain note

The frontend targets TypeScript 7, while `typescript-eslint` still requires the
TypeScript 6 compiler API. `frontend/package.json` therefore installs
`@typescript/native` as the TypeScript 7 compiler used by `npm run typecheck`
and aliases `typescript` to `@typescript/typescript6` for ESLint and the
Next.js build type checker. See `frontend/.npmrc` for the peer-dependency note.

## Security and operational notes

- `.env` files are ignored by Git; only `.env.example` placeholders are
  committed. The backend refuses to start without a valid 256-bit
  `JWT_SECRET`.
- The JWT is stored in an `httpOnly`, `SameSite=Lax` cookie (`Secure` in
  production when served over HTTPS) and never exposed to browser JavaScript.
- `/actuator/health` exposes only overall status and groups; actuator endpoints
  other than `health` and info are not exposed, and `/actuator/info` requires
  authentication and returns `{}`.
- The Next.js app drops `X-Powered-By` and sets `X-Content-Type-Options`,
  `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy` headers.
- The project was verified locally on Windows with Docker PostgreSQL 18, JDK 26
  targeting Java 25, and Node.js 24. No cloud deployment is included; see
  [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for production build, reverse proxy,
  and operating guidance.
