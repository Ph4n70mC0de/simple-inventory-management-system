# Simple Inventory Management System (SIMS) — Prioritized MVP Backlog

**Document type:** Prioritized Delivery Backlog & Acceptance Criteria  
**Project:** Simple Inventory Management System (SIMS)  
**Baseline release:** MVP / Version 1.0  
**Date:** 2026-12-08  
**Current milestone status:** Release Candidate v1.0 & Handover Package complete *(awaiting external cloud hosting deploy, live smoke check & owner UAT sign-off)*  

---

## 1. Delivery Approach

Implementation proceeds **milestone-by-milestone** in strict dependency order. No feature is considered done until its UI, API validation, server-side authorization, database constraints, error/loading states, automated tests (using isolated Docker Compose PostgreSQL for backend integration), and documentation pass CI checks.

See [Requirements Baseline](./requirements.md), [Development Standards](./development-standards.md), and the [End-to-End Implementation Plan](./implementation-plan.md) for full details.

---

## 2. Phase Overview

| Phase | Milestone | Status | Primary Dependencies |
|---|---|---|---|
| **Phase 0** | Project Kickoff, Requirements Baseline, ADRs & Standards | **Completed (Phase 0)** | Proposal & kickoff confirmations |
| **Phase 1** | Repository, Project Skeletons, Docker PostgreSQL & CI | **Completed** | Phase 0 |
| **Phase 2** | UX Architecture, Wireframes & Visual Design System | **Completed** | Phase 0 |
| **Phase 3** | Database Foundation, Auth/Sessions & RBAC | **Completed** | Phase 1 |
| **Phase 4** | Product Management (CRUD, Search, Archive Policy) | **Completed** | Phase 2, Phase 3 |
| **Phase 5** | Stock-In & Stock-Out Atomic Transaction Engine | **Completed** | Phase 4 |
| **Phase 6** | Role-Aware Dashboard & Low-Stock Monitoring | **Completed** | Phase 5 |
| **Phase 7** | Inventory/Transaction Reports & Admin User Management | **Completed** | Phase 3, Phase 5, Phase 6 |
| **Phase 8** | Integration, Security, Performance, Accessibility & Backup Rehearsal | **Completed** | Phase 7 |
| **Phase 9** | Staging Deployment & User Acceptance Testing (UAT) | **RC Ready & Automated UAT Passed** *(Awaiting external host deploy & owner sign-off)* | Phase 8 |
| **Phase 10** | Production Deployment, Smoke Tests & Handover | **Handover Package & Smoke CLI Ready** *(Awaiting external cloud launch & training)* | Phase 9 |
| **Phase 11** | Post-Launch Monitoring & Maintenance (Ongoing) | Ongoing post-launch | Phase 10 |

---

## 3. Milestone Backlog Details

### Phase 0 — Project Kickoff & Requirements Baseline (`Completed`)
**Goal:** Lock scope, permissions, technical stack, ADRs, and engineering conventions before writing application code.

| ID | Backlog Item | Linked Req / Story | Acceptance Criteria |
|---|---|---|---|
| `P0-01` | Archive full implementation plan in `docs/implementation-plan.md` | Governance | Verbatim UTF-8 copy stored and hash-verified |
| `P0-02` | Finalize requirements baseline, permission matrix & scope exclusions | `REQ-01..09` | `docs/requirements.md` resolves all Appendix A open decisions consistently |
| `P0-03` | Author ADRs (`ADR-001` through `ADR-005`) | Architecture | All 5 ADRs recorded as `Accepted` under `docs/decisions/` |
| `P0-04` | Establish coding, testing, git, and security playbook | Quality | `docs/development-standards.md` defines PostgreSQL-only testing, CI gates, and milestone workflow |
| `P0-05` | Build prioritized MVP backlog & docs index | Delivery | `docs/backlog.md` and `docs/README.md` complete with verified links |

**Exit Gate:** All blocking data, permission, and stack decisions are approved and documented; excluded features are deferred. *(Satisfied)*

---

### Phase 1 — Repository & Development Environment Setup (`Completed`)
**Goal:** Establish git repository, clean `apps/web` and `apps/api` skeletons, local & test PostgreSQL via Docker Compose, and passing CI checks.  
**Dependencies:** Phase 0.

