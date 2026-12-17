# Diagrams

All diagrams use [Mermaid](https://mermaid.js.org/) and render in GitHub, GitLab,
and VS Code with a Mermaid preview extension.

## Entity–relationship diagram

Schema created by Flyway `V1__init.sql` through `V4__notification_lifecycle.sql`
(init, product SKU uniqueness, demand forecast history, notification lifecycle).
Timestamps are `TIMESTAMP(6) WITH TIME ZONE` in UTC. `version` on `products` is
the JPA optimistic-lock counter.

```mermaid
erDiagram
    USERS {
        BIGINT id PK
        VARCHAR username UK "unique login name"
        VARCHAR password_hash "BCrypt hash"
        VARCHAR full_name
        VARCHAR role "ADMIN or STAFF (check)"
        BOOLEAN enabled "default TRUE"
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    CATEGORIES {
        BIGINT id PK
        VARCHAR name "unique case-insensitive index"
        VARCHAR description "nullable, max 255"
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    SUPPLIERS {
        BIGINT id PK
        VARCHAR name "unique case-insensitive index"
        VARCHAR contact_name "nullable"
        VARCHAR email "nullable"
        VARCHAR phone "nullable"
        VARCHAR address "nullable"
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    PRODUCTS {
        BIGINT id PK
        VARCHAR sku "unique case-insensitive index (V2)"
        VARCHAR name
        VARCHAR description "nullable, max 500"
        BIGINT category_id FK "required, RESTRICT"
        BIGINT supplier_id FK "nullable, RESTRICT"
        NUMERIC unit_price "12,2; check >= 0"
        INTEGER quantity_on_hand "default 0; check >= 0"
        INTEGER minimum_stock_level "default 0; check >= 0"
        BIGINT version "optimistic lock, default 0"
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }

    STOCK_TRANSACTIONS {
        BIGINT id PK
        BIGINT product_id FK "required"
        VARCHAR type "STOCK_IN, STOCK_OUT, ADJUSTMENT"
        INTEGER quantity "signed for adjustments; check <> 0"
        INTEGER previous_quantity "check >= 0"
        INTEGER new_quantity "check >= 0"
        VARCHAR note "nullable, max 255"
        BIGINT performed_by FK "nullable -> users.id"
        TIMESTAMPTZ created_at "indexed with product_id; indexed alone"
    }

    NOTIFICATIONS {
        BIGINT id PK
        BIGINT product_id FK "ON DELETE CASCADE"
        VARCHAR type "LOW_STOCK only (check)"
        VARCHAR status "UNREAD, READ, or RESOLVED (check)"
        VARCHAR message "max 255"
        INTEGER quantity "stock on hand at alert time"
        INTEGER threshold "minimum stock level"
        TIMESTAMPTZ created_at
        TIMESTAMPTZ read_at "nullable"
        TIMESTAMPTZ resolved_at "nullable; set when stock recovers (V4)"
    }

    REPORT_JOBS {
        BIGINT id PK
        VARCHAR report_type "INVENTORY_SUMMARY, STOCK_MOVEMENTS, LOW_STOCK"
        VARCHAR status "PENDING, PROCESSING, COMPLETED, FAILED"
        BIGINT requested_by FK "nullable -> users.id; ON DELETE SET NULL"
        VARCHAR file_name "nullable"
        TEXT content "nullable CSV payload"
        INTEGER row_count "nullable"
        VARCHAR error_message "nullable, generic client message"
        TIMESTAMPTZ created_at
        TIMESTAMPTZ started_at "nullable"
        TIMESTAMPTZ completed_at "nullable"
    }

    CATEGORIES ||--o{ PRODUCTS : "classifies"
    SUPPLIERS |o--o{ PRODUCTS : "supplies"
    PRODUCTS ||--o{ STOCK_TRANSACTIONS : "ledger entries"
    USERS |o--o{ STOCK_TRANSACTIONS : "records"
    PRODUCTS ||--o{ NOTIFICATIONS : "raises alerts for"
    USERS |o--o{ REPORT_JOBS : "requests"
```

### Index notes

| Table | Index / constraint | Purpose |
|---|---|---|
| `users` | unique `username` | Login lookup |
| `categories` | unique `ux_categories_name_lower` on `LOWER(name)` | Case-insensitive duplicate prevention |
| `suppliers` | unique `ux_suppliers_name_lower` on `LOWER(name)` | Case-insensitive duplicate prevention |
| `products` | unique `ux_products_sku` and `ux_products_sku_lower` on `LOWER(sku)` | SKU uniqueness (V2 adds the lower-case guard) |
| `products` | `ix_products_category`, `ix_products_supplier` | Filter joins |
| `products` | `ix_products_low_stock` on `(quantity_on_hand, minimum_stock_level)` | Low-stock queries |
| `stock_transactions` | `ix_stock_transactions_product_created` on `(product_id, created_at DESC)` | Product ledger newest first |
| `stock_transactions` | `ix_stock_transactions_created` on `(created_at DESC)` | Global ledger and recent activity |
| `notifications` | unique partial `ux_notifications_active_low_stock` on `(product_id)` where `type = 'LOW_STOCK' AND status = 'UNREAD'` | At most one unread alert per product |
| `notifications` | `ix_notifications_status_created` on `(status, created_at DESC)` | Notification status filters and unread count |
| `notifications` | `ix_notifications_product_status` on `(product_id, status)` (V4) | Active-alert lookup and resolution |
| `report_jobs` | `ix_report_jobs_requested` on `(requested_by, created_at DESC)` | Requester history ordering |

## Use-case diagram

```mermaid
flowchart LR
    admin(["Administrator<br/>(human actor)"])
    scheduler[["Scheduled stock monitor<br/>(system actor)"]]

    subgraph SYSTEM["Inventory Monitoring Dashboard"]
        direction TB
        UC01(["Sign in / sign out"])
        UC02(["Manage categories<br/>(create, edit, delete, search)"])
        UC03(["Manage suppliers<br/>(create, edit, delete, search)"])
        UC04(["Manage products<br/>(create, edit, delete, filter, search)"])
        UC05(["Record stock movement<br/>(stock in, stock out, adjustment)"])
        UC06(["Review stock ledger<br/>(filter by product / type)"])
        UC07(["View dashboard<br/>(KPIs, 7/14/30/90-day trend, category stock)"])
        UC08(["Review low-stock products"])
        UC09(["Monitor stock levels"])
        UC10(["View notifications<br/>(all / unread / read / resolved)"])
        UC11(["Mark alert read / mark all read"])
        UC12(["Request CSV report"])
        UC13(["Track report status"])
        UC14(["Download report CSV"])
    end

    admin --> UC01
    admin --> UC02
    admin --> UC03
    admin --> UC04
    admin --> UC05
    admin --> UC06
    admin --> UC07
    admin --> UC08
    admin --> UC10
    admin --> UC11
    admin --> UC12
    admin --> UC13
    admin --> UC14
    scheduler --> UC09

    UC04 -.->|"includes"| UC02
    UC04 -.->|"includes"| UC03
    UC05 -.->|"updates stock for"| UC04
    UC08 -.->|"links to"| UC05
    UC10 -.->|"links to"| UC06
    UC09 -.->|"raises alerts"| UC10
    UC13 -.->|"refreshes until done"| UC12
    UC14 -.->|"requires completed job"| UC13
```

Notes:

- The administrator can use every human use case only after signing in; the
  Next.js proxy and dashboard layout redirect unauthenticated visitors to
  `/login`, and Spring Security rejects API calls without a valid JWT.
- The scheduled monitor runs in the backend without a human actor and writes
  low-stock/out-of-stock alerts idempotently through the alert Strategy rules.
- Reports are generated asynchronously; tracking refreshes while a job is
  `PENDING` or `PROCESSING`, and download is available only for `COMPLETED`
  jobs.

## Sequence: asynchronous CSV report

```mermaid
sequenceDiagram
    actor Admin
    participant Browser as Browser (Reports page)
    participant Next as Next.js server<br/>(Server Action / route handler)
    participant API as ReportController
    participant Svc as ReportService
    participant Store as ReportJobStore
    participant Exec as Bounded executor<br/>(2 workers, queue 25)
    participant DB as PostgreSQL 18

    Admin->>Browser: Choose report type, submit
    Browser->>Next: Server Action (httpOnly session cookie)
    Next->>API: POST /api/reports + Bearer JWT
    API->>Svc: request(type, username)
    Svc->>Store: create(type, username)
    Store->>DB: INSERT report_jobs (PENDING)
    Svc->>Exec: dispatch(jobId) via CompletableFuture.runAsync
    alt Queue full
        Exec-->>Svc: RejectedExecutionException
        Svc->>Store: fail(jobId, queue-full message)
        Store->>DB: UPDATE status = FAILED
        API-->>Next: 429 problem+json
        Next-->>Browser: Action error message
    else Accepted
        API-->>Next: 202 ReportJobResponse
        Next-->>Browser: Action success + job id
        Exec->>Store: startProcessing(jobId)
        Store->>DB: UPDATE status = PROCESSING, started_at
        Store-->>Exec: ReportType
        Exec->>Exec: generator.generate()<br/>Strategy per type reads data, writes CSV
        Exec->>Store: complete(jobId, GeneratedReport)
        Store->>DB: UPDATE status = COMPLETED,<br/>content, row_count, file_name, completed_at
    end

    loop While any job is PENDING or PROCESSING
        Browser->>Next: refresh (GET /reports)
        Next->>API: GET /api/reports + Bearer JWT
        API-->>Next: page of report jobs
        Next-->>Browser: updated history
    end

    Admin->>Browser: Download CSV
    Browser->>Next: GET /reports/{id}/download
    Next->>API: GET /api/reports/{id}/download + Bearer JWT
    alt Completed job
        API-->>Next: 200 text/csv, attachment, no-store, nosniff
        Next-->>Browser: 200 CSV response
    else Pending, processing, or failed
        API-->>Next: 409 problem+json ("Report not ready")
        Next-->>Browser: 307 /reports?error=not-ready
    end
```
