# Simple Inventory Management System (SIMS) — Requirements Baseline & Scope Register

**Document type:** Approved Requirements Baseline  
**Project:** Simple Inventory Management System (SIMS)  
**Release scope:** MVP / Version 1.0  
**Target deployment context:** Single small store, office, or supply room  
**Date:** 2026-12-08  
**Status:** Approved Baseline — MVP v1.0  

---

## 1. Purpose and Operational Context

The Simple Inventory Management System (SIMS) is a web-based inventory management application designed for a **single small store, office, or supply room**. It replaces manual notebook or paper-based inventory tracking with centralized product records, validated stock-in and stock-out movement ledgers, low-stock and out-of-stock visibility, and basic inventory and transaction reports.

All functional, security, and operational decisions documented here constitute the approved MVP Version 1.0 baseline derived from the [End-to-End Implementation Plan](./implementation-plan.md) and the kickoff confirmations recorded in the Architecture Decision Records under [decisions/](./decisions/ADR-001-application-architecture.md).

---

## 2. Requirements Traceability Matrix

| ID | Proposal Requirement | Planned Implementation | Linked User Stories |
|---|---|---|---|
| `REQ-01` | Provide secure user login | Backend-managed cookie sessions (`HttpOnly`, `Secure` in staging/prod, `SameSite`), Argon2id password hashing, login rate limiting, protected routes, and controlled admin bootstrap | `US-AUTH-01`, `US-AUTH-02`, `US-AUTH-03`, `US-AUTH-04` |
| `REQ-02` | Display inventory information on a dashboard | Role-aware dashboard summary endpoint & UI cards (active products, total quantity on hand, low-stock count, out-of-stock count), attention list, and recent stock movements | `US-DASH-01`, `US-DASH-02`, `US-DASH-03`, `US-DASH-04` |
| `REQ-03` | Add, view, update, and delete product records | Searchable, filterable, paginated product list; create & edit forms (excluding direct quantity edits); product detail view; admin-only soft-delete archive preserving history | `US-PROD-01`, `US-PROD-02`, `US-PROD-03`, `US-PROD-04`, `US-PROD-05` |
| `REQ-04` | Record stock-in transactions | Stock-in form and endpoint creating an immutable ledger entry and incrementing `quantity_on_hand` atomically | `US-STOCK-01`, `US-STOCK-04`, `US-STOCK-05` |
| `REQ-05` | Record stock-out transactions | Stock-out form and endpoint validating `quantity <= quantity_on_hand` under row-level locking (`SELECT ... FOR UPDATE`), creating an immutable ledger entry and decrementing balance atomically | `US-STOCK-02`, `US-STOCK-03`, `US-STOCK-04`, `US-STOCK-05` |
| `REQ-06` | Identify low-stock products | Consistent classification across dashboard, products, low-stock page, and reports (`out_of_stock` when `0`, `low_stock` when `0 < qty <= minimum_stock_level`) | `US-LOW-01`, `US-LOW-02`, `US-PROD-05` |
| `REQ-07` | Generate basic inventory reports | Current active inventory report and date/product/type-filtered stock transaction report with stock-in and stock-out period totals (CSV export deferred from v1.0) | `US-REPORT-01`, `US-REPORT-02`, `US-REPORT-03` |
| `REQ-08` | Support administrator and inventory staff | Two roles (`ADMIN` and `INVENTORY_STAFF`) with role-aware navigation and mandatory server-side RBAC enforcement on all protected API operations | `US-AUTH-04`, `US-PROD-04` |
| `REQ-09` | Suitable for a small store, office, or supply room | Responsive desktop/tablet/mobile web UI, straightforward forms, accessible semantics, and clear status/error messaging | All stories |

---

## 3. User Stories Reference

