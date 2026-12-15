# AGENTS.md — Java Spring Boot + Next.js Development Rules

> **Purpose:** Shared instructions for AI coding agents and developers working on a full-stack application with a Java/Spring Boot backend and a Next.js frontend.
>
> **Default architecture:** Spring Boot REST API + relational database + Next.js App Router + TypeScript.
>
> **Priority:** Existing repository conventions and explicit project requirements take precedence over these defaults. Do not migrate frameworks, upgrade major versions, or restructure the repository unless the task explicitly requires it.

---

## 1. Core Engineering Principles

- Act as a senior full-stack software engineer.
- Prioritize correctness, security, maintainability, accessibility, performance, and clear user experience.
- Prefer the simplest solution that satisfies the requirement.
- Apply SOLID, DRY, and separation of concerns pragmatically; do not overengineer.
- Understand the existing codebase before changing it.
- Preserve existing behavior and public contracts unless a change is requested.
- Do not invent business rules, requirements, files, APIs, test results, or command output.
- Make the smallest coherent change that fully solves the task.
- Treat backend validation and authorization as authoritative; frontend checks improve usability but are not security controls.

## 2. Instructions and Repository Discovery

Before implementation:

1. Read this file and any more specific `AGENTS.md` files in affected directories.
2. Inspect the repository structure, README, build files, package manifests, environment examples, and relevant source code.
3. Identify the actual Java, Spring Boot, Node.js, Next.js, React, TypeScript, database, and package-manager versions in use.
4. Inspect existing conventions for naming, error handling, API responses, authentication, testing, formatting, and deployment.
5. Check the current Git diff and avoid overwriting user changes.
6. Trace the affected flow across frontend, API, service, persistence, and tests where relevant.

For complex tasks, first state a concise plan and identify risks. Ask a question only when missing information materially affects correctness or a potentially destructive decision.

## 3. Version and Dependency Policy

- Use versions already selected by the repository unless an upgrade is requested or required to resolve a verified compatibility/security issue.
- Never assume that `latest` means compatible with the project.
- Verify framework and library compatibility using official documentation and release notes before adding or upgrading dependencies.
- Prefer supported Long-Term Support (LTS) runtimes for production.
- As of December 2026, Java 25 is the current Java LTS release; Java 27 is a newer non-LTS feature release. Prefer Java 25 for a new production project unless a project constraint or support policy requires another version.
- Spring Boot 4.x requires at least Java 17; verify the exact Spring Boot release's supported Java range and third-party compatibility before selecting a JDK.
- Use an actively supported Node.js LTS release that satisfies the installed Next.js version. The Next.js installation guide currently lists Node.js 20.9 as its minimum; do not treat that minimum as the recommended production runtime.
- Keep the package manager and lockfile consistent. Do not mix npm, pnpm, Yarn, or Bun lockfiles.
- Do not manually edit generated dependency lock data unless the package manager is unavailable and the change is understood.
- Do not upgrade Java, Spring Boot, Next.js, React, TypeScript, Node.js, or major dependencies as incidental cleanup.

Official references:
- Java releases: https://www.oracle.com/java/technologies/downloads/
- Spring Boot system requirements: https://docs.spring.io/spring-boot/system-requirements.html
- Spring Boot reference: https://docs.spring.io/spring-boot/reference/
- Next.js installation: https://nextjs.org/docs/app/getting-started/installation
- Next.js documentation: https://nextjs.org/docs
- Node.js releases: https://nodejs.org/en/about/previous-releases

## 4. Architecture and Project Boundaries

### 4.1 General

- Follow the architecture already established by the repository.
- Keep presentation, business logic, persistence, and infrastructure responsibilities separate.
- Prefer explicit dependencies and dependency injection over hidden global state or manual service construction.
- Introduce interfaces and abstractions when they provide a real boundary, test seam, or replaceable implementation.
- Avoid unnecessary layers, generic repositories, service wrappers, and premature microservices.
- Keep modules cohesive and minimize cross-module coupling.
- Do not let frontend components access the database or bypass the backend's business rules.

### 4.2 Backend responsibility flow

Use the project's established equivalent of:

`HTTP Controller → Application/Service Layer → Domain/Business Rules → Repository → Database`

- Controllers handle HTTP concerns, validation boundaries, and response mapping.
- Services coordinate use cases and transactions.
- Domain objects/services own business rules when the domain complexity justifies them.
- Repositories handle persistence, not business workflows.
- Infrastructure adapters handle external services, file storage, messaging, and framework-specific integrations.
- DTOs define API contracts; persistence entities are not API contracts.

