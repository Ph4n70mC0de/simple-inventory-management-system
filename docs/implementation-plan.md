# Simple Inventory Management System
## End-to-End System Implementation Plan

**Document type:** Technical implementation plan  
**Project:** Simple Inventory Management System (SIMS)  
**Baseline release:** MVP / Version 1.0  
**Prepared:** 08 December 2026  
**Status:** Proposed plan — technical choices and assumptions are identified for confirmation before implementation

---

## 1. Executive Summary

The Simple Inventory Management System is a website-based application for a small store, office, or supply room. Its purpose is to replace manual notebook or paper-based inventory recording with organized digital product records, stock movement records, low-stock monitoring, and basic inventory reports.

The first release will implement the functions in the project proposal:

- Secure user login for authorized users.
- A dashboard showing product totals and stock summaries.
- Product creation, viewing, updating, and deletion.
- Stock-in transactions for products received or added.
- Stock-out transactions for products released or removed.
- Low-stock identification when a product reaches or falls below its configured minimum stock level.
- Basic inventory and transaction reports.

The application will have two initial roles: **Administrator** and **Inventory Staff**. The administrator manages user access and oversees product records. Inventory staff maintain product information and record stock-in/stock-out transactions.

This plan covers the complete delivery lifecycle: requirements, interface and experience design, architecture, database design, implementation, automated and manual testing, security, deployment, user acceptance, handover, and maintenance. It intentionally keeps the product within the proposal's limitations. It does not introduce online selling, shopping carts, payment processing, automatic supplier purchasing, AI or machine learning, barcode/RFID support, or special hardware.

## 2. Source Requirements and Scope Control

### 2.1 Requirements stated in the proposal

| ID | Proposal requirement | Planned implementation |
|---|---|---|
| REQ-01 | Provide secure user login | Authenticated login/logout and protected application routes |
| REQ-02 | Display inventory information on a dashboard | Summary cards, low-stock overview, and recent stock activity |
| REQ-03 | Add, view, update, and delete product records | Product list, search/filter, create form, edit form, and archive action |
| REQ-04 | Record stock-in transactions | Stock-in form and immutable movement record |
| REQ-05 | Record stock-out transactions | Stock-out form with available-quantity validation |
| REQ-06 | Identify low-stock products | Flag products at or below minimum stock level |
| REQ-07 | Generate basic inventory reports | Current stock summary and stock transaction report |
| REQ-08 | Support administrator and inventory staff | Role-based navigation and server-side authorization |
| REQ-09 | Be suitable for a small store, office, or supply room | Responsive website with straightforward workflows |

### 2.2 Problem statements addressed

The proposal identifies the following operational problems: manual product recording takes time; current quantities are difficult to check; records can be misplaced or entered incorrectly; low-stock items can be missed; and preparing summaries requires extra effort.

The system addresses these problems through a single product catalogue, validated stock movement forms, a live stock summary, low-stock status indicators, and database-backed reports.

### 2.3 Explicit exclusions

The following remain out of scope for Version 1.0 because the proposal lists them as limitations:

- Online selling, product storefronts, or shopping cart.
- Online payment processing.
- Automatic purchasing from suppliers or supplier-order automation.
- AI, machine learning, demand forecasting, or predictive analytics.
- Barcode scanning, RFID, or other special hardware.
- Automatic capture of physical stock data; users enter product and transaction details.

Supplier management, purchase orders, sales orders, multi-branch stock transfers, accounting, and mobile applications are also not part of the baseline unless formally approved as a later change.

### 2.4 Requirements versus implementation safeguards

A few controls in this plan are not additional business modules. They are safeguards needed to make the requested features dependable:

- Role and permission checks on every protected API operation.
- Transaction history that records who performed a stock movement and when.
- Atomic stock updates so simultaneous transactions cannot corrupt balances.
- Product archiving instead of destructive deletion when a product has movement history.
- Input validation, audit events for sensitive changes, backups, and deployment checks.

These controls preserve the proposal's simple feature set while protecting inventory data.

## 3. Goals, Success Measures, and Acceptance Criteria

### 3.1 Project goals

1. Centralize product and stock quantity records in one website.
2. Make stock-in and stock-out recording consistent and traceable.
3. Allow authorized users to identify available, low-stock, and out-of-stock products.
4. Provide basic reports without requiring manual consolidation of paper records.
5. Keep the user interface simple enough for routine use by a small store, office, or supply room.

### 3.2 MVP success measures

The project is ready for acceptance when:

- An authorized administrator and inventory staff account can sign in and sign out.
- An administrator can create, deactivate, and manage user access.
- Authorized users can create, find, view, update, and archive products.
- A valid stock-in adds the correct amount to the product balance and creates a transaction record.
- A valid stock-out subtracts the correct amount and creates a transaction record.
- A stock-out greater than available quantity is rejected without changing the balance.
- A product is flagged as low stock when `quantity_on_hand <= minimum_stock_level` and as out of stock when quantity is zero.
- Dashboard totals and reports agree with the stored product balances and transaction records.
- Users cannot access actions or records outside their role permissions.
- Critical workflows pass automated tests and user acceptance testing.
- The production site is available over HTTPS and has a verified backup/restore procedure.

### 3.3 Definition of Done

A feature is not considered complete merely because its screen exists. Each feature must include its UI, API validation, authorization, database behavior, success/error states, automated tests, documentation, and review. A pull request must pass the project's CI checks before it is merged.

## 4. Users, Roles, and Permissions

### 4.1 Administrator

The administrator is responsible for managing user access and overseeing product records.

**Permissions:**

- View the dashboard, products, stock transactions, low-stock list, and reports.
- Create, view, update, and archive products.
- Record stock-in and stock-out transactions.
- Create inventory staff accounts with a temporary initial password, require password change at first login, change assigned roles where permitted, and deactivate/reactivate accounts.
- Review transaction and audit history.

### 4.2 Inventory Staff

Inventory staff are responsible for maintaining product information and recording stock movement.

**Permissions:**

- View the dashboard and inventory information.
- Create, view, and update product records, subject to the final business decision on who may edit product master data.
- Record stock-in and stock-out transactions.
- View low-stock products and basic reports.
- View their own account/profile and sign out.

**Not permitted:**

- Create, deactivate, or change user roles.
- Access administrator-only account management.
- Change system-wide security settings.

> Permission decision to confirm before build: the proposal says the administrator oversees product records and inventory staff record products and stock movements. The baseline therefore allows inventory staff to add and update product details, while only administrators may archive products or manage users. Change this matrix if the project owner wants stricter product-master control.

### 4.3 Authorization rules

- The frontend may hide links a user cannot use, but this is only a usability measure.
- The backend must independently enforce the role permission for every protected request.
- A user who is deactivated must lose access on the next authenticated request/session validation.
- Users must not be able to change their own role by editing a request payload.
- The API must not trust a `user_id`, `role`, or `performed_by` supplied by the browser; these values come from the authenticated server-side identity.

## 5. Functional Requirements and User Stories

### 5.1 Authentication

- **US-AUTH-01:** As an authorized user, I can sign in using my account credentials so that only approved users access inventory records.
- **US-AUTH-02:** As an authenticated user, I can sign out so that my session is ended.
- **US-AUTH-03:** As a user, I receive a clear validation message when credentials are missing or incorrect without being told whether a particular account exists.
- **US-AUTH-04:** As an administrator, I can deactivate an account so that a former or unauthorized user can no longer access the system.

### 5.2 Dashboard

- **US-DASH-01:** As an authorized user, I can view the total number of active products.
- **US-DASH-02:** I can view a stock summary including low-stock and out-of-stock counts.
- **US-DASH-03:** I can view products that need attention and open their product details.
- **US-DASH-04:** I can view recent stock movements to understand the latest inventory activity.

### 5.3 Product management

- **US-PROD-01:** As an authorized user, I can add a product with its required details.
- **US-PROD-02:** I can browse, search, filter, and open product records.
- **US-PROD-03:** I can update product information and minimum stock level.
- **US-PROD-04:** An administrator can archive a product that is no longer in use without erasing its stock history.
- **US-PROD-05:** I can see whether a product is in stock, low stock, or out of stock.

