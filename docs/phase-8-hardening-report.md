# Simple Inventory Management System (SIMS) — Phase 8 Hardening, E2E & Backup Rehearsal Report

**Document type:** Phase 8 Verification Evidence (`P8-01`–`P8-05`)  
**Date:** 2026-12-08  
**Milestone status:** Phase 8 exit gate satisfied

---

## 1. Automated Test Suite Summary (`P8-01`)

| Layer | Runner & Environment | Command | Observed Result |
|---|---|---|---|
| Backend unit & PostgreSQL integration | `pytest` against Docker PostgreSQL (`sims_test` on `127.0.0.1:5434`) | `uv run pytest -v` | **36 passed** (`0` failures) |
| Backend static analysis | Ruff + strict mypy | `uv run ruff check .`, `uv run ruff format --check .`, `uv run mypy app tests` | **0 lint issues, 65 files formatted, 0 mypy issues (63 files)** |
| Frontend component & unit tests | Vitest + React Testing Library + jsdom | `npm run test` | **8 test files, 27 passed** (`0` failures) |
| Frontend static analysis & build | Prettier + ESLint + TypeScript + Vite | `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run build` | **0 warnings/errors, clean `dist/` bundle** |
| Real-browser E2E suite | Playwright Chromium (`1280x800` desktop & `390x844` mobile) wired to `sims_test` (`18000` API / `15173` Vite) | `npm run test:e2e` | **2 serial journey specs passed** (`18.8s`, 0 console/page/5xx errors) |

### Critical Journeys & Acceptance Matrix Coverage (`sims-e2e.spec.ts` + `test_phase8_hardening.py`)

- Anonymous redirect from protected routes to `/login`
- Invalid credentials generic error without user enumeration; deactivated user blocked immediately (`401`)
- Administrator login, Staff account creation (`must_change_password = true`), and mandatory first-login password rotation
- Product creation, negative `minimum_stock_level` validation, duplicate SKU conflict (`409`), and direct quantity protection
- Stock In balance increase (`0.00 -> 10.00`), Stock Out within balance (`10.00 -> 4.00`), and overdraft rejection (`25.00` rejected with `INSUFFICIENT_STOCK`)
- Low-stock rule (`quantity_on_hand <= minimum_stock_level`) reflected identically across Dashboard KPI cards, `/low-stock`, and `/reports`
- UTC date-filtered Stock Transaction Report reconciliation without CSV export in v1.0
- `INVENTORY_STAFF` navigation restriction and HTTP `403` enforcement on `/api/v1/users` and Admin endpoints
- Sign out revoking session cookie and redirecting subsequent protected route visits back to `/login`

---

## 2. Security Verification Audit (`P8-02`)

### Controls Verified

