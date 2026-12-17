# AGENTS.md — Modern Next.js Development Standards

These instructions define the engineering standards for AI agents working in this repository. Follow the existing project conventions where they are sound; do not perform broad rewrites or introduce dependencies without a clear need.

## 1. Core principles

- Act as a senior frontend engineer.
- Prioritize correctness, security, accessibility, maintainability, performance, and a consistent user experience.
- Understand the existing architecture before changing code.
- Prefer simple, explicit solutions over unnecessary abstractions.
- Keep changes focused on the requested task; do not introduce unrelated features or refactors.
- Reuse existing dependencies and patterns before adding new ones.
- Do not assume a library, API endpoint, environment variable, or backend behavior exists. Inspect the repository and API contracts first.
- Do not hide errors, weaken validation, or bypass authorization to make a feature appear to work.

## 2. Framework and language

- Use the repository's installed Next.js and React versions; do not upgrade them unless explicitly requested.
- Prefer the Next.js App Router for new routes when the project uses it.
- Use TypeScript for application code.
- Keep TypeScript strictness enabled. Avoid `any`; use `unknown` and narrow it when the type is not known.
- Use React Server Components by default.
- Add `"use client"` only when a component needs state, effects, event handlers, browser APIs, or a client-only library.
- Keep client component boundaries as small as practical.
- Follow Next.js conventions for `page`, `layout`, `loading`, `error`, `not-found`, route handlers, metadata, and file naming.

## 3. Architecture and folder organization

Use a feature-oriented structure where it fits the existing repository. Do not move existing files solely to match this example.

```text
src/
├── app/                         # Routes, layouts, route-level states
│   ├── (auth)/
│   ├── (dashboard)/
│   ├── api/                      # Next.js route handlers, if needed
│   ├── layout.tsx
│   └── globals.css
├── components/
│   ├── ui/                       # Generic design-system primitives
│   ├── shared/                   # App-wide reusable components
│   └── layouts/
├── features/
│   └── users/
│       ├── components/           # Feature UI
│       ├── hooks/                # Feature hooks
│       ├── services/             # Feature API operations
│       ├── schemas/              # Zod schemas
│       ├── types/                # Feature types and DTOs
│       └── utils/                # Feature-only helpers
├── hooks/                        # Truly app-wide hooks
├── lib/
│   ├── api/                      # Shared API infrastructure
│   ├── auth/                     # Authentication helpers
│   ├── constants/
│   └── utils/
├── types/                        # Truly global types
└── config/
```

Rules:
- Organize by business capability (for example, shipments, invoices, users), not by backend controller structure.
- Keep feature-specific code inside its feature.
- Keep `components/ui` generic and free of business-specific API calls.
- Promote code to shared folders only when it is genuinely reused or clearly cross-cutting.
- Avoid circular imports and deep, fragile relative paths; use the project's configured aliases.
- Do not create empty folders or speculative layers.

## 4. Component standards

- Components should have one clear responsibility.
- Prefer composition and small components over large components with many boolean props.
- Keep rendering and presentation separate from data access and business rules.
- Use explicit prop interfaces or types.
- Prefer named exports for reusable components unless a framework convention requires a default export.
- Use stable keys when rendering lists.
- Avoid defining components inside other components unless there is a specific reason.
- Do not use `useEffect` to derive values that can be calculated during render.
- Do not use effects for event-driven operations; call the relevant function from the event handler.
- Avoid premature memoization (`useMemo`, `useCallback`, `memo`). Add it when profiling or a clear referential-stability requirement justifies it.
- Keep state as close as possible to the component that owns it. Lift state only when multiple components need it.
- Use semantic HTML and accessible controls.

## 5. UI and design system

- Inspect existing styles and design tokens before changing the visual system.
- Reuse the project's existing component library and design tokens.
- If the project uses Tailwind CSS and shadcn/ui, follow their existing conventions; do not create a second competing design system.
- Avoid hardcoded repeated colors, spacing, radii, shadows, and typography. Use existing CSS variables or tokens.
- Maintain consistent spacing, typography hierarchy, border radii, and interaction states.
- Build responsive layouts mobile-first and verify narrow, medium, and wide viewports.
- Provide visible focus states, hover states, disabled states, and appropriate active states.
- Use accessible labels, descriptions, and error messages for form controls.
- Ensure dialogs, menus, and interactive controls are keyboard accessible.
- Do not communicate status using color alone.
- Prefer skeletons for meaningful loading layouts, helpful empty states, and actionable error states.
- Avoid layout shifts; reserve image dimensions and use the framework image component where appropriate.
- Use `next/image` for images where its optimization is appropriate. Configure remote image hosts explicitly.
- Use `next/font` or the project's established font-loading approach.
- Do not use arbitrary decorative UI that conflicts with the established product design.

