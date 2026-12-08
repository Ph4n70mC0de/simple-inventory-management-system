# Simple Inventory Management System (SIMS) — Release Notes v1.0.0 & Readiness Checklist

**Release:** Version 1.0.0 (MVP)  
**Date:** 2026-12-08  
**Project:** Simple Inventory Management System (SIMS)

---

## 1. Included MVP Features (`REQ-01`–`REQ-09`)

- **Authentication & Sessions (`REQ-01`):** Argon2id password hashing, `HttpOnly`/`SameSite`/`Secure` (staging/prod) server-backed sessions (`user_sessions`), CSRF protection, login rate limiting, mandatory first-login password rotation, and sign-out revocation.
- **Role-Aware Dashboard (`REQ-02`, `REQ-08`):** Live summary counts (Active Products, Total Units on Hand, Low Stock, Out of Stock), attention table, recent movements, and role-appropriate quick actions.
- **Product Management (`REQ-03`):** Create, search, filter, sort, paginate, view detail, edit metadata, and Admin-only zero-balance archiving (`products` + `PRODUCT_ARCHIVED` audit logs) blocking direct balance edits.
- **Atomic Stock Engine (`REQ-04`, `REQ-05`):** Single `SELECT ... FOR UPDATE` service updating `products.quantity_on_hand` and append-only `stock_transactions` atomically; concurrent overdraft prevention (`409 INSUFFICIENT_STOCK`).
- **Low-Stock Monitoring (`REQ-06`):** Dedicated `/low-stock` screen separating `Low Stock` (`0 < qty <= minimum_stock_level`) and `Out of Stock` (`qty = 0.00`) with icon + text accessibility.
- **Basic Reports (`REQ-07`):** Current Inventory Report and date/product/movement-type filtered Stock Transaction Report reconciling 100% with stored balances and period totals.
- **Admin User Management (`REQ-08`):** Create users with temporary passwords, update roles, reset temporary passwords, deactivate/reactivate accounts with immediate session invalidation, self/last-admin guards, and secret-free `audit_logs`.
- **Responsive Accessible Web App (`REQ-09`):** Desktop sidebar + mobile drawer (`390x844` verified cleanly), semantic landmarks, keyboard navigation, and deployment blueprints (`Dockerfile`, `vercel.json`, `render.yaml`, `docker-compose.staging.yml`).

---

## 2. Explicit Scope Exclusions (Version 1.0)

Per the project proposal and kickoff decisions, SIMS v1.0 intentionally excludes: online selling/carts, payment processing, automated supplier purchasing/orders, AI/ML demand forecasting, barcode/RFID hardware, multi-branch stock transfers, and CSV export.

---

## 3. Verification Summary & Known Notes

- **Backend (`apps/api`):** `uv run ruff check .`, `uv run ruff format --check .`, `uv run mypy app tests` (`0` issues across `67` source files), `uv run pytest -v` (**`41 passed`** against Docker PostgreSQL 16).
- **Frontend (`apps/web`):** `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run test` (**`8` files, `27 passed`**), `npm run build` clean.
- **Real-Browser Suites (`apps/web`):** `npm run test:e2e` (**`2 passed`**, 10 journeys + screenshots) and `npm run test:uat` (**`2 passed`**, 14/14 Section 14.5 scenarios on compiled `dist/` + `APP_ENV=staging`).
- **Dependency Audits:** `uvx pip-audit` -> 0 vulnerabilities; `npm audit --omit=dev` -> 0 production runtime vulnerabilities; `npm audit` -> 3 dev-only advisories in test runner (`vitest`/`tinypool`, upgrade path `vitest@5.1.2`), scheduled during post-launch maintenance.
- **Backup Rehearsal:** `pg_dump` (`14.8K`) -> `pg_restore` (`0.41s`) into `sims_restore_check` with exact row & balance parity.

---

## 4. Section 17.5 Production Smoke-Test Checklist

Run after provisioning live Production hosting, applying `alembic upgrade head`, and bootstrapping the single Production Administrator via `app.cli.bootstrap_admin`:

```bash
cd apps/api
uv run python -m app.cli.smoke_check --base-url "https://<production-api-origin>"
```