| ID | Backlog Item | Linked Req / Story | Acceptance Criteria |
|---|---|---|---|
| `P1-01` | Initialize Git repository, `.gitignore`, and branch conventions (`main` + feature branches) | Governance | Clean repo history; `.env` ignored; `.env.example` committed with key names only |
| `P1-02` | Scaffold FastAPI backend (`apps/api`) with layered directories, `pyproject.toml`, Ruff, mypy/pyright, and `/api/v1/health` | `REQ-09` | `uvicorn` starts cleanly; `/api/v1/health` checks DB readiness without leaking secrets |
| `P1-03` | Scaffold React + Vite + TypeScript + Tailwind CSS frontend (`apps/web`) with ESLint, Prettier, Vitest, and feature directories | `REQ-09` | `npm run build`, `npm run lint`, and `npm run test` execute cleanly |
| `P1-04` | Configure `docker-compose.yml` with local dev PostgreSQL and isolated test PostgreSQL database | `REQ-09` | PostgreSQL starts via Docker Compose; backend connects via `DATABASE_URL`; test DB isolated and resettable |
| `P1-05` | Initialize Alembic migration environment and first connectivity smoke test | `REQ-09` | `alembic current` / `alembic upgrade head` works against Docker PostgreSQL |
| `P1-06` | Add GitHub Actions CI workflow (`.github/workflows/ci.yml`) | Quality | Runs frontend lint/type/test/build and backend lint/type/test against PostgreSQL service |
| `P1-07` | Author root `README.md` with setup, Docker, migration, and test commands | Handover | A developer can clone, configure `.env`, boot DB/API/web, and pass CI checks |

**Exit Gate:** Fresh clone setup succeeds locally; Docker Compose PostgreSQL serves dev and isolated test databases; initial CI workflow passes. *(Satisfied)*

---

### Phase 2 — UX Architecture, Wireframes & Visual Design System (`Completed`)
**Goal:** Define accessible UI tokens, layout shell, and wireframes/specifications for every MVP route before feature UI buildout.  
**Dependencies:** Phase 0.

| ID | Backlog Item | Linked Req / Story | Acceptance Criteria |
|---|---|---|---|
| `P2-01` | Define design tokens (colors, neutral/status palette, typography, spacing, radii, focus rings) | `REQ-09` | Tokens documented and configured in Tailwind theme without hardcoding placeholder brand assets |
| `P2-02` | Design responsive app shell (desktop fixed sidebar + top bar; mobile/tablet collapsible drawer) | `REQ-08`, `REQ-09` | Navigation matches role visibility table; keyboard-accessible drawer and skip/focus flow |
| `P2-03` | Specify screen layouts & states for Login, Dashboard, Products, Product Form, Stock In, Stock Out, Low Stock, Reports, Users, Profile | `REQ-01..09` | Every screen defines loading skeleton, empty state, inline field validation, server error banner, and confirmation dialog wording |
| `P2-04` | Define accessible status indicators (text + icon + color) for In Stock, Low Stock, Out of Stock | `REQ-06`, `REQ-09` | Status is intelligible without color perception; visible `<label>` rules enforced |

**Exit Gate:** Every MVP route has an agreed layout, state matrix, and role visibility specification. *(Satisfied)*

---

### Phase 3 — Database Foundation, Authentication & Authorization (`Completed`)
**Goal:** Deliver PostgreSQL schema migrations, secure cookie-session auth, admin bootstrap, and server-side RBAC.  
**Dependencies:** Phase 1.

| ID | Backlog Item | Linked Req / Story | Acceptance Criteria |
|---|---|---|---|
| `P3-01` | Create Alembic migrations for `users`, `user_sessions`, `products`, `stock_transactions`, `audit_logs` with all constraints & indexes | `REQ-01..08` | `CHECK` constraints (`quantity_on_hand >= 0`, `minimum_stock_level >= 0`, `quantity > 0`, `quantity_after >= 0`), unique normalized `email`/`sku`, `RESTRICT` FKs |
| `P3-02` | Implement Argon2id password hashing and server-side session service (`user_sessions` storing hashed token only) | `REQ-01`, `US-AUTH-01`, `US-AUTH-02` | `HttpOnly`, `SameSite`, `Secure` (non-local) cookies; session expiry & revocation enforced |
| `P3-03` | Implement CSRF protection for state-changing cookie-authenticated endpoints | `REQ-01` | Missing/invalid CSRF token rejected on `POST`/`PATCH`/`DELETE` |
| `P3-04` | Implement `POST /auth/login`, `POST /auth/logout`, `GET /auth/me`, `POST /auth/change-password` + login rate limiting | `REQ-01`, `US-AUTH-01..03` | Generic failure message on invalid credentials; inactive users denied; `must_change_password` enforced on first login |
| `P3-05` | Implement controlled one-time initial Administrator bootstrap CLI/command | `REQ-01`, `REQ-08` | No public admin self-registration endpoint; idempotent/guarded initial admin creation |
| `P3-06` | Implement centralized FastAPI RBAC dependencies (`require_user`, `require_admin`) & standardized error handler (`request_id`) | `REQ-08` | Anonymous requests return `401`; non-admin access to admin endpoints returns `403`; deactivated user denied on next request |
| `P3-07` | Build Login, Force Password Change, Profile, and Protected Route Guard UI in React | `REQ-01`, `US-AUTH-01..03` | Role-aware sidebar renders; unauthenticated visits redirect to `/login`; logout clears session & redirects |
| `P3-08` | Write unit, PostgreSQL integration, and component tests for auth, sessions, CSRF, rate limit, and RBAC | `REQ-01`, `REQ-08` | All auth/RBAC tests pass against isolated Docker PostgreSQL |