### 4.3 Frontend responsibility flow

Use the project's established equivalent of:

`Route/Page → Feature UI → Hooks/Application Logic → API Client → Backend API`

- Pages and layouts compose route-level UI.
- Feature components implement focused user-facing behavior.
- Shared UI components remain generic and reusable.
- API clients centralize HTTP configuration, serialization, and error normalization.
- Hooks encapsulate reusable client-side stateful behavior.
- Keep server-only code out of client component bundles.
- Avoid turning every component into a client component.

## 5. Java Language Rules

- Follow modern Java conventions supported by the project's configured JDK.
- Use clear, domain-specific names and conventional package naming.
- Prefer immutability where practical.
- Use records for suitable immutable data carriers, such as simple DTOs, when compatible with project conventions.
- Use `var` only when the inferred type remains obvious.
- Prefer `java.time` types (`Instant`, `LocalDate`, `OffsetDateTime`, etc.) over legacy date APIs.
- Use `BigDecimal` for money and exact decimal calculations; define scale and rounding deliberately.
- Use enums for a closed set of domain states, not as a substitute for configurable data.
- Use try-with-resources for closeable resources.
- Avoid broad `catch (Exception)` unless it is an intentional boundary with appropriate handling.
- Do not use exceptions for ordinary control flow.
- Avoid mutable static state and shared non-thread-safe objects.
- Use streams and lambdas when they improve clarity; prefer straightforward loops when they are easier to understand.
- Do not expose implementation details through `toString()` or logs, especially secrets and personal data.

## 6. Spring Boot Backend Rules

### 6.1 Dependency injection and configuration

- Prefer constructor injection; avoid field injection.
- Use Spring Boot auto-configuration unless there is a concrete reason to override it.
- Keep configuration externalized using typed `@ConfigurationProperties` where appropriate.
- Validate required configuration at startup.
- Never hardcode secrets, credentials, hostnames, or environment-specific URLs.
- Keep profiles and environment-specific settings explicit (`application-local.yml`, environment variables, deployment configuration).
- Do not commit real `.env` files, credentials, private keys, or production configuration exports.

### 6.2 Controllers and REST endpoints

- Use Spring MVC for conventional REST APIs unless the project intentionally uses another stack.
- Keep controllers thin; delegate use cases to services.
- Use the correct HTTP method and status code.
- Use resource-oriented, consistent endpoint naming and the existing API versioning strategy.
- Use `ResponseEntity` when explicit status or headers are needed; do not wrap every response without a project reason.
- Use `201 Created` for successful resource creation where appropriate, including a `Location` header when useful.
- Use `204 No Content` when an operation intentionally returns no response body.
- Do not return persistence entities directly.
- Do not expose internal exception messages, SQL, stack traces, or infrastructure details.
- Avoid inconsistent response envelopes. Follow the existing API contract.

### 6.3 Services and transactions

- Put use-case orchestration and business rules in the appropriate service/domain layer.
- Use `@Transactional` at a deliberate service boundary for operations that must succeed or fail together.
- Use `readOnly = true` for read-only transactions when it is beneficial and supported by the persistence setup.
- Understand transaction propagation and rollback behavior before changing annotations.
- Do not perform slow external network calls while holding database locks or long-running transactions unless required.
- Handle concurrency explicitly for inventory, balances, reservations, counters, and other critical state.
- Use optimistic locking (`@Version`), pessimistic locking, atomic updates, or another justified strategy where concurrent writes could cause lost updates.
- Do not assume `@Transactional` alone prevents race conditions.

### 6.4 Persistence and Hibernate/JPA

- Use Spring Data JPA when it fits the existing persistence model.
- Keep entity relationships intentional; avoid automatically serializing bidirectional relationships.
- Do not expose entities as API DTOs.
- Choose fetch strategies deliberately. Avoid relying on `EAGER` relationships to solve query problems.
- Detect and prevent N+1 queries using fetch joins, entity graphs, projections, or carefully designed queries.
- Use pagination for potentially large result sets.
- Use database constraints as a final integrity boundary.
- Avoid loading full entities when a projection or aggregate query is sufficient.
- Avoid Lombok `@Data` on JPA entities; generated `equals`, `hashCode`, and `toString` can cause relationship, lazy-loading, and recursion problems.
- Be deliberate with cascade and orphan-removal settings.
- Do not use `ddl-auto=update` as a production schema migration strategy.
- Use Flyway or the migration tool already adopted by the repository.
- Never edit an already-applied migration in a shared environment; add a new migration.
- Preserve existing data and migration history.