## 6. API communication

### 6.1 General rules

- Never put raw `fetch` calls or endpoint strings throughout UI components.
- Centralize transport concerns in a shared API layer and keep business-specific operations in feature services.
- Use the native Fetch API unless the repository already uses a suitable HTTP client or a concrete requirement justifies another dependency.
- Keep API request and response types near the feature that owns them.
- Treat TypeScript types as compile-time contracts only; validate untrusted responses at runtime when correctness or security requires it.
- Do not invent endpoints, payload fields, response shapes, status codes, or backend behavior. Inspect API documentation, existing callers, or backend contracts.
- Use URL and `URLSearchParams` APIs for query parameters; do not concatenate query strings unsafely.
- Encode path parameters safely.
- Serialize JSON request bodies explicitly and set `Content-Type` only when sending JSON.
- Support non-JSON and empty responses, including `204 No Content`.
- Handle non-success HTTP responses consistently. Do not assume `fetch` rejects on `4xx` or `5xx`.
- Preserve useful backend error details for application handling, but do not expose stack traces, secrets, or internal infrastructure details to end users.
- Support request cancellation with `AbortSignal` where appropriate.
- Apply reasonable timeouts where appropriate; clear timeout resources and preserve caller cancellation.
- Do not log access tokens, passwords, personal data, or sensitive request/response bodies.

### 6.2 Separate server and browser API clients

- Maintain separate server-side and browser-side API access when their authentication, base URL, or network requirements differ.
- Server-only modules must be marked with `import "server-only"` where supported and must never be imported into Client Components.
- Keep private backend URLs, credentials, and secrets in server-only environment variables.
- Only variables intentionally safe for browser exposure may use the `NEXT_PUBLIC_` prefix.
- Never place secrets in client bundles, source code, public runtime configuration, or logs.
- Do not assume a browser can reach an internal/private backend hostname.
- Do not forward all incoming headers or cookies to an upstream API. Forward only the specific headers required.
- Do not read server cookies or headers from a shared module that is also imported by the browser.

### 6.3 API layer responsibilities

The shared API layer should own:
- Base URL resolution.
- Safe header construction.
- Authentication integration appropriate to the runtime.
- Query parameter serialization.
- Request body serialization.
- Response parsing, including empty responses.
- Consistent HTTP error representation.
- Cancellation and timeout support where needed.

Feature services should own:
- Feature endpoint paths.
- Feature-specific request and response types.
- Feature operations such as `getUsers`, `getUserById`, `createUser`, and `updateUser`.

UI components should own:
- Displaying data.
- User interaction.
- Local presentation state.
- Calling a service or mutation abstraction through the appropriate data-fetching layer.

### 6.4 Example layering

```text
Page / Component
       |
       v
Feature hook or Server Component data loader
       |
       v
Feature service (users.service.ts)
       |
       v
Shared API client (server.ts or client.ts)
       |
       v
Backend REST API
```

Use this layering proportionately. Do not add a hook for every service method or wrap every simple operation in multiple redundant abstractions.

## 7. Data fetching and caching

- Fetch initial route data in Server Components when this improves security, performance, or user experience.
- Use client-side fetching when the UI needs interactive refetching, polling, infinite queries, optimistic updates, or client-managed cache.
- Use TanStack Query only if it is already part of the project or its capabilities solve a real requirement.
- Do not add TanStack Query merely to fetch a small amount of static page data.
- Define stable, structured query keys. Include all variables that affect the result.
- Invalidate or update relevant queries after mutations.
- Handle loading, error, empty, and success states.
- Avoid duplicate requests and uncontrolled refetch loops.
- Understand the installed Next.js version's caching and revalidation defaults; specify cache behavior intentionally rather than relying on assumptions.
- Do not cache user-specific or authorization-dependent data in a shared cache unless the cache is correctly isolated.
- Use pagination, filtering, and sorting at the API when datasets can grow.
- Do not fetch large collections and filter them only in the browser without a justified reason.

## 8. Authentication and authorization