**Exit Gate:** Protected endpoints reject anonymous callers (`401`); admin endpoints reject `INVENTORY_STAFF` (`403`); login/logout/session-revocation tests pass. *(Satisfied)*

---

### Phase 4 — Product Management (`Completed`)
**Goal:** Deliver full product CRUD and admin-only zero-balance archive workflow preserving history.  
**Dependencies:** Phase 2, Phase 3.

| ID | Backlog Item | Linked Req / Story | Acceptance Criteria |
|---|---|---|---|
| `P4-01` | Implement product repository, schemas, and service (unique trimmed `sku`, `NUMERIC(12,2)` validation, status classification helper) | `REQ-03`, `US-PROD-01..05` | Duplicate `sku` returns `409`; negative `minimum_stock_level` returns `422`; `quantity_on_hand` initialized to `0.00` |
| `P4-02` | Implement `GET/POST /api/v1/products`, `GET/PATCH /api/v1/products/{id}`, and `DELETE /api/v1/products/{id}` (archive) | `REQ-03`, `REQ-08`, `US-PROD-01..04` | Pagination, search, active/stock-status filters, allowlisted sorting; `PATCH` cannot alter `quantity_on_hand`; `DELETE` restricted to `ADMIN`, requires `quantity_on_hand == 0.00`, sets `is_active = false`, writes `audit_logs` |
| `P4-03` | Build Products list page (search, status/active filters, pagination, badges), Add/Edit Product forms, Product detail view, and Archive confirmation dialog | `REQ-03`, `US-PROD-01..05` | Direct quantity editing absent from edit form; Archive button hidden/disabled for staff and explains zero-balance + history retention |
| `P4-04` | Add Pytest PostgreSQL integration tests and Vitest component tests for product workflows | `REQ-03` | Duplicate SKU, direct quantity edit rejection, archive pre-conditions, and staff `403` on archive verified |

**Exit Gate:** Authorized users manage active products cleanly; duplicate SKUs and direct quantity overrides fail; archived products keep movement history. *(Satisfied)*

---

### Phase 5 — Stock-In and Stock-Out Transaction Engine (`Completed`)
**Goal:** Deliver atomic, concurrency-safe stock-in and stock-out recording with immutable ledger history.  
**Dependencies:** Phase 4.

| ID | Backlog Item | Linked Req / Story | Acceptance Criteria |
|---|---|---|---|
| `P5-01` | Implement atomic stock movement service using `SELECT ... FOR UPDATE` row locking | `REQ-04`, `REQ-05`, `US-STOCK-01..04` | Rejects inactive/archived products, non-positive quantities, and `quantity > quantity_on_hand` (`409 INSUFFICIENT_STOCK`); records `performed_by` from session |
| `P5-02` | Implement `POST /api/v1/stock-transactions/in`, `POST /api/v1/stock-transactions/out`, and `GET /api/v1/stock-transactions` | `REQ-04`, `REQ-05`, `US-STOCK-01..05` | Updates `products.quantity_on_hand` and inserts immutable `stock_transactions` row in one DB transaction; paginated/filterable history; duplicate-submit guard |
| `P5-03` | Document and support opening-balance convention (`STOCK_IN` with opening-balance note) | `REQ-04` | Starting balances are traceable in `stock_transactions` without bypassing ledger rules |
| `P5-04` | Build Stock In form, Stock Out form (showing available balance + disable-on-submit), and Movement History table | `REQ-04`, `REQ-05`, `US-STOCK-01..05` | Displays updated balance on success and clear `INSUFFICIENT_STOCK` error on overdraft |
| `P5-05` | Write concurrency & ledger reconciliation tests against Docker PostgreSQL | `REQ-04`, `REQ-05`, `US-STOCK-03` | Parallel stock-out requests cannot drive `quantity_on_hand < 0`; failed transactions leave balance & ledger unchanged |