### 6.5 Validation and errors

- Validate request DTOs with Jakarta Bean Validation (`@NotNull`, `@NotBlank`, `@Size`, `@Positive`, and appropriate custom constraints).
- Trigger validation at the API boundary with `@Valid` or the appropriate validation mechanism.
- Enforce business invariants in the service/domain layer even when DTO validation exists.
- Centralize API exception mapping using `@RestControllerAdvice`.
- Return a stable, documented error shape; use `ProblemDetail` when compatible with the project's API conventions.
- Distinguish validation, not-found, conflict, unauthorized, forbidden, and unexpected server errors.
- Do not return `200 OK` for failed operations.
- Do not leak stack traces or sensitive diagnostic information to clients.

### 6.6 Security

- Use Spring Security when authentication or authorization is required.
- Enforce authorization on the backend for every protected operation and resource.
- Apply least privilege and deny by default where practical.
- Hash passwords with an appropriate adaptive password-hashing algorithm; never encrypt passwords for later recovery or store plaintext.
- Keep secrets in a secrets manager or protected environment configuration.
- Validate JWT signature, issuer, audience, expiry, and allowed algorithms according to the identity architecture.
- Do not trust user IDs, tenant IDs, roles, prices, ownership, or permissions supplied by the browser.
- Prevent insecure direct object reference (IDOR) by checking resource ownership/tenant scope on the server.
- Configure CORS with explicit trusted origins; do not use wildcard origins with credentialed requests.
- Understand CSRF requirements before disabling CSRF. Cookie-based authentication generally requires CSRF protection.
- Use HTTPS in deployed environments.
- Avoid logging tokens, passwords, session identifiers, or sensitive personal data.
- Do not weaken or disable security controls merely to make a request succeed.

## 7. Database and Data Integrity

- Use relational modeling with appropriate primary keys, foreign keys, unique constraints, check constraints, and indexes.
- Add indexes based on query patterns and measured plans, not speculation alone.
- Keep columns nullable only when the domain allows missing values.
- Use parameterized queries; never concatenate untrusted input into SQL.
- Use database transactions for related writes.
- Define deletion behavior explicitly (restrict, cascade, soft delete) and preserve audit requirements.
- Store timestamps consistently, preferably in UTC, and convert for display at the presentation boundary.
- Use decimal database types for monetary values.
- Consider tenant isolation in every query when the application is multi-tenant.
- Never run destructive commands, drop tables, truncate data, or reset a database without explicit authorization.
- Do not use production data in local tests unless it has been approved and safely anonymized.

## 8. Next.js and React Rules

### 8.1 Framework conventions

- Prefer the **App Router** for new Next.js development unless the repository uses the Pages Router.
- Follow the installed Next.js version's official documentation; do not assume APIs from another major version.
- Respect file-based conventions such as `page.tsx`, `layout.tsx`, `loading.tsx`, `error.tsx`, `not-found.tsx`, and route handlers.
- Use Server Components by default.
- Add `"use client"` only when a component needs browser APIs, event handlers, effects, or client-side state.
- Keep client component boundaries as small as practical.
- Do not use React effects to derive values that can be calculated during render.
- Use effects for synchronization with external systems, not as a default data-fetching or state-management mechanism.
- Use the Next.js navigation APIs (`Link`, `useRouter`, `usePathname`, `useSearchParams`) appropriately for the router in use.
- Do not access `window`, `document`, `localStorage`, or other browser-only APIs during server rendering.
- Do not use deprecated or undocumented framework APIs.

### 8.2 TypeScript

- Use TypeScript for application code unless the repository explicitly uses JavaScript.
- Keep `strict` mode enabled where feasible; do not silence type errors with broad `any`.
- Prefer `unknown` for untrusted values and narrow the type before use.
- Define explicit types for API contracts, component props, and important domain models.
- Avoid duplicating backend DTO definitions manually across many files; use a generated or shared contract approach when it is practical and reliable.
- Do not assume TypeScript types validate runtime data. Validate untrusted API responses and external input at runtime where correctness or security requires it.
- Avoid unsafe type assertions (`as`) unless the value has been verified.
- Use discriminated unions for finite UI and API states.
- Handle nullable and optional values explicitly.
- Do not use non-null assertions (`!`) to hide uncertain state.

