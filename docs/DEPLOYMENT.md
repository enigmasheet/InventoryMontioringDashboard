# Deployment Notes

Date: 2026-12-16

This document describes how to run the Inventory Monitoring Dashboard outside a
developer workstation. The project was verified locally on Windows with
PostgreSQL 18 in Docker, JDK 26 compiling for Java 25, and Node.js 24; no cloud
deployment is included in the repository. The steps below are the supported
deployment path and the assumptions a production environment must satisfy.

## 1. Architecture in a deployed environment

```text
Browser --HTTPS--> Reverse proxy (TLS) --> Next.js 16.5 (`next start`, port 3000)
                                               |  server-to-server HTTP
                                               v
                                          Spring Boot 4.2 API (port 8080)
                                               |
                                               v
                                          PostgreSQL 18

Redis / message broker / object storage are not used. Report jobs are stored in
PostgreSQL (`report_jobs`) and executed by an in-process bounded thread pool.
```

- Only the Next.js server should be reachable from the internet (through the
  TLS-terminating proxy). Spring Boot and PostgreSQL stay on a private network.
- The browser never calls Spring Boot directly. The JWT lives in an
  `httpOnly`, `Secure`, `SameSite=Lax` cookie (`imd_session` by default) set by
  Next.js in production.
- The backend is stateless; sessions are not stored on the server.

## 2. Environment variables

### Backend (`backend/`, read from the process environment or an optional `../.env`)

| Variable | Required | Default | Notes |
|---|---|---|---|
| `DB_HOST` | yes | `localhost` | PostgreSQL host |
| `DB_PORT` | yes | `5433` | PostgreSQL port |
| `DB_NAME` | yes | `imd` | Database name; Flyway migrations run on startup |
| `DB_USERNAME` | yes | `imd` | Database role |
| `DB_PASSWORD` | yes | none | No default; startup fails without it |
| `JWT_SECRET` | yes | none | Base64-encoded 256-bit secret; startup validation fails if missing or short |
| `JWT_EXPIRATION_MINUTES` | no | `480` | Access-token lifetime |
| `JWT_ISSUER` | no | `inventory-dashboard-api` | Must match the tokens and decoder |
| `APP_ADMIN_USERNAME` | yes (first start) | `admin` | Seeded administrator login |
| `APP_ADMIN_PASSWORD` | yes (first start) | none | Used to create the admin only if the user does not exist yet |
| `APP_ADMIN_FULL_NAME` | no | `System Administrator` | Display name |
| `APP_SEED_DEMO` | no | `false` in base config | `true` only for local/demo environments |
| `APP_MONITOR_ENABLED` | no | `true` | Scheduled low-stock monitor |
| `APP_MONITOR_INTERVAL_MS` | no | `60000` | Delay between monitor passes |
| `APP_MONITOR_INITIAL_DELAY_MS` | no | `15000` | Delay before the first pass after startup |
| `APP_REPORT_WORKERS` | no | `2` | Report worker threads (must be positive) |
| `APP_REPORT_QUEUE_CAPACITY` | no | `25` | Bounded report queue; overflow returns `429` |
| `SERVER_PORT` | no | `8080` | HTTP port |
| `SPRING_PROFILES_ACTIVE` | recommended | `dev` (default) | Use `prod` in production |
| `DB_HOST` / `DB_PORT` in tests | test only | `localhost` / `5433` | Tests use database `imd_test` regardless of `DB_NAME` |

`application-prod.yml` sets health details to never and INFO logging. The base
config keeps `management.endpoint.health.show-components: never`, exposes only
`health` and `info`, and permits only `/actuator/health` without a token.
`/actuator/info` requires authentication and returns `{}`.

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

### Frontend (`frontend/`, `.env.local` or process environment)

| Variable | Required | Default | Notes |
|---|---|---|---|
| `API_URL` | yes | `http://localhost:8080` | Internal Spring Boot base URL; server-side only |
| `AUTH_COOKIE_NAME` | no | `imd_session` | Cookie name shared by proxy and session helper |

Never prefix these with `NEXT_PUBLIC_`; they are server-only. `NODE_ENV` is set
to `production` by `next build` / `next start`, which also turns on the cookie
`Secure` flag; serve the site over HTTPS in production.

## 3. Database provisioning

1. Provide a PostgreSQL 18 database and role. The `imd` role must own the
   schema so Flyway can create and migrate tables.
2. Use the repository `docker-compose.yml` for a local or single-host database
   (`docker compose up -d`), or a managed PostgreSQL 18 instance in production.
3. Flyway applies the versioned migrations (`V1` through `V4`: init, product
   SKU uniqueness, demand forecast history, notification lifecycle) and any
   later versioned migrations at backend startup. Never edit an applied
   migration; add a new `V5__...sql` instead. Hibernate runs with
   `ddl-auto=validate`.
4. Local tests expect a separate `imd_test` database; it is created by
   `docker/init/01-create-test-database.sql` on first container initialization.
   In CI it is created through the PostgreSQL service's `POSTGRES_DB`.