**Exit Gate:** Every stock movement updates product balance and immutable ledger atomically; concurrent stock-out attempts never create negative stock. *(Satisfied)*

---

### Phase 6 — Dashboard and Low-Stock Monitoring (`Completed`)
**Goal:** Deliver single-query dashboard summary, attention table, recent activity, and dedicated Low Stock view.  
**Dependencies:** Phase 5.

| ID | Backlog Item | Linked Req / Story | Acceptance Criteria |
|---|---|---|---|
| `P6-01` | Implement `GET /api/v1/dashboard/summary` and `GET /api/v1/low-stock` | `REQ-02`, `REQ-06`, `US-DASH-01..04`, `US-LOW-01..02` | Counts active products, total unit quantity on hand, low-stock (`0 < qty <= min`), out-of-stock (`qty == 0`), attention list, and recent movements without N+1 queries |
| `P6-02` | Build Dashboard UI (4 summary cards clearly labeled as unit counts, attention table with links to detail/Stock In, recent activity, role-aware quick actions) | `REQ-02`, `REQ-08`, `US-DASH-01..04` | Empty states render cleanly on fresh DB; summary totals match product records |
| `P6-03` | Build `/low-stock` view separating/filtering Out of Stock vs Low Stock items | `REQ-06`, `US-LOW-01..02` | Accessible status badges (text + icon + color); direct action links to product detail / Stock In |
| `P6-04` | Write backend fixture reconciliation tests and frontend Dashboard/Low-Stock component tests | `REQ-02`, `REQ-06` | Totals and thresholds match canonical fixtures |

**Exit Gate:** Dashboard counts, Low Stock view, and product list classifications match 100% under shared business rules. *(Satisfied)*

---

### Phase 7 — Reports and User Management Completion (`Completed`)
**Goal:** Deliver basic inventory and transaction reports (without CSV export in v1.0) and complete administrator user management.  
**Dependencies:** Phase 3, Phase 5, Phase 6.

| ID | Backlog Item | Linked Req / Story | Acceptance Criteria |
|---|---|---|---|
| `P7-01` | Implement `GET /api/v1/reports/inventory` and `GET /api/v1/reports/transactions` | `REQ-07`, `US-REPORT-01..03` | Current inventory report lists active SKU, name, unit, quantity, minimum level, status; transaction report filters by date range, product, movement type and returns period stock-in/out totals |
| `P7-02` | Implement `GET/POST /api/v1/users` and `PATCH /api/v1/users/{id}` (`ADMIN` only) | `REQ-08`, `US-AUTH-04` | Admin creates staff with temporary password (`must_change_password = true`), updates role/status, deactivates/reactivates accounts with `audit_logs` entries; deactivation immediately invalidates active sessions |
| `P7-03` | Build Reports UI (`/reports`) with Inventory Summary tab/section & filtered Transaction Report + totals | `REQ-07`, `US-REPORT-01..03` | Totals reconcile with ledger; CSV export omitted per v1.0 scope decision |
| `P7-04` | Build Admin-only User Management UI (`/users`) | `REQ-08`, `US-AUTH-04` | Non-admin redirected/blocked; admin can create, edit role, deactivate/reactivate with confirmation dialog |
| `P7-05` | Write report reconciliation tests and user management integration/component tests | `REQ-07`, `REQ-08` | Date boundary filters, period totals, and admin-only RBAC pass against Docker PostgreSQL |

**Exit Gate:** Reports reconcile with database balances and ledger; administrators manage users end-to-end; `INVENTORY_STAFF` cannot access user administration. *(Satisfied)*

---

### Phase 8 — Integration, Security, Performance, Accessibility & Backup Rehearsal (`Completed`)
**Goal:** Verify full-system correctness, Playwright E2E flows, security posture, accessibility, query indexes, and backup/restore readiness.  
**Dependencies:** Phase 7.

| ID | Backlog Item | Linked Req / Story | Acceptance Criteria |
|---|---|---|---|
| `P8-01` | Build and run Playwright E2E suite covering all 10 critical browser journeys & Section 14.5 acceptance matrix | `REQ-01..09` | Login, create staff, add product, stock-in, stock-out, overdraft rejection, low-stock trigger, reports, RBAC 403/redirect, logout all pass |
| `P8-02` | Security verification pass (RBAC matrix, CSRF, cookie flags, rate limit, XSS escaping, SQL parameterization, dependency audit, log redaction) | `REQ-01`, `REQ-08` | Zero critical/high security defects; no secrets or tokens in browser storage or logs |
| `P8-03` | Accessibility & responsive audit (keyboard nav, labels, contrast, status icons, desktop/tablet/mobile screenshots) | `REQ-09` | Clean console/network checks across all primary routes on desktop and mobile widths |
| `P8-04` | Performance & query index check on product/transaction pagination and dashboard aggregation | `REQ-02`, `REQ-07` | No N+1 queries; bounded `page_size`; indexed filters verified |
| `P8-05` | Rehearse PostgreSQL backup and restore in non-production environment | Operations | Restore rehearsal documented with verified data integrity against RPO 24h / RTO 4h targets |