### 5.4 Stock transactions

- **US-STOCK-01:** As inventory staff, I can record stock received so that the available quantity increases.
- **US-STOCK-02:** I can record stock released or removed so that the available quantity decreases.
- **US-STOCK-03:** The system prevents a stock-out greater than the available quantity.
- **US-STOCK-04:** Each movement records the product, quantity, movement type, date/time, and authenticated user.
- **US-STOCK-05:** I can view previous stock movements to trace changes.

### 5.5 Low-stock monitoring and reports

- **US-LOW-01:** I can view products whose quantity is at or below their minimum stock level.
- **US-LOW-02:** I can identify out-of-stock products separately.
- **US-REPORT-01:** I can view the current quantity for each active product.
- **US-REPORT-02:** I can filter transaction history by date range, product, and movement type.
- **US-REPORT-03:** I can see totals for stock-in and stock-out activity within the selected period.

## 6. Recommended Technology Stack

The proposal specifies a website and a database but does not prescribe frameworks, hosting providers, or programming languages. The following stack is a recommended baseline for implementation, not a source requirement.

| Layer | Recommended technology | Purpose |
|---|---|---|
| Frontend | React + TypeScript + Vite | Responsive single-page web application |
| UI styling | Tailwind CSS | Consistent layout, spacing, responsive behavior |
| UI components | Accessible component primitives such as shadcn/ui or Radix UI | Forms, dialogs, tables, menus, cards, and navigation |
| Charts | Recharts or equivalent lightweight chart library | Simple inventory and transaction summaries, only where useful |
| Backend | Python + FastAPI | REST API, validation, authentication, authorization, and business rules |
| API schemas | Pydantic | Request and response validation |
| ORM | SQLAlchemy | Database access and transaction management |
| Migrations | Alembic | Versioned database schema changes |
| Database | PostgreSQL | Relational product, user, and stock movement data |
| Database hosting | Supabase-hosted PostgreSQL or an equivalent managed PostgreSQL service | Managed production database and backups, subject to selected plan/settings |
| Frontend hosting | Vercel or equivalent static/web hosting | Frontend build and delivery |
| API hosting | Render, Railway, Fly.io, or equivalent application hosting | FastAPI runtime |
| Version control | Git + GitHub | Source history, pull requests, and collaboration |
| CI | GitHub Actions | Automated lint, test, and build gates |
| Testing | Pytest, Vitest, React Testing Library, and Playwright | Unit, integration, component, and browser end-to-end tests |

### 6.1 Architecture recommendation

Use a **modular monolith**: one React frontend, one FastAPI backend, and one PostgreSQL database. Organize code by business feature and layer. Do not introduce microservices, message queues, Redis, Kubernetes, or event streaming for this MVP; the stated scale and feature set do not justify the operational cost.

All inventory data access should pass through the backend API. Do not put database credentials in browser code. Keep authorization and stock rules on the server so they cannot be bypassed by manipulating the frontend.

### 6.2 Technical alternatives

- If a simpler deployment is more important than using a separate Python API, an all-in-one framework can be reconsidered before implementation.
- If Supabase Auth is selected instead of backend-managed sessions, the team must define JWT verification and Row Level Security (RLS) policies before any direct browser-to-database access is allowed. Do not mix two competing authentication systems.
- Choose one package manager, one formatter/linter per language, and one migration strategy at project kickoff. Record decisions in ADRs.

## 7. System Architecture

### 7.1 High-level architecture

```mermaid
flowchart TD
    U[Administrator / Inventory Staff] --> B[React + TypeScript Web App]
    B -->|HTTPS REST requests| API[FastAPI Backend]
    API --> AUTH[Authentication and RBAC]
    API --> SVC[Application Services]
    SVC --> DB[(PostgreSQL Database)]
    DB --> SVC
    SVC --> API
    API --> B
    B --> U
```

### 7.2 Backend layers

1. **API/router layer:** receives HTTP requests, validates path/query inputs, applies authentication dependencies, and returns consistent HTTP responses.
2. **Schema layer:** defines Pydantic request and response contracts.
3. **Service layer:** contains business rules such as stock-in, stock-out, low-stock calculation, product archiving, and report aggregation.
4. **Repository/data layer:** contains SQLAlchemy queries and persistence logic.
5. **Model layer:** defines relational entities, constraints, indexes, and relationships.
6. **Core layer:** configuration, session/authentication utilities, logging, exception handling, and shared dependencies.

Keep routes thin. Do not put stock arithmetic or authorization rules only in React components or route handlers.

### 7.3 Frontend feature organization

Organize the frontend around application layout and domain features:

- `app/` — router, app providers, route guards, and global error boundary.
- `components/` — reusable buttons, forms, dialogs, tables, badges, loading and empty states.
- `components/layout/` — sidebar, top bar, page container, responsive navigation.
- `features/auth/` — login form, session state, and logout.
- `features/dashboard/` — summary cards, attention list, recent activity.
- `features/products/` — product list, filters, detail, create/edit/archive forms.
- `features/stock/` — stock-in, stock-out, and movement history.
- `features/low-stock/` — low-stock list and status handling.
- `features/reports/` — report filters, tables, summary data, and optional CSV export.
- `features/users/` — administrator-only user management.
- `lib/` — typed API client, formatting, validation helpers, and shared utilities.

### 7.4 Deployment architecture

```mermaid
flowchart LR
    C[User Browser] -->|HTTPS| HOST[Frontend Hosting / CDN]
    HOST --> WEB[React Web App]
    WEB -->|HTTPS API| APP[FastAPI Application Host]
    APP -->|TLS database connection| PG[(Managed PostgreSQL)]
    APP --> LOG[Application Logs / Error Monitoring]
    PG --> BACKUP[Managed Backups + Restore Process]
```

Frontend and API may be deployed separately. Keep the API and database in compatible regions to reduce latency. Use distinct development, staging, and production environments and distinct secrets for each.

## 8. Information Architecture and Sidebar Dashboard Design

### 8.1 Main application shell

After login, the user lands on a dashboard with a persistent left sidebar on desktop and a collapsible drawer on smaller screens. The main content area displays the active page title, optional breadcrumb, primary action, and page content.

**Desktop layout:**

- Fixed or sticky left sidebar with application mark/name and navigation.
- Main workspace with top bar, page title, content area, and responsive grid.
- User profile/menu at the top or bottom of the sidebar.

**Mobile/tablet layout:**

- Sidebar becomes a drawer opened from a menu button.
- Main page uses a single-column layout when there is insufficient width.
- Tables support horizontal overflow or a mobile-friendly row/card representation.
- Forms use full-width fields and clear action buttons.

### 8.2 Sidebar navigation

| Group | Menu item | Route | Visibility |
|---|---|---|---|
| Main | Dashboard | `/dashboard` | Administrator, Inventory Staff |
| Inventory | Products | `/products` | Administrator, Inventory Staff |
| Inventory | Stock In | `/stock-in` | Administrator, Inventory Staff |
| Inventory | Stock Out | `/stock-out` | Administrator, Inventory Staff |
| Monitoring | Low Stock | `/low-stock` | Administrator, Inventory Staff |
| Monitoring | Reports | `/reports` | Administrator, Inventory Staff |
| Administration | User Management | `/users` | Administrator only |
| Account | My Profile | `/profile` | Authenticated users |
| Account | Sign Out | action | Authenticated users |

The administration group is hidden from inventory staff, but the API must still reject unauthorized access to `/users` endpoints.

### 8.3 Dashboard content

The first dashboard version should prioritize useful counts and action-oriented information. Avoid decorating the dashboard with charts that do not help a user act.

**Recommended summary cards:**

1. **Total Products** — count of active product records.
2. **Total Quantity on Hand** — sum of current quantities across active products; label clearly because this is a unit count, not monetary value.
3. **Low Stock** — number of products where quantity is greater than zero and at or below minimum stock level.
4. **Out of Stock** — number of products where current quantity equals zero.