### 3.1 Authentication (`US-AUTH`)
- **`US-AUTH-01`:** As an authorized user, I can sign in using my account credentials so that only approved users access inventory records.
- **`US-AUTH-02`:** As an authenticated user, I can sign out so that my session is ended immediately.
- **`US-AUTH-03`:** As a user, I receive a clear validation message when credentials are missing or incorrect without revealing whether a particular account exists.
- **`US-AUTH-04`:** As an administrator, I can deactivate an account so that a former or unauthorized user immediately loses access on their next request.

### 3.2 Dashboard (`US-DASH`)
- **`US-DASH-01`:** As an authorized user, I can view the total number of active products.
- **`US-DASH-02`:** As an authorized user, I can view a stock summary including total quantity on hand, low-stock count, and out-of-stock count.
- **`US-DASH-03`:** As an authorized user, I can view products needing attention and open their product details or stock-in workflow.
- **`US-DASH-04`:** As an authorized user, I can view recent stock movements to understand the latest inventory activity.

### 3.3 Product Management (`US-PROD`)
- **`US-PROD-01`:** As an authorized user, I can add a product with its required details (unique SKU, name, unit of measure, minimum stock level, and optional category/description).
- **`US-PROD-02`:** As an authorized user, I can browse, search, filter, sort, and open product records.
- **`US-PROD-03`:** As an authorized user, I can update product information and minimum stock level without directly overwriting `quantity_on_hand`.
- **`US-PROD-04`:** As an administrator, I can archive a zero-balance product that is no longer in use without erasing its stock history.
- **`US-PROD-05`:** As an authorized user, I can see whether each active product is in stock, low stock, or out of stock.

### 3.4 Stock Transactions (`US-STOCK`)
- **`US-STOCK-01`:** As an authorized user, I can record stock received so that the available quantity increases atomically.
- **`US-STOCK-02`:** As an authorized user, I can record stock released or removed so that the available quantity decreases atomically.
- **`US-STOCK-03`:** The system prevents a stock-out greater than the available quantity at commit time, including under concurrent requests.
- **`US-STOCK-04`:** Each movement records the product, quantity, movement type, `quantity_before`, `quantity_after`, timestamp, optional reference note, and authenticated actor.
- **`US-STOCK-05`:** As an authorized user, I can view previous stock movements to trace inventory changes.

### 3.5 Low-Stock Monitoring and Reports (`US-LOW`, `US-REPORT`)
- **`US-LOW-01`:** As an authorized user, I can view active products whose quantity is at or below their minimum stock level.
- **`US-LOW-02`:** As an authorized user, I can identify out-of-stock products separately from low-stock products.
- **`US-REPORT-01`:** As an authorized user, I can view the current quantity, unit, minimum stock level, and status for each active product.
- **`US-REPORT-02`:** As an authorized user, I can filter transaction history by date range, product, and movement type.
- **`US-REPORT-03`:** As an authorized user, I can see totals for stock-in and stock-out activity within the selected report period.

---

## 4. Approved Role & Permission Matrix

Two roles exist in MVP v1.0: **`ADMIN`** and **`INVENTORY_STAFF`**.

### 4.1 Route and Feature Permissions