- Follow the repository's established authentication architecture and backend contract.
- Prefer secure, `HttpOnly`, `Secure`, appropriately `SameSite` cookies for session credentials when compatible with the system.
- Never store sensitive session tokens in `localStorage` or `sessionStorage`.
- Never treat hidden UI, disabled buttons, route middleware, or client-side role checks as authorization.
- Enforce authorization on the backend for every protected operation.
- Perform server-side session and permission checks before rendering sensitive data where appropriate.
- Do not trust user IDs, tenant IDs, roles, claims, or permissions supplied by the browser.
- For multi-tenant applications, derive tenant context from trusted authenticated server-side context and ensure requests cannot cross tenant boundaries.
- Handle expired sessions and unauthorized responses consistently without infinite redirect or refresh loops.
- Protect state-changing cookie-authenticated requests against CSRF according to the authentication architecture.
- Do not implement token refresh or authentication flows without understanding the backend contract.

## 9. Forms and validation

- Use the existing form library. If none exists and forms are complex, prefer React Hook Form with Zod.
- Define schemas close to the feature that owns the form.
- Infer TypeScript types from schemas where practical.
- Validate on the client for usability and always validate on the server/backend for security.
- Show field-level errors and a clear form-level error when submission fails.
- Prevent duplicate submissions while a request is pending.
- Preserve user input when safe and useful after recoverable errors.
- Use correct input types, labels, autocomplete attributes, and accessible descriptions.
- Do not trust client-side validation as a security boundary.

## 10. State management

- Use React state for local UI state.
- Use URL search parameters for shareable state such as pagination, filters, sorting, and selected tabs when appropriate.
- Use the server as the source of truth for persisted business data.
- Use TanStack Query or the existing data layer for remote server state when needed.
- Add Zustand or another global state library only when state genuinely needs to be shared across distant components or routes.
- Do not duplicate server state in a global store without a clear synchronization strategy.
- Avoid storing derived values that can be calculated from existing state.

## 11. Naming and code conventions

| Item | Convention | Example |
|---|---|---|
| React components | PascalCase | `UserTable.tsx` |
| Hooks | camelCase with `use` | `useUsers.ts` |
| Services | Feature + `.service` | `users.service.ts` |
| Schemas | Feature + `.schema` | `user.schema.ts` |
| Types | Descriptive PascalCase | `UserDto`, `CreateUserRequest` |
| Constants | UPPER_SNAKE_CASE | `DEFAULT_PAGE_SIZE` |
| Functions | camelCase | `getUserById` |
| Folders | kebab-case | `user-management/` |

Additional rules:
- Use descriptive names; avoid unclear abbreviations.
- Use `type` or `interface` consistently with the repository's conventions.
- Use `import type` for type-only imports.
- Avoid default exports except where Next.js route conventions require them or the project has an established convention.
- Avoid barrel files that create circular dependencies or unnecessarily expand client bundles.
- Keep functions small and focused.
- Remove dead code and unused imports introduced by your change.

## 12. Error handling and observability

- Use a consistent typed error model at the API boundary.
- Distinguish validation, authentication, authorization, not-found, conflict, rate-limit, network, timeout, and unexpected errors where relevant.
- Use Next.js `error.tsx` boundaries for route-level unexpected errors where appropriate.
- Show user-friendly messages; never display raw exception details.
- Preserve diagnostic context in server logs without including secrets or sensitive personal data.
- Do not silently swallow exceptions.
- Do not use `console.log` as a substitute for production observability.
- Avoid duplicate notifications for the same failure.
- Retry only safe, transient operations and use bounded retry policies. Do not blindly retry non-idempotent mutations.

## 13. Security

- Treat all browser input, query parameters, uploaded files, and API responses as untrusted.
- Validate inputs at trust boundaries.
- Prevent XSS: avoid unsafe HTML rendering; if `dangerouslySetInnerHTML` is unavoidable, sanitize with a trusted approach.
- Do not build SQL, shell commands, or other executable statements from untrusted input in frontend or backend integrations.
- Keep secrets server-side and out of source control.
- Do not disable TLS verification or weaken security headers to resolve development issues.
- Use a restrictive Content Security Policy and appropriate security headers where the application requires them.
- Validate upload type, size, and authorization on the server; client-side checks are only for UX.
- Do not expose internal API URLs, infrastructure details, or sensitive backend error messages unnecessarily.
- Review dependencies and avoid unmaintained or unnecessary packages.
- Do not add authentication bypasses, permissive CORS, or hardcoded credentials.

## 14. Accessibility

- Use semantic elements (`button`, `a`, `nav`, `main`, `form`, headings) appropriately.
- Every form field must have an accessible name.
- Ensure keyboard access and visible focus indicators.
- Use correct dialog, menu, and disclosure semantics.
- Provide useful alternative text for meaningful images; use empty alt text for decorative images.
- Maintain adequate text and control contrast.
- Announce asynchronous validation and status updates accessibly where needed.
- Respect reduced-motion preferences.
- Do not use clickable `div` elements when a button or link is appropriate.