**Recommended dashboard sections:**

- Low-stock products table with product name/SKU, current quantity, minimum level, and status.
- Recent stock movements with date/time, product, movement type, quantity, and user.
- Quick actions for Add Product, Stock In, and Stock Out, shown only to permitted roles.

Dashboard counts must be calculated from the same rules used by product lists and reports. Use a single summary endpoint rather than issuing many unrelated browser requests.

### 8.4 Page-level interaction requirements

- Clearly distinguish primary actions from secondary actions.
- Confirm archive/deactivation actions and explain their effect.
- Show inline field errors and a page-level error when a request fails.
- Disable submit buttons while a request is processing to prevent accidental duplicate submission.
- Show loading skeletons, empty states, and retry actions for data-fetching failures.
- Announce successful stock movement and display the resulting balance.
- Use status text and icons in addition to color; color alone must not convey low-stock state.

## 9. UX and Visual Design System

### 9.1 Design direction

Use a clean, modern, restrained administrative interface. The system should look professional and remain easy to scan during repetitive inventory tasks. Prioritize legibility, contrast, hierarchy, consistent form spacing, and clear table density over elaborate animation.

### 9.2 Design tokens

Define shared tokens before implementing individual pages:

- Primary, neutral, success, warning, danger, and informational colors.
- Text, muted text, border, page background, and surface colors.
- Spacing scale, radius scale, shadows, and focus ring.
- Typography scale for page titles, section headings, labels, table text, and helper text.
- Standard control heights and table row heights.

The exact color palette and logo are not supplied by the proposal and should be agreed during visual design. Do not treat a placeholder color or logo as an approved brand identity.

### 9.3 Accessibility and usability

- Support keyboard navigation for the sidebar, forms, dialogs, and data tables.
- Use persistent labels for form controls; placeholders are not labels.
- Provide visible focus states and sufficient text/background contrast.
- Use semantic headings, buttons, table headers, and dialog labels.
- Explain destructive actions before confirmation.
- Ensure status information is understandable without color perception.
- Test at common desktop, tablet, and mobile viewport widths.

## 10. Core Workflows and Business Rules

### 10.1 Login workflow

1. User opens the application.
2. System displays the login form.
3. User submits credentials.
4. Backend validates credentials and account status.
5. Backend creates an authenticated session and returns the authorized user profile.
6. Frontend loads the role-appropriate navigation and redirects to Dashboard.
7. On logout, the session is revoked and the browser returns to Login.

### 10.2 Product creation workflow

1. User opens Products and selects Add Product.
2. User enters required product details.
3. Frontend performs immediate field validation for usability.
4. Backend validates the payload again and checks unique SKU/name rules.
5. Backend saves the product and returns its canonical record.
6. Product list and dashboard data refresh.

**Recommended product fields:**

- Product name — required.
- SKU or product code — required and unique; may be manually entered because barcode scanning is out of scope.
- Category — optional text in MVP.
- Unit of measure — required (for example, piece, box, ream, bottle).
- Description — optional.
- Minimum stock level — required, zero or greater.
- Current quantity — initialized to zero for new products; quantity changes through stock transactions, not direct editing.
- Active/archive status — managed by authorized users.
- Created/updated timestamps.

Do not allow normal product edit forms to overwrite current quantity. Stock quantity is changed only through a recorded stock movement or a separately approved opening-balance process.

### 10.3 Stock-in workflow

1. User selects Stock In.
2. User selects an active product and enters a positive quantity.
3. User may enter a reference or short note.
4. Backend locks or otherwise safely serializes the product row, validates the product and quantity, records the stock-in movement, updates the balance, and commits both changes atomically.
5. The response includes the movement and resulting balance.
6. UI displays success and refreshes dashboard/list values.

### 10.4 Stock-out workflow

1. User selects Stock Out.
2. User selects an active product and enters a positive quantity.
3. UI may show the current available quantity as a convenience.
4. Backend re-reads/locks the current product balance and rejects the request if the requested quantity exceeds the available quantity.
5. On a valid request, backend records the stock-out movement and updates the balance atomically.
6. UI displays success and the remaining quantity.

The frontend's displayed balance is not authoritative. The backend must validate against the current database balance at commit time to handle concurrent users.

### 10.5 Low-stock rules

For an active product:

- **Out of stock:** `quantity_on_hand = 0`.
- **Low stock:** `quantity_on_hand > 0 AND quantity_on_hand <= minimum_stock_level`.
- **In stock:** `quantity_on_hand > minimum_stock_level`.

If the minimum level is zero, a product is not classified as low stock until its quantity reaches zero. If the project owner prefers zero to mean "no alert configured," document and implement that policy consistently before build.

### 10.6 Product archiving/deletion

The proposal requires product deletion. To preserve transaction references and audit history, the recommended implementation is a **soft delete/archive**:

- If a product has stock movement history, archive it instead of physically deleting the database row.
- Require the product's current quantity to be zero before archive; if stock remains, the user must resolve the balance through a recorded movement first. This avoids hiding live stock from active dashboard totals.
- Archived products are excluded from default active product lists and stock-in/out selectors.
- Archived product history remains available in reports/history where authorized.
- Physical deletion is allowed only for an unused product with no dependent records and only if policy permits it.

The UI should label this action "Archive" or clearly explain that it removes the product from active inventory while keeping history.

### 10.7 Transaction correction

Posted stock transactions should be immutable in the MVP. If a user records an incorrect movement, an administrator should make a correcting movement with a note rather than editing or deleting the original transaction. This preserves a traceable history. A dedicated reversal workflow can be added later if user acceptance testing shows it is necessary.

## 11. Database Design

### 11.1 Entity relationship overview

```mermaid
erDiagram
    USERS ||--o{ STOCK_TRANSACTIONS : performs
    USERS ||--o{ AUDIT_LOGS : creates
    PRODUCTS ||--o{ STOCK_TRANSACTIONS : has
    USERS {
        uuid id PK
        string full_name
        string email UK
        string password_hash
        string role
        boolean is_active
        datetime created_at
        datetime updated_at
    }
    PRODUCTS {
        uuid id PK
        string sku UK
        string name
        string category
        string unit
        string description
        decimal quantity_on_hand
        decimal minimum_stock_level
        boolean is_active
        datetime created_at
        datetime updated_at
    }
    STOCK_TRANSACTIONS {
        uuid id PK
        uuid product_id FK
        uuid performed_by FK
        string transaction_type
        decimal quantity
        decimal quantity_before
        decimal quantity_after
        string reference_note
        datetime created_at
    }
    AUDIT_LOGS {
        uuid id PK
        uuid actor_user_id FK
        string action
        string entity_type
        uuid entity_id
        json details
        datetime created_at
    }
```

### 11.2 Table specifications

#### `users`

| Field | Type | Rules |
|---|---|---|
| `id` | UUID | Primary key |
| `full_name` | VARCHAR(150) | Required |
| `email` | VARCHAR(255) | Required, unique, normalized to lowercase |
| `password_hash` | VARCHAR | Required; store a password hash only, never plaintext |
| `role` | ENUM or constrained VARCHAR | `ADMIN` or `INVENTORY_STAFF` |
| `is_active` | BOOLEAN | Defaults true |
| `must_change_password` | BOOLEAN | Defaults true for newly provisioned accounts; set false after successful password change |
| `created_at` | TIMESTAMPTZ | Server generated |
| `updated_at` | TIMESTAMPTZ | Updated by application/database |

#### `products`

| Field | Type | Rules |
|---|---|---|
| `id` | UUID | Primary key |
| `sku` | VARCHAR(64) | Required, unique, trimmed and normalized |
| `name` | VARCHAR(180) | Required |
| `category` | VARCHAR(100) | Optional |
| `unit` | VARCHAR(40) | Required |
| `description` | TEXT | Optional, length limited |
| `quantity_on_hand` | NUMERIC(12,2) | Required, defaults zero, must be >= 0 |
| `minimum_stock_level` | NUMERIC(12,2) | Required, defaults zero, must be >= 0 |
| `is_active` | BOOLEAN | Defaults true; false means archived |
| `created_at` | TIMESTAMPTZ | Server generated |
| `updated_at` | TIMESTAMPTZ | Server generated/maintained |