| Capability / Route / API Resource | `ADMIN` | `INVENTORY_STAFF` | Notes |
|---|---|---|---|
| Public Login (`POST /api/v1/auth/login`) | Allowed | Allowed | Rate-limited; generic error on invalid credentials |
| Sign Out (`POST /api/v1/auth/logout`) | Allowed | Allowed | Revokes active server-side session |
| Own Profile & Password Change (`/profile`, `/api/v1/auth/me`, `/api/v1/auth/change-password`) | Allowed | Allowed | First-login `must_change_password` enforced when flagged |
| Dashboard (`/dashboard`, `GET /api/v1/dashboard/summary`) | Allowed | Allowed | Quick actions reflect role permissions |
| Browse / Search / View Products (`/products`, `GET /api/v1/products*`) | Allowed | Allowed | Active products default; archived filterable where authorized |
| Create Product (`POST /api/v1/products`) | Allowed | Allowed | Enforces unique trimmed SKU; initializes quantity to `0.00` |
| Update Product Master Data (`PATCH /api/v1/products/{id}`) | Allowed | Allowed | Cannot overwrite `quantity_on_hand` |
| Archive Product (`DELETE /api/v1/products/{id}`) | Allowed | **Denied (403)** | Soft delete (`is_active = false`); requires `quantity_on_hand == 0.00` |
| Record Stock In (`POST /api/v1/stock-transactions/in`) | Allowed | Allowed | Active products only; `quantity > 0` |
| Record Stock Out (`POST /api/v1/stock-transactions/out`) | Allowed | Allowed | Active products only; `0 < quantity <= quantity_on_hand` |
| View Stock Movement History (`GET /api/v1/stock-transactions`) | Allowed | Allowed | Immutable ledger; paginated and filterable |
| View Low Stock (`/low-stock`, `GET /api/v1/low-stock`) | Allowed | Allowed | Includes low-stock and out-of-stock active products |
| View Reports (`/reports`, `GET /api/v1/reports/*`) | Allowed | Allowed | Current inventory & filtered transaction reports (no CSV export in v1.0) |
| User Management (`/users`, `GET/POST/PATCH /api/v1/users*`) | Allowed | **Denied (403)** | Create staff accounts, assign/update roles, deactivate/reactivate |
| Audit History Review | Allowed | **Denied (403)** | Records sensitive admin actions (`USER_DEACTIVATED`, `PRODUCT_ARCHIVED`, etc.) |

### 4.2 Mandatory Server-Side Authorization Rules

1. **Backend authority:** Hiding UI links or buttons in React is purely for usability. FastAPI dependencies must enforce role permissions on every protected endpoint.
2. **Server-derived identity:** Never trust `user_id`, `role`, or `performed_by` from request bodies or headers; always derive actor identity from the authenticated server-side session.
3. **Self-escalation prevention:** Users cannot alter their own `role` or `is_active` status through payload manipulation.
4. **Immediate revocation:** Deactivating an account (`is_active = false`) revokes active sessions and blocks access on the very next request.
5. **No public admin signup:** Initial administrator provisioning is performed via a controlled one-time bootstrap mechanism, never via an open registration endpoint.

---

## 5. Approved Business Rules & Data Policies

| Domain | Approved Rule |
|---|---|
| **Product Identification** | Every product requires a non-empty, unique `sku` (trimmed and normalized consistently) and `name`, plus `unit` (required) and optional `category` and `description`. |
| **Quantity Precision** | All stock quantities (`quantity_on_hand`, `minimum_stock_level`, `quantity`, `quantity_before`, `quantity_after`) use exact decimal arithmetic (`NUMERIC(12,2)`, 2 decimal places). Floating-point types are prohibited. |
| **Quantity Boundaries** | `quantity_on_hand >= 0.00`, `minimum_stock_level >= 0.00`, and movement `quantity > 0.00`. Ordinary `PATCH /products/{id}` requests must reject or disallow direct `quantity_on_hand` edits. |
| **Opening Balances** | Initial quantities for newly created products start at `0.00`. Approved starting inventory is recorded via a documented opening-balance movement convention (e.g., `STOCK_IN` with explicit opening-balance reference note) so all stock is traceable in `stock_transactions`. |
| **Low-Stock Classification** | Evaluated over active products (`is_active = true`):<br>- **Out of stock:** `quantity_on_hand = 0.00`<br>- **Low stock:** `quantity_on_hand > 0.00 AND quantity_on_hand <= minimum_stock_level`<br>- **In stock:** `quantity_on_hand > minimum_stock_level` |
| **Product Archive Policy** | Soft delete (`is_active = false`) restricted to `ADMIN`. Archiving requires `quantity_on_hand == 0.00` so live stock is never hidden from dashboard totals or inventory reports. Archived products are excluded from default active product lists and stock-in/out selectors, while preserving all historical movement records. |
| **Transaction Immutability** | Posted `stock_transactions` rows are immutable. Mistakes are corrected by an administrator posting a new compensating `STOCK_IN` or `STOCK_OUT` movement with an explanatory `reference_note`, never by editing or deleting historical rows. |
| **Concurrency & Atomicity** | Every stock movement locks the target product row (`SELECT ... FOR UPDATE`), validates active status and available stock, writes the transaction ledger entry, and updates `products.quantity_on_hand` inside one atomic database transaction. |