Backups:

```bash
docker compose exec -T db pg_dump -U imd -d imd -Fc > backup/imd-$(date +%F).dump
# restore into an empty database
docker compose exec -T db pg_restore -U imd -d imd --clean --if-exists < backup/imd-YYYY-MM-DD.dump
```

## 4. Build and run

### Backend

```bash
cd backend
./mvnw --batch-mode -DskipTests package
SPRING_PROFILES_ACTIVE=prod \
DB_HOST=... DB_PORT=5432 DB_NAME=imd DB_USERNAME=imd DB_PASSWORD=... \
JWT_SECRET=... APP_ADMIN_USERNAME=admin APP_ADMIN_PASSWORD=... \
java -jar target/inventory-dashboard-api-0.0.1-SNAPSHOT.jar
```

On Windows PowerShell replace `./mvnw` with `.\mvnw.cmd` and set environment
variables with `$env:NAME = "value"` before starting the process. Set
`APP_SEED_DEMO=false` (or omit it) in production. Run the process under a
supervisor (systemd, Windows Service, container orchestrator, etc.);
`server.shutdown: graceful` is already configured.

### Frontend

```bash
cd frontend
npm ci
API_URL=http://api.internal:8080 npm run build
API_URL=http://api.internal:8080 npm run start
```

Node.js 24 LTS is recommended (Next.js 16 requires 20.9 or newer). The
`package-lock.json` is the source of truth for dependencies. `npm run build`
must be run after changing environment variables that affect server code.

### Minimal reverse proxy (Nginx example)

```nginx
server {
    listen 443 ssl http2;
    server_name inventory.example.edu;

    ssl_certificate     /etc/letsencrypt/live/inventory.example.edu/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/inventory.example.edu/privkey.pem;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Forwarded-Proto https;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
```

Keep port `8080` (backend) and `5433`/`5432` (database) closed at the firewall.
If the backend must be on another host, give the frontend host a private route
to it and set `API_URL` accordingly.

## 5. Operating checklist

- [ ] Replace all example passwords and generate a unique `JWT_SECRET`.
- [ ] Serve the frontend only over HTTPS.
- [ ] Set `SPRING_PROFILES_ACTIVE=prod`, `APP_SEED_DEMO=false`, and a strong
      `APP_ADMIN_PASSWORD`.
- [ ] Confirm `GET https://<host>/actuator/health` is not publicly reachable
      (or expose it only to the load balancer) and that the backend port is
      private. If a load balancer needs a probe, route it internally to the
      backend `/actuator/health`, which returns status only.
- [ ] Verify unauthenticated `GET https://<host>/dashboard` redirects to
      `/login` and that API calls without a token return `401`.
- [ ] Back up PostgreSQL on a schedule and test a restore.
- [ ] Review `APP_REPORT_WORKERS` / `APP_REPORT_QUEUE_CAPACITY` for host
      capacity. Reports are generated in memory and stored in `report_jobs`
      until deleted; plan retention if report volume grows.
- [ ] Monitor logs for `ERROR` entries (for example failed report jobs include
      the stack trace server-side while clients see a generic message).
- [ ] Rate-limit `/api/auth/login` at the reverse proxy or add an edge WAF;
      the application currently has no lockout.
- [ ] Keep the host clock synchronized (NTP); JWT validation and DTO timestamps
      are UTC-based.

## 6. CI and release flow

`.github/workflows/ci.yml` runs on pushes to `main` and on pull requests:

1. **Backend tests** — `ubuntu-latest`, PostgreSQL 18 service container mapped
   to host port `5433`, Temurin JDK 25, `./mvnw --batch-mode --no-transfer-progress test`
   against `imd_test`. Surefire reports are uploaded on failure.
2. **Frontend quality gates** — Node.js 24, `npm ci`, `npm run lint`,
   `npm run typecheck`, `npm test -- --ci`, and `npm run build`.

The workflow does not deploy. A release is a manual build of the backend JAR
and frontend deployment using the commands above, after the CI checks pass.

## 7. Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| Backend exits at startup with a JWT secret error | `JWT_SECRET` missing or not a base64 256-bit value; generate one with the command in section 2 |
| Backend fails to connect to PostgreSQL | Check `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`; local compose publishes `5433` |
| Flyway validation error | An applied migration was edited or the database is not owned by the app role; restore from backup or use a fresh database in development |
| Frontend shows "Unable to reach the inventory API" | `API_URL` is wrong or the backend is not running; test `GET` the backend `/actuator/health` from the frontend host |
| Login succeeds but pages redirect back to `/login` | Cookie blocked: use HTTPS in production, keep the frontend and user on the same hostname, and check the system clock |
| Downloads return `?error=not-ready` | The report job is still `PENDING`/`PROCESSING` or it failed; wait for auto-refresh to show `Completed` and try again |
| Reports return `429` | The bounded queue is full; wait for workers to drain or raise `APP_REPORT_WORKERS`/`APP_REPORT_QUEUE_CAPACITY` |