Use decimal database types for quantities rather than floating-point arithmetic. If the owner confirms all inventory is whole-unit only, change the quantity precision and validation to integers before implementation.

#### `stock_transactions`

| Field | Type | Rules |
|---|---|---|
| `id` | UUID | Primary key |
| `product_id` | UUID | FK to products; restrict physical product deletion |
| `performed_by` | UUID | FK to users; derived from authenticated session |
| `transaction_type` | VARCHAR or ENUM | `STOCK_IN` or `STOCK_OUT` |
| `quantity` | NUMERIC(12,2) | Required, strictly greater than zero |
| `quantity_before` | NUMERIC(12,2) | Balance immediately before movement |
| `quantity_after` | NUMERIC(12,2) | Balance immediately after movement |
| `reference_note` | VARCHAR(500) | Optional; no supplier/order module implied |
| `created_at` | TIMESTAMPTZ | Server generated; immutable after posting |

#### `audit_logs` (recommended safeguard)

| Field | Type | Rules |
|---|---|---|
| `id` | UUID | Primary key |
| `actor_user_id` | UUID | User who performed the action; nullable only for system events where justified |
| `action` | VARCHAR(80) | Such as `USER_DEACTIVATED` or `PRODUCT_ARCHIVED` |
| `entity_type` | VARCHAR(80) | Entity category |
| `entity_id` | UUID | Affected entity identifier |
| `details` | JSONB | Minimal structured context; do not store passwords or session secrets |
| `created_at` | TIMESTAMPTZ | Server generated |

#### `user_sessions` (if using backend-managed sessions)

Store only the server-side session identifier/hash, user reference, expiry, creation time, and revocation state. Do not store raw bearer secrets. Alternatively, use a vetted authentication provider and document that provider's session model; do not implement two session systems.

### 11.3 Constraints and indexes

- Unique index on normalized product SKU.
- Unique index on normalized user email.
- Check constraint: product quantity and minimum level cannot be negative.
- Check constraint: stock transaction quantity must be greater than zero.
- Check constraint: `quantity_after >= 0`.
- Index `products(is_active, name)` for active product browsing.
- Index `products(is_active, quantity_on_hand, minimum_stock_level)` or an appropriate query-specific index for stock monitoring.
- Index `stock_transactions(product_id, created_at DESC)`.
- Index `stock_transactions(created_at DESC)` and `stock_transactions(transaction_type, created_at DESC)` for report filtering.
- Foreign keys should prevent deletion of users/products that are referenced by historical records; use deactivation/archive where appropriate.

### 11.4 Source of truth and data consistency

The `products.quantity_on_hand` field is the current balance used for fast display. The `stock_transactions` table is the immutable movement history used to explain how the balance changed. Every stock movement must update both records in the same database transaction. Add a reconciliation query/test that compares the current product balance with the opening balance plus all movements, once an opening-balance process is formally defined.

### 11.5 Initial data and opening balances

The proposal states that product and transaction details are entered by users. It does not define a legacy data migration or bulk import. For the MVP, provide:

- One controlled initial administrator setup process.
- A small set of clearly marked development/demo records for testing only.
- A documented manual process for entering products and recording approved opening stock.

Do not silently treat initial quantities as ordinary stock-in without documenting the opening-balance convention. The project owner must approve whether opening quantities are entered as opening-balance movements or as an initial setup operation.

## 12. REST API Contract

The API is private to the web application and should use consistent JSON request/response schemas. Use FastAPI's generated OpenAPI documentation as the maintained contract.

### 12.1 Endpoint inventory

| Method | Endpoint | Purpose | Access |
|---|---|---|---|
| `POST` | `/api/v1/auth/login` | Authenticate and create a session | Public, rate-limited |
| `POST` | `/api/v1/auth/logout` | Revoke current session | Authenticated |
| `GET` | `/api/v1/auth/me` | Return current user/profile | Authenticated |
| `POST` | `/api/v1/auth/change-password` | Change password; enforce first-login change when flagged | Authenticated |
| `GET` | `/api/v1/dashboard/summary` | Dashboard counts and recent activity | Authenticated |
| `GET` | `/api/v1/products` | Paginated product list with search/filter | Authenticated |
| `POST` | `/api/v1/products` | Create product | Admin, Inventory Staff |
| `GET` | `/api/v1/products/{product_id}` | Product detail | Authenticated |
| `PATCH` | `/api/v1/products/{product_id}` | Update product master data | Admin, Inventory Staff |
| `DELETE` | `/api/v1/products/{product_id}` | Archive eligible product | Admin |
| `POST` | `/api/v1/stock-transactions/in` | Record stock-in | Admin, Inventory Staff |
| `POST` | `/api/v1/stock-transactions/out` | Record stock-out | Admin, Inventory Staff |
| `GET` | `/api/v1/stock-transactions` | Search/paginate transaction history | Authenticated |
| `GET` | `/api/v1/low-stock` | List low-stock and out-of-stock products | Authenticated |
| `GET` | `/api/v1/reports/inventory` | Current inventory report | Authenticated |
| `GET` | `/api/v1/reports/transactions` | Transaction summary/detail report | Authenticated |
| `GET` | `/api/v1/users` | List users | Admin |
| `POST` | `/api/v1/users` | Create user | Admin |
| `PATCH` | `/api/v1/users/{user_id}` | Update role/status/profile as permitted | Admin |

Use the authenticated session identity as the actor for all writes. Do not expose an endpoint that directly sets `quantity_on_hand` after a product has been created.

### 12.2 Example stock-in request

```json
{
  "product_id": "00000000-0000-0000-0000-000000000001",
  "quantity": "25.00",
  "reference_note": "Initial office supply delivery"
}
```

The backend supplies `performed_by`, `quantity_before`, `quantity_after`, and `created_at`. The browser must not control these fields.

### 12.3 Example stock movement response

```json
{
  "id": "00000000-0000-0000-0000-000000000101",
  "product_id": "00000000-0000-0000-0000-000000000001",
  "transaction_type": "STOCK_IN",
  "quantity": "25.00",
  "quantity_before": "10.00",
  "quantity_after": "35.00",
  "performed_by": {
    "id": "00000000-0000-0000-0000-000000000010",
    "full_name": "Inventory Staff"
  },
  "created_at": "2026-12-08T10:30:00Z"
}
```

### 12.4 Standard error format

Use one predictable error structure across the API:

```json
{
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "The requested quantity is greater than the available stock.",
    "details": {
      "available_quantity": "10.00"
    },
    "request_id": "request-correlation-id"
  }
}
```

Do not return stack traces, SQL statements, database credentials, or internal implementation details to clients.

### 12.5 HTTP status conventions

| Status | Usage |
|---|---|
| `200` | Successful read or update |
| `201` | Resource created or transaction posted |
| `204` | Successful operation with no response body, such as logout |
| `400` | Invalid action or malformed request that is not covered by field validation |
| `401` | Missing or invalid authentication |
| `403` | Authenticated user lacks permission |
| `404` | Record not found or not visible to the user |
| `409` | Duplicate SKU/email, conflicting state, or insufficient stock where treated as a state conflict |
| `422` | Field validation failure |
| `429` | Rate limit exceeded |
| `500` | Unexpected server error with a correlation ID |

### 12.6 List endpoint conventions

Product and transaction list endpoints must support pagination. Use a consistent format such as `page`, `page_size`, `sort_by`, and `sort_order`; cap `page_size` to a reasonable maximum. Support only explicitly allowed sort fields to prevent unsafe query construction.

Useful product filters: search text, active/archive status, and stock status. Useful transaction filters: product, movement type, user (admin where appropriate), and date range.