---

## 6. Non-Functional Requirements

### 6.1 Security & Privacy
- Passwords hashed exclusively with **Argon2id**; plaintext passwords are never stored or logged.
- Server-side sessions persisted in `user_sessions` using cryptographic hashes of session tokens (never raw tokens in DB).
- Cookies configured with `HttpOnly`, `SameSite` (`Lax` or `Strict`), and `Secure` in staging/production over HTTPS.
- CSRF protection enforced on state-changing cookie-authenticated requests.
- Login endpoint rate-limited; responses use generic authentication failure messages to prevent account enumeration.
- All database access uses SQLAlchemy parameterized queries; outputs are safely escaped in React; CORS is restricted to approved frontend origins.
- Structured error payloads (`{ error: { code, message, details, request_id } }`) never expose stack traces, SQL queries, or secrets.

### 6.2 Reliability, Data Integrity & Performance
- Database constraints (`CHECK` on non-negative balances and positive movement quantities, `UNIQUE` indexes on normalized `sku` and `email`, `RESTRICT` foreign keys) back up application validation.
- All list endpoints (`products`, `stock-transactions`, `low-stock`, `reports`, `users`) enforce pagination with bounded `page_size` and allowlisted sort columns.
- Dashboard summaries use consolidated aggregate queries and indexed columns without N+1 queries.
- Health readiness endpoint verifies API and database availability without leaking sensitive metadata.

### 6.3 Accessibility & Usability
- Persistent visible `<label>` elements on all inputs (placeholders are never sole labels).
- Full keyboard navigation and visible focus rings across sidebar, dialogs, forms, and tables.
- Status indicators (In Stock, Low Stock, Out of Stock) combine text labels and icons with color—never color alone.
- Responsive layouts verified across desktop, tablet, and mobile viewports with collapsible navigation drawer.
- Submit buttons disabled during in-flight mutations to prevent duplicate submissions; clear loading, empty, inline validation, and retryable error states on every view.

### 6.4 Operational Readiness & Recovery
- Distinct `development`, `staging`, and `production` environments with isolated credentials managed via host secret stores.
- **Database engine parity:** Local development and automated tests run against PostgreSQL (via Docker Compose); SQLite is not used for testing.
- Managed PostgreSQL backups enabled in production with a documented restore procedure rehearsed in a non-production environment prior to launch.
- **Initial recovery targets:** **RPO = 24 hours**, **RTO = 4 hours**.

---

## 7. Scope Register

### 7.1 In-Scope MVP Features (Version 1.0)
- Authentication (`login`, `logout`, `me`, `change-password`, first-login password change, session revocation).
- Administrator user management (create staff, role assignment, deactivate/reactivate, audit trail).
- Role-aware dashboard (summary metrics, attention table, recent movements, role-appropriate quick actions).
- Product management (list, search, filter, sort, paginate, create, edit master data, detail view, admin-only zero-balance archive).
- Stock movement engine (atomic stock-in, atomic stock-out with overdraft prevention, immutable movement ledger with history search/filter).
- Low-stock & out-of-stock monitoring view.
- Basic inventory report and filtered transaction summary/detail report.