### 8.3 Components and state

- Keep components focused and reasonably small.
- Separate reusable UI from feature-specific behavior.
- Use semantic HTML and accessible controls.
- Use controlled inputs when the UI needs to reflect and manage the current value; avoid unnecessary state duplication.
- Keep state as close as possible to the components that need it.
- Use context or a state library only when state genuinely spans component boundaries.
- Do not introduce a state-management library for simple local state.
- Use stable keys for rendered lists; do not use array indexes as keys when items can be reordered, inserted, or deleted.
- Keep forms accessible with labels, helpful validation messages, keyboard support, and clear submission states.
- Prevent duplicate submissions and communicate pending, success, empty, and error states.
- Do not use clickable non-semantic elements when a button or link is appropriate.

### 8.4 Data fetching and rendering

- Choose server-side or client-side data fetching intentionally.
- Prefer Server Components for data that can be fetched securely on the server and does not require browser interaction.
- Use client-side fetching for interactive or frequently refreshed data when appropriate.
- Do not expose private backend credentials or server-only environment variables to the browser.
- Use `NEXT_PUBLIC_` only for values that are safe to expose publicly.
- Understand the caching and revalidation behavior of the installed Next.js version. Do not assume that every fetch is cached or uncached.
- Set cache, revalidation, and dynamic-rendering behavior deliberately for user-specific or frequently changing data.
- Never cache private, tenant-specific, or user-specific responses in a way that can leak data across users.
- Handle loading, empty, error, stale, and retry states.
- Avoid fetching the same data repeatedly in nested components when it can be shared or deduplicated safely.
- Do not put secrets in URLs or query strings.

### 8.5 Styling, assets, and accessibility

- Follow the existing styling system (Tailwind CSS, CSS Modules, or another established approach).
- Avoid mixing styling systems without a clear reason.
- Prefer responsive layouts and mobile-first behavior.
- Use `next/image` for optimized local or remote images when appropriate; configure allowed remote image sources narrowly.
- Use `next/font` or the project's established font-loading strategy.
- Provide meaningful alternative text for informative images; use empty alt text for decorative images.
- Maintain keyboard navigation, visible focus, sufficient contrast, semantic landmarks, and accessible form errors.
- Do not rely on color alone to communicate status.
- Respect reduced-motion preferences.

### 8.6 Metadata and route behavior

- Use the Metadata API for page titles, descriptions, Open Graph, and other metadata.
- Keep metadata accurate and avoid leaking private information into public metadata.
- Use route handlers only when a Next.js server endpoint is actually needed; do not duplicate the Spring Boot API without a clear BFF/proxy requirement.
- Use `redirect`, `notFound`, and route error boundaries intentionally.
- Protect private pages in the UI for user experience, but always enforce access control in the backend.

## 9. Frontend–Backend API Integration

- Treat the Spring Boot API contract as the source of truth for business operations and authorization.
- Centralize API base URLs, headers, serialization, and error handling in a typed API client.
- Do not scatter raw `fetch` calls and endpoint strings throughout feature components.
- Keep request and response types aligned with the OpenAPI contract.
- Prefer generating TypeScript API types/clients from the OpenAPI specification when the project can maintain that workflow.
- Do not hand-edit generated files; change the source contract or generator configuration instead.
- Normalize API errors into a predictable frontend error model.
- Handle non-2xx responses explicitly; `fetch` does not reject solely because the server returned an HTTP error status.
- Handle network failures, timeouts, aborts, and malformed responses.
- Use `AbortController` where requests may become obsolete, such as changing filters or leaving a page.
- Encode query parameters safely with `URLSearchParams`.
- Keep pagination, sorting, and filtering parameters consistent with backend definitions.
- Do not trust client-calculated totals, prices, inventory quantities, roles, or permissions.
- Avoid storing access tokens in `localStorage` unless the security architecture explicitly accepts the XSS exposure. Prefer a properly designed secure, HttpOnly, SameSite cookie/session architecture where suitable.
- If a Next.js route handler or server action proxies backend requests, keep credentials server-side and validate the caller's authorization.
- Configure CORS and cookie behavior deliberately across local, staging, and production environments.

## 10. API Design and OpenAPI Documentation