- [ ] HTTPS and domain resolve cleanly with `Strict-Transport-Security` active.
- [ ] `smoke_check` passes (`GET /api/v1/health` 200 OK + PostgreSQL ready + security headers + anonymous `401`).
- [ ] Approved Production Administrator can sign in and Dashboard loads with zero console errors.
- [ ] Product create, Stock In, Stock Out, excessive Stock Out rejection, Low Stock, and Reports work over HTTPS.
- [ ] Inventory Staff account cannot access `/users` (`403 FORBIDDEN`).
- [ ] Logout revokes access immediately.
- [ ] Managed PostgreSQL automated backups and error/latency monitoring are active; zero demo/staging accounts present.

---

## 5. Section 25 Final Release Readiness Checklist

### Requirements and Design

- [x] MVP requirements (`REQ-01..09`) and explicit exclusions match the project proposal.
- [x] `ADMIN` and `INVENTORY_STAFF` permission matrix approved and documented ([requirements.md](./requirements.md)).
- [x] SKU normalization, `NUMERIC(12,2)` precision, low-stock threshold, opening balance convention, and zero-balance archive rules decided and documented.
- [x] Sidebar routes and responsive page wireframes approved ([ux-design-system.md](./ux-design-system.md)).

### Implementation

- [x] Login/logout, password rotation, and protected routes work.
- [x] Server-side RBAC enforces role checks on all restricted operations.
- [x] Product CRUD/archive validates data and rejects direct quantity edits.
- [x] Stock-in/out updates balance and immutable ledger atomically under row locking.
- [x] Negative stock is impossible through supported API operations and database constraints.
- [x] Low-stock (`0 < qty <= min`) and out-of-stock (`0.00`) rules match 100% across Dashboard, Low Stock, Products, and Reports.
- [x] Reports reconcile with current balances and transaction history.
- [x] Dashboard is responsive and role-aware.

### Quality and Security

- [x] Unit, PostgreSQL integration (`pytest`), component (`vitest`), and Playwright E2E/UAT suites pass.
- [x] Zero open critical/high defects.
- [x] Browser console and network checks are clean for critical desktop and mobile flows.
- [x] Auth, RBAC, input validation, CSRF/session flags, HTTP security headers, and log redaction reviewed.
- [x] Keyboard navigation and responsive layouts verified.
- [x] Dependency audits and PostgreSQL index/N+1 checks completed ([phase-8-hardening-report.md](./phase-8-hardening-report.md)).

### Deployment and Operations *(External Operator Steps Remaining)*

- [x] Staging Release Candidate verified cleanly locally against all 14 Section 14.5 scenarios ([staging-uat-checklist.md](./staging-uat-checklist.md)); live cloud Staging deploy & Project Owner sign-off remain pending external host credentials.
- [ ] Production environment variables and secrets configured in cloud hosting secret managers.
- [ ] Production database migrations applied (`alembic upgrade head`) and initial Administrator bootstrapped.
- [ ] Live Production HTTPS, health checks, logs, and error monitoring verified.
- [x] Backup/restore process rehearsed in non-production (`0.41s`, [backup-and-recovery.md](./backup-and-recovery.md)).
- [ ] Section 17.5 Production Smoke-Test Checklist executed against live Production URLs.
- [x] Complete handover documentation package written (`README.md`, `requirements.md`, `user-guide.md`, `admin-guide.md`, `deployment.md`, `backup-and-recovery.md`, `release-notes-v1.0.md`); staff/admin live training pending launch handover.

---

## 6. Phase 11 Post-Launch Maintenance Cadence

1. **Daily / Automated:** Hosting uptime alerts, HTTP `5xx` error rate, latency spikes, and DB health checks (`/api/v1/health`).
2. **Weekly:** Verify managed PostgreSQL automated backup completion; review `audit_logs` for anomalous role changes, deactivations, or product archives.
3. **Monthly:** Run `npm audit --omit=dev` and `uvx pip-audit`; apply security/dependency updates (including scheduled test-runner major upgrade to `vitest@5.x`) via PR + CI.
4. **Quarterly / Pre-Migration:** Rehearse non-production PostgreSQL `pg_restore` and verify ledger reconciliation parity.
5. **Change Control:** Route any deferred enhancement (CSV export, suppliers, purchase orders, multi-branch stock) through a formal change request so v1.0 scope remains stable.