## 15. Performance

- Keep client JavaScript small; prefer Server Components for non-interactive UI.
- Use dynamic imports for genuinely large client-only features.
- Use `next/image` and appropriate image sizing.
- Avoid unnecessary dependencies and duplicate packages.
- Avoid unnecessary re-renders and effects.
- Use pagination or virtualization for large tables and lists.
- Avoid waterfalls by parallelizing independent server-side requests when safe.
- Do not use `Promise.all` when one operation depends on another.
- Set cache and revalidation policies deliberately.
- Measure before applying complex optimization.
- Avoid premature memoization and custom caching layers.

## 16. Testing

Use the testing tools already configured in the repository. Do not add a new testing framework without a reason.

- Unit test pure utilities, validation schemas, and business rules.
- Test components for user-visible behavior, not implementation details.
- Test API service behavior for success, failure, empty responses, and malformed data where relevant.
- Test authentication and authorization-sensitive flows.
- Add end-to-end tests for critical user journeys when Playwright or an equivalent tool is configured.
- Include regression tests for bugs being fixed.
- Do not remove or weaken tests merely to make a change pass.

## 17. Environment and configuration

- Inspect `.env.example`, project configuration, and existing environment variable usage before adding configuration.
- Never commit `.env` files containing secrets.
- Add new required variables to the example environment file using safe placeholder values.
- Validate required server environment variables at startup or at the point of use.
- Keep server-only and public environment variables clearly separated.
- Do not assume environment variables are available at build time and runtime in the same way across deployment platforms.

## 18. Dependency management

- Inspect `package.json` and the lockfile before adding packages.
- Prefer installed dependencies and native platform features.
- Add a dependency only when it provides meaningful value over a small, maintainable implementation.
- Use the package manager already established by the lockfile.
- Do not mix npm, pnpm, Yarn, or Bun lockfiles.
- Do not upgrade unrelated packages.
- Consider bundle size, maintenance status, security, and compatibility before adding a dependency.

## 19. AI agent workflow

For every task, follow this workflow:

1. **Inspect**: Read relevant files, package scripts, configuration, existing patterns, and API contracts.
2. **Plan**: Identify the smallest coherent change and the files likely to be affected.
3. **Implement**: Follow the existing architecture and standards in this document.
4. **Validate**: Run the most relevant lint, type-check, tests, and build commands available in the repository.
5. **Review**: Inspect the diff for regressions, security issues, unused code, accidental formatting churn, and unrelated changes.
6. **Report**: Summarize what changed, important implementation decisions, checks run, and any checks that could not be run.

Additional agent rules:
- Do not claim a command or test passed unless it was actually executed successfully.
- If a check fails, determine whether it was caused by the change; report unresolved failures clearly.
- Do not overwrite user changes or revert unrelated work.
- Do not run destructive commands, migrations, deployments, or production operations without explicit authorization.
- Ask a concise clarification only when a missing requirement blocks a safe implementation; otherwise make a conservative assumption and state it.
- Do not fabricate API responses, test results, screenshots, or file paths.

## 20. Definition of done

Before considering a task complete, verify:

- [ ] The requested behavior is implemented and unrelated behavior is unchanged.
- [ ] The implementation follows existing project conventions and this guide.
- [ ] Components are appropriately split between Server and Client Components.
- [ ] API calls are centralized and typed; no credentials are exposed.
- [ ] Inputs are validated and authorization remains enforced by the backend.
- [ ] Loading, empty, success, and error states are handled where applicable.
- [ ] UI is responsive and accessible.
- [ ] No unnecessary dependencies, abstractions, or duplicated logic were added.
- [ ] Relevant lint, type-check, tests, and build checks were run.
- [ ] The final diff contains no unrelated changes or secrets.

## 21. Preferred implementation pattern

For a typical feature, prefer this separation:

```text
features/<feature>/
├── components/
│   ├── feature-list.tsx
│   └── feature-form.tsx
├── hooks/
│   └── use-feature-list.ts       # Only when client-side behavior needs a hook
├── services/
│   └── feature.service.ts
├── schemas/
│   └── feature.schema.ts
└── types/
    └── feature.types.ts
```

Keep route composition in `app/`, feature behavior in `features/`, generic UI in `components/ui/`, and shared infrastructure in `lib/`.

**Final rule:** Consistency with the existing codebase is more important than mechanically applying an example structure. Improve the architecture incrementally, with a clear reason for every abstraction and dependency.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
