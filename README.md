# Inventory Monitoring Dashboard

A Java and Next.js application for managing products, suppliers, stock movements,
low-stock alerts, and inventory reports.

Academic project for **MCS313 Advanced Java** at Texas College of Management and IT.

## Current status

**Phase 3 — JWT authentication.** Phases 0–2 (PostgreSQL, Spring Boot skeleton,
Flyway schema, JPA entities) are complete. The API now seeds an administrator,
issues 8-hour JWTs at `POST /api/auth/login`, and protects every other endpoint.

See [docs/PHASES.md](docs/PHASES.md) for the full phase tracker and acceptance
criteria.

## Architecture

```text
Next.js frontend (Server Components + Server Actions)
        |
        |  REST / JSON over HTTP (server-to-server)
        v
Spring Boot controllers -> services -> Spring Data JPA -> PostgreSQL 18
```

The frontend keeps the JWT in an httpOnly cookie and never exposes it to browser
JavaScript. Spring Boot remains a stateless REST API secured with JWT.

Planned patterns: layered MVC, Repository, DTO, Strategy for alert rules,
constructor injection, centralized exception handling, and optimistic/pessimistic
locking for stock consistency.

## Technology stack

| Layer | Technology |
|---|---|
| Language | Java 25 target (JDK 26 can compile it) |
| Backend | Spring Boot 4.2.x, Spring MVC, Spring Security 7 |
| Persistence | Spring Data JPA, Hibernate 7.4, Flyway |
| Database | PostgreSQL 18 |
| Frontend | Next.js 16.5.x, React 19.3, TypeScript 7.0 |
| Styling / charts | Tailwind CSS 4.3, Recharts 3.11 |
| Build | Maven Wrapper (Phase 1), npm |
| Testing | JUnit 5, Mockito, Testcontainers, Postman, Jest |

## Repository layout

```text
.
├── backend/            # Spring Boot API (Phase 1+)
├── frontend/           # Next.js app (Phase 4+)
├── docs/               # Phase tracker, diagrams, Postman, screenshots
├── docker-compose.yml  # PostgreSQL 18 for local development
├── .env.example        # Required environment variables (no secrets)
└── README.md
```

## Prerequisites

- Docker Desktop with Docker Compose
- Java 25 or newer (the build targets Java 25)
- Node.js 20.9 or newer (Node 24 tested) and npm
- Git

Maven does not need to be installed globally; use the included wrapper
(`backend\mvnw.cmd`).

## Quick start (local)

1. Create the local environment file:

   ```powershell
   Copy-Item .env.example .env
   ```

2. Set `DB_PASSWORD` to a strong local password and generate a JWT secret:

   ```powershell
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```

3. Start PostgreSQL:

   ```powershell
   docker compose up -d
   ```

   > The compose file publishes PostgreSQL on host port `5433` by default to
   > avoid clashing with a local PostgreSQL installation on `5432`.

4. Verify the container is healthy:

   ```powershell
   docker compose ps
   ```

   The `db` service should report `healthy`.

5. Run the backend (Flyway applies the schema automatically):

   ```powershell
   cd backend
   .\mvnw.cmd spring-boot:run
   ```

   Verify `http://localhost:8080/actuator/health` returns `status: UP`.

6. Verify authentication with the administrator from `.env`:

   ```powershell
   $login = Invoke-RestMethod -Method Post -Uri http://localhost:8080/api/auth/login `
     -ContentType 'application/json' `
     -Body (@{ username='admin'; password='<APP_ADMIN_PASSWORD>' } | ConvertTo-Json)
   Invoke-RestMethod -Uri http://localhost:8080/api/auth/me `
     -Headers @{ Authorization = "Bearer $($login.accessToken)" }
   ```

   The response returns the JWTs `role` claim (`ADMIN`) and the current user.

7. Stop the database without deleting data:

   ```powershell
   docker compose down
   ```

   To reset local data, use `docker compose down -v`. This is destructive and
   only intended for local development.

## Security notes

- `.env` is ignored by Git; only `.env.example` is committed.
- Set `APP_ADMIN_PASSWORD` and a base64 256-bit `JWT_SECRET`; the backend refuses
  to start without a valid JWT secret.
- Never commit real passwords, JWT secrets, or connection strings with credentials.
- The local PostgreSQL port is exposed on `localhost` for development only.

## Documentation

- [Phase tracker](docs/PHASES.md)
- Final proposal: `docs/MCS313_Proposal.pdf` (added during the documentation phase)