- **RBAC & CSRF matrix (`test_complete_rbac_and_csrf_boundary_matrix`):** All protected read endpoints return `401` anonymously; `INVENTORY_STAFF` receives `403 FORBIDDEN` on Admin-only endpoints (`DELETE /api/v1/products/{id}`, `GET/POST /api/v1/users`, `PATCH /api/v1/users/{id}`); all mutating endpoints (`POST`, `PATCH`, `DELETE`) reject missing or mismatched `X-CSRF-Token` headers with `403 CSRF_VALIDATION_FAILED`.
- **Sessions & Cookies:** `sims_session` is `HttpOnly`, server-side HMAC-SHA256 hashed (`user_sessions.token_hash`), `SameSite=lax`, and automatically `Secure=true` outside local development/test (`Settings(app_env="production").cookie_secure is True`). Expired (`expires_at < now`) and revoked sessions are rejected with `401 UNAUTHORIZED`. Browser E2E confirms zero session tokens stored in `localStorage` or `sessionStorage`.
- **HTTP Security Headers (`app/main.py`):** Every API response attaches `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, `Cache-Control: no-store` on `/api/v1/*`, `X-Request-ID`, and `Strict-Transport-Security: max-age=31536000; includeSubDomains` when `cookie_secure` is enabled.
- **SQL Injection & XSS Safety:** SQLAlchemy parameterized queries prevent SQL injection (`test_sql_injection_and_xss_payloads_handled_safely`). Product names/notes containing `<img src=x onerror=window.__xss=1>` and `<script>` tags render safely as escaped text in Chromium with `window.__xss === undefined`.
- **Rate Limiting & Log Redaction:** Login throttling (`429`) and secret-free `audit_logs` (no plaintext passwords, hashes, or session tokens stored or returned) verified in `test_auth_and_rbac.py` and `test_reports_and_users.py`.

### Dependency Vulnerability Audit

- **Backend Python (`uvx pip-audit`):** **No known vulnerabilities found.**
- **Frontend Production Runtime (`npm audit --omit=dev`):** **0 vulnerabilities** (`react`, `react-dom`, `react-router-dom`, `lucide-react`).
- **Frontend Dev Tooling (`npm audit`):** Reported `3 vulnerabilities (1 moderate, 2 critical)` strictly inside dev/test dependencies (`vitest` / `tinypool` `<=2.1.1`), with `npm audit fix --force` requiring a breaking major upgrade to `vitest@5.1.2`. Production runtime bundles contain zero vulnerable packages; tracked for planned test-runner major upgrade before production release maintenance.

---

## 3. Accessibility & Responsive Audit (`P8-03`)

- **Keyboard & Semantics:** Tab order reaches primary login controls; forms use explicit `<label for=...>` associations, persistent visible labels, `aria-invalid`/`aria-describedby` bindings, `role="alert"` banners, `<h1>` headings per route, and `StatusBadge` icons alongside color + text labels.
- **Responsive Viewport Verification (`390x844` & `1280x800`):** Verified collapsible mobile drawer dialog (`aria-label="Navigation menu"`), zero horizontal page overflow (`document.documentElement.scrollWidth <= window.innerWidth`), and zero uncaught `pageerror`, `console.error`, or HTTP `>= 500` responses.
- **Captured Browser Screenshots (`apps/web/test-results/phase-8-screenshots/`):**
  - Desktop (`1280x800`): `desktop-dashboard.png`, `desktop-products.png`, `desktop-stock-in.png`, `desktop-stock-out.png`, `desktop-low-stock.png`, `desktop-reports.png`
  - Mobile (`390x844`): `mobile-dashboard.png`, `mobile-reports.png`

---

## 4. Performance & Index Verification (`P8-04`)

- **Database Connection Timeouts (`app/db/session.py`):** Configured `pool_pre_ping=True`, `pool_timeout=15`, and psycopg `connect_args={"connect_timeout": 10}`.
- **Pagination Bounds:** Enforced `1 <= page_size <= 100` across `/products`, `/stock-transactions`, `/low-stock`, `/reports/inventory`, and `/reports/transactions` (`page_size=101` rejected with `422`).
- **PostgreSQL Indexes (`pg_indexes`):** Confirmed all 8 planned indexes present in `public`: `ix_products_active_name`, `ix_products_active_stock_levels`, `ix_user_sessions_user_active`, `ix_stock_transactions_created_desc`, `ix_stock_transactions_product_created`, `ix_stock_transactions_type_created`, `ix_audit_logs_created_desc`, and `ix_audit_logs_entity`.
- **Zero N+1 Verification:** SQLAlchemy cursor instrumentation across 15 products and 15 transactions confirmed `GET /api/v1/dashboard/summary` and `GET /api/v1/reports/transactions?page_size=15` each executed `<= 8` SQL statements.

---

## 5. PostgreSQL Backup & Restore Rehearsal (`P8-05`)

Executed non-production backup and restore rehearsal inside Docker container `sims-db-test` (PostgreSQL `16.16`) immediately after Playwright E2E populated `sims_test`:

1. **Backup (`pg_dump`):**
   - `docker exec sims-db-test pg_dump -U sims -d sims_test -Fc -f /tmp/sims_rehearsal.dump`
   - Archive size: **`14.8K`**
2. **Isolated Restore (`pg_restore`):**
   - Created fresh database `sims_restore_check` and restored via `docker exec sims-db-test pg_restore -U sims -d sims_restore_check --no-owner --exit-on-error /tmp/sims_rehearsal.dump`
   - Measured restore duration: **`0.41 seconds`** (well within **RTO 4 hours** / **RPO 24 hours** targets).
3. **Integrity & Balance Parity Check (`sims_test` vs `sims_restore_check`):**
   - Exact row-count parity verified across all core tables: `users = 2`, `products = 1`, `stock_transactions = 2`, `audit_logs = 2`.
   - Stock reconciliation query on `sims_restore_check`: `total_product_balance = 4.00`, `ledger_net = 4.00`.
4. **Cleanup:** Dropped `sims_restore_check` and deleted `/tmp/sims_rehearsal.dump`.