## 13. Detailed Implementation Phases

Each phase has deliverables and an exit gate. A phase should not be marked complete until its exit criteria are met.

### Phase 0 — Project kickoff and requirements baseline

**Activities**

1. Review the proposal and record the requirements listed in Section 2.
2. Confirm target deployment context: one store/office/supply room for the MVP.
3. Confirm administrator and inventory staff permissions.
4. Confirm product fields, SKU rules, quantity precision, minimum stock policy, and product deletion behavior.
5. Confirm how opening balances will be entered.
6. Confirm whether report export is needed in Version 1.0; treat CSV export as optional unless approved.
7. Agree on the recommended technical stack and hosting arrangement.
8. Create a prioritized backlog and acceptance criteria for every MVP feature.

**Deliverables**

- Requirements baseline and scope register.
- User/role permission matrix.
- Approved stack and technical decision log.
- MVP backlog with acceptance criteria.

**Exit gate:** all blocking data and permission decisions are recorded; excluded features are explicitly deferred.

### Phase 1 — Repository and development environment setup

**Activities**

1. Create a GitHub repository with a clear name and project description.
2. Establish a branch strategy (`main` for production, short-lived feature branches, pull requests required).
3. Create frontend and backend project skeletons.
4. Add formatting, linting, type checking, and environment configuration.
5. Add `.env.example` files with key names only; never commit real secrets.
6. Configure local PostgreSQL and development database migrations.
7. Add Docker Compose only if it simplifies consistent local setup.
8. Add a minimal CI workflow that installs dependencies and runs lint/type/test/build checks.
9. Write the initial README with setup and commands.

**Deliverables**

- Working local development environment.
- Repository structure and contribution rules.
- CI pipeline running on pull requests.
- Environment variable documentation.

**Exit gate:** a developer can clone the repository, configure local environment values, start web/API/database services, and pass the initial CI checks.

### Phase 2 — UX architecture, wireframes, and visual system

**Activities**

1. Map the login-to-report workflow.
2. Design desktop dashboard shell with sidebar, top bar, content area, and user menu.
3. Design mobile/tablet collapsed navigation.
4. Create wireframes for Login, Dashboard, Products, Product Form, Stock In, Stock Out, Low Stock, Reports, and User Management.
5. Define empty, loading, success, validation-error, and server-error states.
6. Define reusable tokens and component patterns.
7. Review the design against the two user roles and the approved permission matrix.
8. Validate the proposed wording for archive/delete and insufficient-stock errors.

**Deliverables**

- Sitemap and route map.
- Wireframes/prototype.
- UI token and component specification.
- Page acceptance checklist.

**Exit gate:** every MVP route has an agreed layout and clear user action; no unresolved navigation or role visibility conflicts remain.

### Phase 3 — Database foundation and authentication/authorization

**Activities**

1. Implement `users` and session/authentication persistence.
2. Implement `products`, `stock_transactions`, and `audit_logs` migrations.
3. Add constraints, foreign keys, and indexes.
4. Build login, logout, and current-user endpoints.
5. Hash passwords with a vetted password-hashing library using Argon2id (or a currently supported equivalent).
6. Add login throttling/rate limiting and generic credential failure messages.
7. Implement centralized authorization dependencies for Admin and Inventory Staff.
8. Implement first-admin bootstrap as a controlled one-time command or deployment operation; do not expose public administrator self-registration.
9. Implement user management for the administrator.
10. Add tests for login, logout, inactive accounts, and forbidden actions.

**Deliverables**

- Versioned schema migrations.
- Authentication/session management.
- Server-side role enforcement.
- Administrator bootstrap and account-management workflow.

**Exit gate:** protected routes reject anonymous users, admin-only routes reject inventory staff, and authentication tests pass.

### Phase 4 — Product management

**Activities**

1. Implement product model, repository, schemas, and service layer.
2. Implement product create/list/detail/update/archive endpoints.
3. Add duplicate SKU validation and field length/range constraints.
4. Add pagination, search, filtering, and sorting.
5. Build Products table with search, filters, status badges, and pagination.
6. Build Add Product and Edit Product forms.
7. Build product detail view with quantity and movement history entry point.
8. Implement archive confirmation and history-preserving behavior.
9. Ensure quantity cannot be changed through ordinary product update.
10. Add unit, API integration, and component tests.

**Deliverables**

- Working product CRUD/archive workflow.
- Product API contract and UI states.
- Automated product validation and permission tests.

**Exit gate:** authorized users can maintain product data; duplicate identifiers and direct quantity edits are rejected; archived products retain history.

### Phase 5 — Stock-in and stock-out transaction engine

**Activities**

1. Implement one service for stock movements with explicit transaction type.
2. Validate active product, positive quantity, precision, and valid note length.
3. Use a database transaction and row-level locking or an equivalent concurrency-safe update.
4. For stock-in: calculate new balance, insert immutable transaction, update product balance, and commit atomically.
5. For stock-out: verify available balance under lock, insert immutable transaction, update balance, and commit atomically.
6. Reject requests that would result in a negative balance.
7. Ensure errors leave both balance and transaction history unchanged.
8. Add request idempotency protection for repeated submissions where appropriate, or another duplicate-submit safeguard.
9. Build Stock In and Stock Out forms with current-quantity display and clear feedback.
10. Build transaction history table and filters.
11. Test concurrent stock-out attempts against the same product.

**Deliverables**

- Atomic stock movement service.
- Stock-in/out endpoints and screens.
- Immutable transaction history.
- Concurrency and insufficient-stock tests.

**Exit gate:** every accepted movement updates balance and ledger together; invalid or competing transactions cannot create negative stock or partial records.

### Phase 6 — Dashboard and low-stock monitoring

**Activities**

1. Implement the dashboard summary query/service.
2. Calculate active product count, total quantity on hand, low-stock count, and out-of-stock count.
3. Implement low-stock query with the agreed threshold policy.
4. Add recent stock movement summary.
5. Build dashboard summary cards and attention table.
6. Add quick actions based on role permissions.
7. Add links from low-stock rows to product details and stock-in workflow.
8. Add empty states for a new installation with no products or movements.
9. Test summary totals against known fixtures and product balances.

**Deliverables**

- Role-aware dashboard.
- Low-stock and out-of-stock views.
- Tested dashboard aggregation.

**Exit gate:** dashboard and low-stock counts are consistent with product records and agreed business rules.

### Phase 7 — Reports and user-management completion

**Activities**

1. Implement current inventory report with product name/SKU, unit, quantity, minimum level, and stock status.
2. Implement stock transaction report with date range and movement-type filters.
3. Implement summary totals for stock-in and stock-out in the selected period.
4. Add pagination and safe sorting/filtering.
5. Implement account creation, role assignment, deactivation/reactivation, and safe password setup/reset process.
6. Build user-management table and forms for administrators.
7. Confirm report results reconcile with the transaction ledger and product balances.
8. Add CSV export only if approved for MVP; ensure exported data uses the same filters and authorization as the report.

**Deliverables**

- Inventory report.
- Transaction report.
- Administrator user-management interface.
- Optional CSV export, if approved.

**Exit gate:** reports return correct filtered data; administrators can manage accounts; inventory staff cannot reach user-management actions.

### Phase 8 — Integration, security, performance, and accessibility hardening

**Activities**

1. Run the complete automated test suite.
2. Test role boundaries for every endpoint and page.
3. Verify input validation and safe database access.
4. Test session expiry, logout, inactive accounts, login rate limiting, and CSRF protection for cookie-based state-changing requests.
5. Verify output escaping and safe rendering of product text/notes.
6. Check dependency vulnerabilities and update unsafe/outdated dependencies.
7. Test keyboard navigation, focus handling, semantic labels, contrast, and responsive behavior.
8. Check pagination and indexes on common product/transaction queries.
9. Capture real-browser screenshots and inspect browser console/network failures.
10. Verify logging does not expose passwords, session secrets, or unnecessary personal data.
11. Run backup/restore rehearsal in a non-production environment.