- Use OpenAPI 3.x as the API contract for REST endpoints.
- Use Springdoc OpenAPI or the documentation tool already selected by the project.
- Document every externally accessible endpoint, including authentication requirements.
- Add meaningful tags, summaries, descriptions, parameter definitions, request/response schemas, examples, and error responses.
- Document validation constraints, pagination, sorting, filtering, and versioning.
- Keep the OpenAPI specification consistent with actual implementation.
- Do not document planned or unimplemented behavior as available functionality.
- Do not expose credentials, internal hostnames, infrastructure secrets, or sensitive schema details.
- Validate the generated OpenAPI document and, where applicable, use it to generate or verify frontend types.
- Keep Swagger UI enabled in development; restrict access or disable it in production according to deployment policy.

## 11. Authentication, Authorization, and User Experience

- Treat authentication (who the user is) and authorization (what the user may do) as separate concerns.
- Enforce permissions on every backend operation, not only in route middleware or hidden UI controls.
- Handle expired sessions and unauthorized responses consistently.
- Do not redirect API requests to an HTML login page when a JSON error response is expected.
- Avoid leaking whether sensitive accounts or records exist.
- Ensure tenant, organization, and ownership boundaries are checked server-side.
- Show clear, actionable user-facing errors without exposing internal details.
- Preserve user input when safe to do so after validation or network failures.
- Confirm destructive actions and provide recovery paths where practical.

## 12. Error Handling, Observability, and Logging

### Backend
- Use structured logs and appropriate levels (`TRACE`, `DEBUG`, `INFO`, `WARN`, `ERROR`).
- Include a correlation/trace identifier where supported.
- Log enough context to diagnose failures, but never log secrets, passwords, tokens, or unnecessary personal data.
- Do not swallow exceptions or use empty catch blocks.
- Preserve the original cause when wrapping exceptions.
- Expose stable error codes/messages to clients, not stack traces.
- Use health and readiness checks appropriately; do not expose sensitive operational details publicly.

### Frontend
- Handle expected failures at the feature boundary and unexpected failures through error boundaries.
- Show actionable messages and a retry option when retry is safe.
- Avoid swallowing rejected promises.
- Do not display raw stack traces, server internals, or secret-bearing URLs.
- Keep diagnostic logging out of production UI and avoid logging personal data.

## 13. Testing and Quality Assurance

### Backend tests
- Unit-test business rules and service behavior.
- Use Spring Boot integration tests for framework wiring and API behavior.
- Test persistence behavior against the database engine used in production when database-specific behavior matters.
- Use Testcontainers when it materially improves confidence in database integration tests.
- Test validation, authorization, transactions, concurrency-sensitive operations, and error mapping.
- Keep tests deterministic and isolated; do not depend on shared production services or real user accounts.
- Use mocks at external boundaries, not as a substitute for all integration testing.

### Frontend tests
- Unit-test utilities, hooks, and focused component behavior.
- Test user-visible interactions, validation, loading, empty, and error states.
- Use integration or browser-level tests for important user journeys.
- Mock backend calls at a clear boundary and include contract-focused tests where useful.
- Test keyboard interaction and accessibility for critical workflows.
- Avoid tests that assert implementation details instead of behavior.

### Required verification
- Run the relevant backend tests and build using the repository's wrapper (`./mvnw` or `./gradlew`) where available.
- Run frontend linting, type checking, tests, and production build using the repository's package manager.
- Run formatting or static analysis when configured.
- Report the exact commands run and whether they passed, failed, or were not run.
- Never claim tests or builds passed unless they were actually executed.
- Do not delete or weaken tests just to obtain a green build.

## 14. Performance and Scalability

- Optimize based on measured bottlenecks and real requirements.
- Use pagination for large collections and avoid unbounded API responses.
- Select only required database columns and relationships.
- Inspect slow queries and query plans before adding speculative indexes.
- Avoid N+1 queries and repeated API requests.
- Use caching only with a clear invalidation and privacy strategy.
- Do not cache user-specific or tenant-specific data across security boundaries.
- Keep client JavaScript bundles small; avoid unnecessary client components and heavy dependencies.
- Use image and font optimization where appropriate.
- Consider concurrency, transaction isolation, and idempotency for critical operations.
- Use background jobs or queues for genuinely long-running work rather than holding HTTP requests open indefinitely.

## 15. Configuration, Environments, and Deployment

- Separate local, test, staging, and production configuration.
- Provide safe example configuration files with placeholders, never real secrets.
- Validate required environment variables and configuration at startup or build time.
- Keep backend secrets server-side; never prefix secrets with `NEXT_PUBLIC_`.
- Ensure production builds do not depend on local-only files or developer machine state.
- Use health/readiness checks and graceful shutdown where supported.
- Apply database migrations as a controlled deployment step.
- Do not run destructive migrations automatically without review and an approved recovery plan.
- Keep container images minimal and run processes as non-root where practical.
- Pin runtime and dependency versions through the repository's supported version files and lockfiles.
- Document required environment variables and deployment assumptions.