**Exit Gate:** All unit, PostgreSQL integration, component, and E2E suites pass; zero critical/high defects; restore rehearsal documented. *(Satisfied — see [Phase 8 Hardening Report](./phase-8-hardening-report.md))*

---

### Phase 9 — Staging Deployment & User Acceptance Testing (UAT) (`RC Verified — Awaiting Hosted Deploy & Owner Sign-Off`)
**Goal:** Deploy release candidate to staging with managed PostgreSQL and complete formal UAT against Section 14.5 scenarios.  
**Dependencies:** Phase 8.

| ID | Backlog Item | Linked Req / Story | Acceptance Criteria |
|---|---|---|---|
| `P9-01` | Provision staging frontend, API, and managed PostgreSQL with HTTPS, strict CORS, and staging secrets | Operations | Migrations apply cleanly; health check passes over HTTPS |
| `P9-02` | Seed fictional staging test accounts and sample products | UAT | Only non-production fictional data present |
| `P9-03` | Execute full Section 14.5 Acceptance Test Matrix & UAT scripts for `ADMIN` and `INVENTORY_STAFF` | `REQ-01..09` | Normal, boundary, and negative cases verified; defects fixed and regression-tested; owner sign-off recorded |

**Exit Gate:** All MVP acceptance criteria verified in staging and signed off by project owner. *(All 14 Section 14.5 matrix scenarios verified on local Staging Release Candidate in [Staging UAT Checklist](./staging-uat-checklist.md) using [Deployment Guide](./deployment.md); hosted staging URL provisioning and formal owner sign-off remain pending external credentials before Phase 10 cutover.)*

---

### Phase 10 — Production Deployment & Handover (`Handover Package Ready — External Cutover Pending`)
**Goal:** Launch Version 1.0 securely to production, run smoke checks, and deliver complete user/admin/operations documentation.  
**Dependencies:** Phase 9.

| ID | Backlog Item | Linked Req / Story | Acceptance Criteria |
|---|---|---|---|
| `P10-01` | Provision production services, configure secret manager, confirm managed PostgreSQL backups, apply migrations | Operations | Production environment isolated; zero demo/test records in DB |
| `P10-02` | Bootstrap initial production Administrator securely and deploy API + frontend | `REQ-01`, `REQ-08` | HTTPS, CORS, health checks, logs, and error monitoring active |
| `P10-03` | Execute Section 17.5 Production Smoke-Test Checklist | `REQ-01..09` | Every smoke check passes in production |
| `P10-04` | Deliver handover docs (User Guide, Admin Guide, Deployment & Backup/Recovery Guide, Release Notes) & conduct user training | Handover | Section 25 Final Release Readiness Checklist 100% checked |

**Exit Gate:** Production smoke tests pass, backups active, documentation handed over, and designated users trained. *(Handover package — [User Guide](./user-guide.md), [Administrator Guide](./admin-guide.md), [Deployment Guide](./deployment.md), [Backup & Recovery Guide](./backup-and-recovery.md), [Release Notes v1.0.0](./release-notes-v1.0.md) — and `app.cli.smoke_check` CLI are complete; live hosted production provisioning, `smoke_check` execution over production HTTPS, and staff training remain external operational steps.)*

---

### Phase 11 — Post-Launch Monitoring & Maintenance (`Ongoing`)
**Goal:** Keep production reliable, secure, and backed up after Version 1.0 launch.

- Monitor uptime, API latency/errors, failed login spikes, and database health.
- Apply dependency and security patches via PR + CI workflow.
- Verify scheduled PostgreSQL backups and run periodic non-production restore drills.
- Review `audit_logs` for sensitive administrative activity and triage future change requests (such as deferred CSV export or supplier modules) through formal change control.

---

## 4. Reference Checklists

- **Acceptance Test Matrix (14 core scenarios):** [Implementation Plan — Section 14.5](./implementation-plan.md#145-suggested-acceptance-test-matrix)
- **Production Smoke-Test Checklist:** [Implementation Plan — Section 17.5](./implementation-plan.md#175-production-smoke-test-checklist)
- **Final Release Readiness Checklist:** [Implementation Plan — Section 25](./implementation-plan.md#25-final-release-readiness-checklist)