**Deliverables**

- Test and security report.
- Accessibility and responsive checklist.
- Performance findings and targeted fixes.
- Backup/restore evidence.

**Exit gate:** no open critical/high severity defects; all critical user flows and role boundaries pass; production configuration is documented.

### Phase 9 — Staging deployment and user acceptance testing

**Activities**

1. Provision staging frontend, API, and database.
2. Configure HTTPS, CORS allowlist, environment variables, database connectivity, and migrations.
3. Deploy the release candidate.
4. Seed staging with fictional test products and users only.
5. Execute administrator and inventory staff UAT scripts.
6. Test normal, boundary, and error cases: duplicate SKU, zero quantity, negative quantity, stock-out above available quantity, archived product, and inactive account.
7. Record defects, fix them, and rerun affected regression tests.
8. Obtain acceptance from the project owner or designated users.

**Deliverables**

- Staging environment.
- UAT checklist and signed/recorded result.
- Release candidate and resolved defect list.

**Exit gate:** all acceptance criteria are met and project owner approves production release.

### Phase 10 — Production deployment and handover

**Activities**

1. Provision production database and application services.
2. Set production secrets through the hosting provider's secret manager.
3. Confirm database backups and restore method.
4. Apply reviewed migrations using a release procedure.
5. Create the initial administrator securely.
6. Deploy frontend and API.
7. Configure domain, HTTPS, CORS, health checks, error monitoring, and logs.
8. Perform smoke tests for login, product creation, stock-in, stock-out, low-stock calculation, and reports.
9. Verify that demo/test accounts and records are not exposed in production.
10. Provide user guide, administrator guide, technical setup notes, and known limitations.
11. Train administrator and inventory staff.

**Deliverables**

- Production system.
- Deployment and rollback notes.
- User/admin guide.
- Technical handover and maintenance checklist.

**Exit gate:** production smoke tests pass, backup configuration is active, and designated users can complete their workflows.

### Phase 11 — Post-launch monitoring and maintenance

**Activities**

1. Monitor availability, API errors, slow requests, database resource usage, and failed login patterns.
2. Review user feedback and operational issues.
3. Apply security and dependency updates.
4. Verify backups according to the agreed schedule and test restoration periodically.
5. Review audit history for unusual administrative actions.
6. Prioritize defects and approved improvements through the backlog.
7. Keep release notes and database migration history current.

**Deliverables**

- Monitoring review.
- Maintenance log and release notes.
- Prioritized improvement backlog.

## 14. Testing Strategy

Use a test pyramid: many fast unit tests, fewer integration tests, and a small number of high-value end-to-end browser tests. Write tests before or alongside each behavior, then run the full suite before release.

### 14.1 Unit tests

Test pure functions and service rules, including:

- Low-stock, out-of-stock, and in-stock classification.
- Quantity parsing and decimal precision.
- Positive quantity validation.
- Stock-in balance calculation.
- Stock-out balance calculation and insufficient-stock rejection.
- Product field validation and SKU normalization.
- Report date boundaries and aggregation logic.
- Role permission evaluation.

### 14.2 Backend integration tests

Use a dedicated test database and verify:

- Login/session/logout behavior.
- Anonymous request rejection.
- Admin versus inventory staff authorization.
- Product create/update/archive persistence.
- Duplicate SKU conflict.
- Stock-in movement and balance commit together.
- Stock-out movement and balance commit together.
- Insufficient-stock request leaves data unchanged.
- Concurrent stock-out requests do not overdraw the product.
- Product archive preserves transaction history.
- Pagination, filters, and sorting return expected records.
- Dashboard and report totals reconcile with fixtures.

### 14.3 Frontend component tests

Test:

- Sidebar menu items differ by role.
- Forms show field errors and prevent invalid submissions.
- Product search/filter/pagination states.
- Stock-in/out form validation and success/error responses.
- Dashboard loading, empty, error, and populated states.
- Archive confirmation dialog behavior.
- Tables expose accessible names and headings.

### 14.4 End-to-end browser tests

Critical browser journeys:

1. Administrator logs in and reaches Dashboard.
2. Administrator creates an inventory staff account.
3. User adds a product and sees it in the list.
4. User records stock-in and sees updated balance.
5. User records stock-out and sees updated balance.
6. User attempts excessive stock-out and sees a rejection with no balance change.
7. Product reaches low-stock threshold and appears in Low Stock and Dashboard.
8. User opens reports and filters movements by date/type.
9. Inventory staff cannot access User Management.
10. User logs out and cannot revisit protected routes without signing in again.

### 14.5 Suggested acceptance test matrix

| Scenario | Expected result | Priority |
|---|---|---|
| Valid login | User enters Dashboard | Critical |
| Invalid login | Generic error; no session created | Critical |
| Inactive user login | Access denied | Critical |
| Duplicate SKU | Product rejected with clear conflict | High |
| Negative minimum level | Validation error | High |
| Stock-in positive quantity | Balance increases and movement is recorded | Critical |
| Stock-out within balance | Balance decreases and movement is recorded | Critical |
| Stock-out exceeds balance | Rejected; balance/history unchanged | Critical |
| Quantity reaches minimum level | Product appears in low-stock list | Critical |
| Quantity reaches zero | Product appears as out of stock | Critical |
| Archive with history | Product is archived; history remains | High |
| Inventory staff opens user admin endpoint | HTTP 403 | Critical |
| Report date filter | Only matching transactions are included | High |
| Small viewport navigation | Sidebar drawer works without clipped controls | Medium |

### 14.6 Browser/runtime verification

For each browser-facing release candidate:

- Open the deployed staging build in a dedicated test browser profile.
- Inspect console for uncaught errors and warnings.
- Inspect network responses for failed API calls, incorrect status codes, and slow requests.
- Verify DOM semantics and accessible labels.
- Capture screenshots for Dashboard, Products, Stock In, Stock Out, Low Stock, and Reports at desktop and mobile widths.
- Verify no sensitive tokens or secrets are exposed in browser storage, HTML, logs, or responses.

Do not use a personal browser profile containing unrelated logged-in sessions for automated testing.

## 15. Security and Privacy Requirements

### 15.1 Authentication and sessions

- Use a vetted session/authentication library and password hashing implementation.
- Hash passwords with Argon2id or a supported equivalent; never store plaintext passwords.
- Enforce server-side session expiration and revocation.
- Use HTTPS in staging and production.
- For cookie-based sessions, use `HttpOnly`, `Secure`, and an appropriate `SameSite` setting; implement CSRF protection for state-changing requests.
- Rate-limit login attempts and avoid account-enumeration messages.
- Do not provide public self-registration for administrator accounts.

### 15.2 Authorization

- Enforce role permissions in backend dependencies/services for every write and restricted read.
- Validate object ownership/context where applicable; never assume a hidden UI button is a security control.
- Deactivate or revoke sessions when an account is disabled.
- Keep administrator actions auditable.

### 15.3 Input and database safety

- Validate and normalize every API payload on the server.
- Use SQLAlchemy parameterized queries; do not concatenate user input into SQL.
- Add database constraints for key invariants, not just frontend validation.
- Escape user-provided product names, descriptions, and notes when rendering.
- Limit field lengths and page sizes.
- Apply database least privilege; production application credentials must not be superuser/owner if avoidable.

### 15.4 Secrets and configuration

- Store secrets only in the host's environment/secret manager.
- Commit `.env.example`, never real `.env` files.
- Rotate any secret accidentally committed or exposed.
- Use separate credentials for development, staging, and production.
- Restrict CORS to the deployed frontend origin(s).

### 15.5 Logging and data minimization

- Log authentication failures and administrative changes without storing passwords or session secrets.
- Use request IDs to correlate API errors.
- Avoid logging full request bodies for login or other sensitive operations.
- Collect only user information needed to operate the inventory system.

## 16. Performance, Reliability, and Operational Readiness

The baseline workload is expected to be a small store, office, or supply room; avoid premature infrastructure complexity. Measure first and optimize the actual slow path.