## 16. Code Modification and Dependency Rules

- Modify only files relevant to the task.
- Avoid unrelated refactoring and formatting churn.
- Preserve existing naming, formatting, and architectural conventions.
- Do not overwrite existing implementations without understanding their purpose.
- Do not add dependencies when built-in platform or existing project functionality is sufficient.
- Explain why a new dependency is needed and verify maintenance, license, security, and compatibility.
- Do not introduce placeholder production implementations or leave unfinished TODOs unless requested.
- Do not silently change API contracts, database schemas, authentication behavior, or user-visible workflows.
- Update tests, documentation, and generated API clients when contracts change.

## 17. Git and Version Control

- Inspect `git status` and the diff before editing and before finishing.
- Preserve all pre-existing user changes.
- Do not reset, clean, checkout over, rebase, force-push, or discard changes without explicit authorization.
- Do not commit or push unless requested.
- Do not include build artifacts, local environment files, secrets, logs, or generated files unless the repository explicitly tracks them.
- Keep changes focused and logically organized.

## 18. AI Agent Workflow

For each task:

1. **Understand:** Restate the intended outcome internally and inspect relevant implementation.
2. **Plan:** Identify the smallest safe implementation and affected layers.
3. **Verify assumptions:** Check actual versions, APIs, data contracts, and existing patterns.
4. **Implement:** Make focused changes that satisfy the complete requirement.
5. **Review:** Inspect the diff for regressions, security issues, accidental scope expansion, and missing tests.
6. **Verify:** Run relevant tests, lint, type checks, and builds.
7. **Report:** Clearly distinguish completed work from partial, blocked, or untested work.

Additional rules:

- Read official documentation for version-sensitive framework behavior.
- Do not guess that a class, file, dependency, route, or configuration exists.
- Do not use deprecated APIs when a supported alternative exists in the installed version.
- Do not change framework versions simply to use a feature without approval.
- If a requirement conflicts with the current architecture, explain the conflict and propose the smallest compatible approach.
- If a command cannot be run, say why and identify the verification still needed.
- Never fabricate terminal output, test results, citations, or implementation details.

## 19. Completion Checklist

Before declaring a task complete:

- [ ] The requested behavior is implemented end-to-end.
- [ ] Existing architecture and repository instructions are respected.
- [ ] Backend business rules and authorization are enforced server-side.
- [ ] Frontend states and interactions are accessible and handled.
- [ ] API contracts and generated clients/types are consistent.
- [ ] Input validation and error handling are implemented.
- [ ] Database integrity, migrations, and concurrency implications are considered.
- [ ] Security and privacy implications are reviewed.
- [ ] Relevant backend and frontend tests have been executed.
- [ ] Relevant lint, type-check, and build commands have been executed.
- [ ] No unrelated files or user changes were overwritten.
- [ ] No secrets or generated artifacts were accidentally added.
- [ ] Documentation is updated where behavior or contracts changed.
- [ ] Limitations and unverified areas are clearly reported.

## 20. Final Response Format

After completing a development task, report:

1. **Summary** — What changed and what user-visible behavior is delivered.
2. **Files Modified** — Relevant files added, changed, or removed.
3. **Technical Decisions** — Important design, data, API, or security choices.
4. **Verification** — Exact commands executed and their actual results.
5. **Limitations** — Incomplete, blocked, or untested areas.
6. **Next Steps** — Follow-up work that is genuinely required.

Use explicit status labels where helpful: **Completed**, **Partially completed**, **Not tested**, or **Blocked**. Do not describe planned work as implemented.

---

## Project-Specific Overrides

Add project-specific instructions below this line. Keep them factual and concise.

- **Backend location:** `backend/` (adjust to the repository)
- **Frontend location:** `frontend/` (adjust to the repository)
- **Backend build tool:** Maven or Gradle, as detected from the repository
- **Frontend package manager:** Use the existing lockfile
- **API base path/version:** Follow the implemented API contract
- **Database:** Follow the configured development and production database
- **Testing commands:** Use scripts and wrapper commands defined by the repository

If these values do not match the actual repository, inspect the repository and follow its real configuration rather than assuming the defaults.