### 7.2 Implementation Safeguards (Required Supporting Controls)
- Centralized server-side RBAC enforcement.
- Row-level locking (`SELECT ... FOR UPDATE`) for concurrent stock movements.
- Immutable transaction ledger + `audit_logs` table for administrative/archive events.
- Soft-delete archiving instead of physical deletion of products with history.
- Automated test suite (unit, PostgreSQL integration, frontend component, E2E browser tests), CI pipeline, and non-production backup/restore verification.

### 7.3 Explicitly Excluded from Version 1.0
Per the source proposal's limitations and kickoff decisions, the following are **out of scope**:
- Online selling, customer storefronts, or shopping carts.
- Online payment processing or invoicing.
- Automatic purchasing from suppliers or automated purchase orders.
- AI, machine learning, demand forecasting, or predictive analytics.
- Barcode scanning, RFID, or specialized hardware integration.
- Automatic physical stock capture (all entries are manual).
- CSV / spreadsheet report export or bulk CSV product import (deferred beyond v1.0).
- Supplier management, sales orders, multi-branch/multi-warehouse transfers, accounting ledgers, and native mobile applications.

### 7.4 Change Control
Any request outside the approved MVP scope must be submitted as a written change request documenting problem statement, proposed behavior, data/security impact, delivery impact, and owner approval before implementation begins.

---

## 8. Resolved Kickoff Decisions (Appendix A Summary)

All previously open decisions from Appendix A of the [End-to-End Implementation Plan](./implementation-plan.md) are resolved and approved below:

| Decision Area | Approved Baseline | Status | Governing ADR |
|---|---|---|---|
| Frontend Stack | React + TypeScript + Vite + Tailwind CSS + Radix UI / shadcn/ui + Recharts (where useful) | **Approved** | [ADR-001](./decisions/ADR-001-application-architecture.md) |
| Backend Stack | Python + FastAPI + Pydantic + SQLAlchemy + Alembic | **Approved** | [ADR-001](./decisions/ADR-001-application-architecture.md) |
| Database & Test Parity | PostgreSQL everywhere; Docker Compose PostgreSQL with isolated test DB for local dev & CI (no SQLite) | **Approved** | [ADR-002](./decisions/ADR-002-database-and-data-model.md) |
| Product Identifier | Required unique `sku` (trimmed & normalized) | **Approved** | [ADR-002](./decisions/ADR-002-database-and-data-model.md) |
| Quantity Precision | Decimal `NUMERIC(12,2)` (2 decimal places) | **Approved** | [ADR-002](./decisions/ADR-002-database-and-data-model.md) |
| Opening Stock | Documented opening-balance movement convention | **Approved** | [ADR-002](./decisions/ADR-002-database-and-data-model.md) |
| Low-Stock Threshold | `0 < qty <= minimum_stock_level` (low stock); `qty == 0` (out of stock) | **Approved** | [ADR-002](./decisions/ADR-002-database-and-data-model.md) |
| Authentication | Backend-managed secure `HttpOnly` cookie sessions (`user_sessions`) + CSRF + Argon2id | **Approved** | [ADR-003](./decisions/ADR-003-authentication-and-authorization.md) |
| Staff Product Permissions | `INVENTORY_STAFF` can create & update products; `ADMIN` only for archive & user management | **Approved** | [ADR-003](./decisions/ADR-003-authentication-and-authorization.md) |
| Product Deletion | Admin-only soft-delete archive (`is_active = false`), requiring `quantity_on_hand == 0` | **Approved** | [ADR-004](./decisions/ADR-004-product-archive-policy.md) |
| Transaction Correction | Immutable ledger; corrections via new compensating movements with note | **Approved** | [ADR-002](./decisions/ADR-002-database-and-data-model.md) |
| Report Export | Basic inventory & transaction reports only; CSV export deferred from v1.0 | **Approved** | [ADR-001](./decisions/ADR-001-application-architecture.md) |
| Hosting & Recovery | Managed PostgreSQL + separate frontend/API hosts; RPO 24h / RTO 4h targets | **Approved** | [ADR-005](./decisions/ADR-005-hosting-and-deployment.md) |