- Paginate product and transaction lists.
- Add indexes for fields used in filtering and sorting.
- Fetch dashboard summary values with a small number of optimized queries.
- Avoid N+1 database access when displaying users/products in transaction history.
- Return only fields needed by each page.
- Use frontend route/code splitting where it provides meaningful benefit.
- Compress production assets and use caching for static files.
- Set API and database connection timeouts.
- Expose a health endpoint that verifies application readiness without revealing secrets.
- Track error rate, response latency, failed logins, database connection health, and hosting availability.

### 16.1 Backup and recovery

- Enable managed PostgreSQL backups appropriate to the chosen provider/plan.
- Document backup frequency, retention, access, and restore procedure before production launch.
- Conduct a restore rehearsal in a non-production environment.
- Do not claim backups are sufficient until a restore has been tested.
- Proposed initial operational targets, subject to owner approval: **RPO 24 hours** (maximum acceptable data loss) and **RTO 4 hours** (target time to restore service). Adjust these targets to the organization's actual needs and hosting capabilities.

## 17. Deployment and Release Management

### 17.1 Environments

| Environment | Purpose | Data policy |
|---|---|---|
| Local development | Feature development and debugging | Synthetic/local test data |
| Staging | Release candidate verification and UAT | Fictional or safely anonymized test data |
| Production | Real operational inventory | Real data; restricted access and backups |

Never copy production personal data into local development without authorization and appropriate protection.

### 17.2 CI pipeline

For each pull request:

1. Install locked frontend/backend dependencies.
2. Run frontend lint and TypeScript checks.
3. Run backend formatting/lint and type checks.
4. Run frontend unit/component tests.
5. Run backend unit/integration tests against a disposable test database.
6. Build frontend production assets.
7. Validate migration scripts and application startup.
8. Publish a pass/fail result; block merge on failure.

### 17.3 Production deployment sequence

1. Confirm release tag and approved pull requests.
2. Confirm a recent database backup.
3. Apply backward-compatible migrations using the documented release procedure.
4. Deploy the API.
5. Run API health and smoke checks.
6. Deploy the frontend.
7. Run end-to-end smoke checks using designated test/administrator accounts.
8. Review logs and error monitoring.
9. Record deployed version and release notes.

### 17.4 Rollback plan

- Keep the previous working frontend/API release available for rollback.
- Prefer additive database migrations; avoid destructive schema changes in the same release that first depends on them.
- If the application release fails, roll back the application version and follow the migration-specific recovery plan.
- Do not automatically restore an old database backup as a routine application rollback; that can discard valid inventory movements. Database restore is a disaster-recovery action and requires owner approval.

### 17.5 Production smoke-test checklist

- [ ] HTTPS and domain resolve correctly.
- [ ] Login works for an approved account.
- [ ] Dashboard loads without console errors.
- [ ] Product list/search works.
- [ ] Product can be added or edited according to permission.
- [ ] Stock-in changes balance and adds history.
- [ ] Stock-out changes balance and adds history.
- [ ] Excessive stock-out is rejected.
- [ ] Low-stock and out-of-stock indicators are correct.
- [ ] Reports load with correct date filters.
- [ ] Inventory staff cannot access administrator-only functions.
- [ ] Logout revokes access.
- [ ] Backup and error monitoring are active.

## 18. Suggested Repository Structure

```text
simple-inventory-management-system/
├── apps/
│   ├── web/
│   │   ├── src/
│   │   │   ├── app/
│   │   │   ├── components/
│   │   │   │   └── layout/
│   │   │   ├── features/
│   │   │   │   ├── auth/
│   │   │   │   ├── dashboard/
│   │   │   │   ├── products/
│   │   │   │   ├── stock/
│   │   │   │   ├── low-stock/
│   │   │   │   ├── reports/
│   │   │   │   └── users/
│   │   │   ├── lib/
│   │   │   ├── styles/
│   │   │   └── tests/
│   │   ├── public/
│   │   └── package.json
│   └── api/
│       ├── app/
│       │   ├── api/
│       │   │   └── routes/
│       │   ├── core/
│       │   ├── models/
│       │   ├── schemas/
│       │   ├── repositories/
│       │   ├── services/
│       │   ├── db/
│       │   └── main.py
│       ├── migrations/
│       ├── tests/
│       └── pyproject.toml
├── docs/
│   ├── requirements.md
│   ├── user-guide.md
│   ├── admin-guide.md
│   ├── deployment.md
│   └── decisions/
│       ├── ADR-001-application-architecture.md
│       ├── ADR-002-database-and-data-model.md
│       └── ADR-003-authentication-and-authorization.md
├── .github/
│   └── workflows/
├── .env.example
├── .gitignore
├── README.md
└── docker-compose.yml        # Optional, if used for local development
```

The final structure may be adjusted to the selected tooling, but keep frontend, backend, migrations, tests, and project documentation clearly separated.

## 19. Project Timeline and Milestones

A practical initial estimate for one developer working part-time or a small student team is **approximately 6–8 weeks**. This is a planning estimate, not a guaranteed delivery date; actual duration depends on team availability, design approval, hosting setup, and feedback turnaround.

| Week | Focus | Main output / milestone |
|---|---|---|
| 1 | Requirements, permission decisions, stack, wireframes, repository setup | Approved scope, UX map, running skeleton |
| 2 | Database schema, authentication, authorization, admin bootstrap | Login and protected application shell |
| 3 | Product management and database rules | Product CRUD/archive complete |
| 4 | Stock-in/out engine, transaction history, concurrency tests | Reliable stock movement workflow |
| 5 | Sidebar dashboard, low-stock monitoring, reports | Core user features complete |
| 6 | User management, integration testing, accessibility, security | Feature-complete release candidate |
| 7 | Staging deployment, UAT, fixes, backup/restore test | UAT-approved candidate |
| 8 | Production deployment, smoke tests, training, handover | Version 1.0 live and documented |

For a smaller scope or full-time team, phases may overlap after their dependencies are stable. Do not compress the transaction integrity, authorization, and backup/restore checks merely to meet a date.

## 20. Risks, Dependencies, and Mitigations

| Risk / dependency | Potential impact | Mitigation |
|---|---|---|
| Unclear role permissions | Unauthorized edits or blocked staff workflows | Approve permission matrix during kickoff; test every role boundary |
| Undefined SKU policy | Duplicate or inconsistent product records | Require a documented unique SKU/product-code rule |
| Incorrect opening balances | All subsequent reports and quantities become unreliable | Approve an opening-balance process; record initial quantities consistently |
| Concurrent stock movements | Incorrect balances or negative stock | Atomic database transaction, row locking, and concurrency tests |
| Physical deletion of products | Broken transaction history and reports | Archive products with history; restrict hard deletion |
| Weak credential/session handling | Unauthorized access | Vetted auth/session libraries, password hashing, rate limiting, HTTPS, session revocation |
| Manual data-entry errors | Incorrect product or movement data | Server validation, clear labels, confirmation, and transaction history |
| Hosting or database misconfiguration | Outage or data exposure | Separate environments, secret management, least privilege, smoke tests |
| Untested backup process | Inability to recover inventory data | Conduct and document restore rehearsal before launch |
| Scope expansion | Schedule and quality risk | Keep explicit exclusions; use a change request for new modules |
| Low user adoption | Users continue using paper records inconsistently | Short training, simple forms, quick reference guide, and feedback cycle |

### 20.1 External dependencies to confirm

- GitHub repository and account access.
- Selected frontend/API hosting accounts.
- Managed PostgreSQL project and database credentials.
- Domain name, if a custom domain is required.
- Named project owner who approves role rules, opening balance policy, and UAT.
- Designated administrator responsible for initial user setup.

## 21. Documentation and Handover Package

The production handover should include:

