# Implementation Phase Tracker

Status values: `Pending`, `In progress`, `Done`, `Blocked`.

| Phase | Scope | Acceptance criteria | Status |
|---|---|---|---|
| 0 | Repository foundation | `.env.example`, `.gitignore`, Docker Compose PostgreSQL 18, README setup, phase tracker; `docker compose up -d` reports healthy | Done |
| 1 | Backend skeleton | Spring Boot 4.2 / Java 25 target, Maven Wrapper, profiles, Actuator health, database connection | Done |
| 2 | Schema and entities | Flyway `V1__init.sql`, JPA entities/enums/repositories, `ddl-auto=validate` | Done |
| 3 | Authentication backend | Seeded admin, BCrypt, JWT login/me endpoints, role-based security | Done |
| 4 | Frontend shell and login | Next.js App Router, Tailwind, login Server Action, httpOnly cookie, proxy gate, dashboard shell | In progress |
| 5 | Categories | Category CRUD API + UI, validation, pagination, duplicate handling | Pending |
| 6 | Suppliers | Supplier CRUD API + UI, validation, pagination | Pending |
| 7 | Products | Product CRUD, category/supplier relations, search/filter/pagination, optimistic version handling, UI | Pending |
| 8 | Stock | Stock in/out/adjustment, transactional consistency, history, product stock panel | Pending |
| 9 | Dashboard | Summary endpoint, KPI cards, charts, recent transactions, low-stock table | Pending |
| 10 | Alerts and notifications | Strategy-based rules, notifications table/API, scheduled monitor, UI | Pending |
| 11 | Reports | Bounded executor, `CompletableFuture` CSV generation, download proxy, reports page | Pending |
| 12 | Tests and hardening | Unit/slice/integration/concurrency tests, security and performance review, CI | Pending |
| 13 | Documentation and demo | README, ER/use-case diagrams, Postman collection, screenshots, optional deployment | Pending |

## Current focus

Phase 4: scaffold the Next.js App Router frontend, implement the login Server Action with an httpOnly cookie, and build the dashboard shell.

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

## Update log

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
- 2026-12-15 — Phase 4 in progress. Scaffolded the Next.js 16.5 App Router app
  with React 19.3, Tailwind 4.3, shadcn/ui (Base UI), server-only API/session
  libraries, a `src/proxy.ts` optimistic gate, login/logout Server Actions with
  an httpOnly cookie, and the authenticated dashboard shell with placeholder
  routes. Login verifies existing cookies server-side to avoid redirect loops.
  TypeScript 7 remains the compiler for `npm run typecheck`; tooling uses the
  official TypeScript 6 API compatibility alias.