1. **README:** project purpose, stack, prerequisites, setup, commands, and repository conventions.
2. **Requirements and scope:** agreed features, roles, exclusions, and acceptance criteria.
3. **Architecture overview:** component diagram, data flow, and module boundaries.
4. **Database guide:** entity relationships, migrations, constraints, and opening-balance rules.
5. **API documentation:** OpenAPI reference, authentication model, endpoint access rules, and error format.
6. **User guide:** login, dashboard, product records, stock-in, stock-out, low-stock list, and reports.
7. **Administrator guide:** account setup, staff management, archive behavior, and operational responsibilities.
8. **Deployment guide:** environment variables, build/deploy commands, migration process, health checks, and rollback plan.
9. **Backup/recovery guide:** backup schedule, access, restore steps, and last restore test date.
10. **Release notes:** version number, included features, fixes, and known limitations.

## 22. Architecture Decision Records to Create

Create concise ADRs before irreversible implementation decisions. Each ADR should record context, decision, alternatives considered, and consequences.

| ADR | Decision to record | Questions to answer |
|---|---|---|
| ADR-001 | Modular monolith and frontend/backend boundary | Why separate React frontend and FastAPI API; why not microservices? |
| ADR-002 | PostgreSQL schema and stock quantity consistency | Is quantity integer or decimal? Is the stock ledger immutable? How are opening balances represented? |
| ADR-003 | Authentication and authorization | Backend-managed sessions or a provider? How are roles verified? How are sessions revoked? |
| ADR-004 | Product deletion/archive policy | When can a product be physically deleted? How is movement history preserved? |
| ADR-005 | Hosting and deployment | Which frontend/API/database providers and regions are selected? How are secrets/backups managed? |

Do not mark a decision as accepted until the project owner and implementer agree on the trade-offs.

## 23. Change Control and Future Enhancements

Any feature not in the approved MVP scope must be raised as a change request containing:

- Problem being solved and intended user.
- Proposed behavior and affected workflows.
- Data/security implications.
- Estimated complexity and delivery impact.
- Acceptance criteria and approval.

Potential future enhancements, explicitly deferred from Version 1.0, include CSV bulk import, richer report export, supplier records, purchase orders, multi-location inventory, barcode/RFID, and mobile-specific workflows. Do not start these while core inventory correctness or security defects remain open.

## 24. Ready-to-Use Implementation Prompt for a Coding Agent

Use this prompt after the repository and approved technical decisions are available. Execute one milestone at a time rather than asking an agent to build the entire application in one unreviewed pass.

```text
You are the senior full-stack engineer responsible for implementing the Simple Inventory Management System described in the project's approved Markdown implementation plan.

SOURCE OF TRUTH
- Read the project proposal and the approved implementation plan before changing code.
- The proposal defines the MVP as secure login, dashboard, product CRUD, stock-in, stock-out, low-stock identification, and basic inventory reports for a small store, office, or supply room.
- Preserve the proposal's exclusions: no online selling/cart, no online payments, no automatic supplier purchasing, no AI/ML, and no barcode/RFID/special hardware.
- Treat any technical decisions marked proposed or unresolved as requiring confirmation; do not silently invent business rules.

ENGINEERING RULES
- Follow the repository's actual framework, package manager, formatting, and test conventions.
- Use the approved architecture and keep the implementation modular and simple.
- Keep business rules and authorization on the backend; never rely on hidden frontend controls for security.
- Use validated schemas, parameterized database access, migrations, and least-privileged configuration.
- Stock-in and stock-out must update the product balance and immutable transaction history atomically.
- Reject stock-out requests that exceed the current balance, including under concurrent requests.
- Do not permit normal product updates to overwrite stock quantity.
- Preserve product history using the approved archive policy.
- Never commit secrets or expose credentials in browser code or logs.

WORKFLOW
1. Inspect the existing repository and report the relevant structure, conventions, and current test commands.
2. State the exact milestone and acceptance criteria being implemented.
3. Write or update tests for the expected behavior before/alongside implementation.
4. Implement only that milestone; avoid unrelated refactoring and scope expansion.
5. Run focused tests, then the full relevant suite, lint/type checks, and build checks.
6. Review authorization, validation, error handling, and data consistency for the changed paths.
7. Summarize changed files, tests run and results, known limitations, and the next dependency.

Do not claim tests passed unless the commands were actually run. Do not deploy to production or make destructive data changes without explicit authorization.
```

## 25. Final Release Readiness Checklist

### Requirements and design

- [ ] MVP requirements and exclusions match the project proposal.
- [ ] Administrator and inventory staff permission matrix is approved.
- [ ] SKU, quantity precision, low-stock threshold, opening balance, and archive rules are decided.
- [ ] Sidebar routes and page wireframes are approved.

### Implementation

- [ ] Login/logout and protected routes work.
- [ ] Server-side role checks protect all restricted operations.
- [ ] Product CRUD/archive works and validates data.
- [ ] Stock-in/out updates balance and history atomically.
- [ ] Negative stock is impossible through supported API operations.
- [ ] Low-stock/out-of-stock rules are consistent.
- [ ] Reports reconcile with current balances and transaction history.
- [ ] Dashboard is responsive and role-aware.

### Quality and security

- [ ] Unit, integration, component, and critical E2E tests pass.
- [ ] No critical/high defects remain open.
- [ ] Browser console and network checks are clean for critical flows.
- [ ] Authentication, authorization, input validation, CSRF/session controls, and secrets handling are reviewed.
- [ ] Keyboard navigation and responsive layouts are verified.
- [ ] Dependency and database access checks are complete.

### Deployment and operations

- [ ] Staging UAT is approved.
- [ ] Production environment variables and secrets are configured securely.
- [ ] Database migrations are reviewed and applied using the release procedure.
- [ ] HTTPS, health checks, logs, and error monitoring are active.
- [ ] Backup/restore process has been tested.
- [ ] Production smoke tests pass.
- [ ] User/admin guides and technical handover are complete.

---

## Appendix A — Open Decisions Before Implementation

The proposal does not specify the following details. Resolve them during kickoff and record the result in the requirements baseline or an ADR.

| Decision | Recommended default | Why it matters |
|---|---|---|
| Product identifier | Required unique SKU/product code | Prevents duplicate product entries |
| Quantity precision | Decimal quantity with two decimal places; change to whole numbers if only countable units are allowed | Determines input validation and database types |
| Opening stock | Record as a documented opening-balance movement | Preserves an auditable starting quantity |
| Low-stock comparison | `quantity_on_hand <= minimum_stock_level`, with zero handled as out-of-stock | Keeps dashboard/list/report classifications consistent |
| Inventory staff product permissions | Allow create/update; restrict archive and user administration to admin | Practical workflow aligned to staff recording products and movements |
| Product deletion | Archive products with transaction history | Protects historical reports |
| Transaction correction | Record a correcting movement; do not edit posted history | Preserves traceability |
| Report export | Not required by default; add CSV only if approved | Keeps first release basic |
| Authentication | Backend-managed secure sessions, unless a provider is formally selected | Avoids mixing authentication models |
| Hosting | Managed PostgreSQL plus separate frontend/API hosts | Reduces server/database operations for a small project |

## Appendix B — Glossary

| Term | Meaning |
|---|---|
| Product | An item tracked by the inventory system |
| SKU | A unique product identifier or code entered by an authorized user |
| Quantity on hand | The current recorded quantity available in inventory |
| Minimum stock level | The threshold used to identify products needing attention |
| Stock-in | A recorded movement that increases product quantity |
| Stock-out | A recorded movement that decreases product quantity |
| Transaction ledger | The historical record of posted stock movements |
| Archive/soft delete | Removing a product from active use while retaining its record and history |
| RBAC | Role-based access control; permissions assigned according to user role |
| UAT | User acceptance testing performed by intended users or their representatives |
| ADR | Architecture Decision Record documenting the reason behind a significant technical decision |

---

**Source note:** The business purpose, target users, required features, workflow, scope, limitations, and expected benefits in this plan are derived from the supplied *Inventory Management System Project Proposal*. The technical stack, architecture, data model, API design, security controls, testing, deployment process, timeline, and safeguards are implementation recommendations added to make the proposal actionable.
