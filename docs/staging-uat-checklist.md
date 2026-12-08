# Simple Inventory Management System (SIMS) — Staging Release Candidate UAT Checklist

**Document type:** Section 14.5 User Acceptance Testing Record (`P9-01`–`P9-03`)  
**Project:** Simple Inventory Management System (SIMS)  
**Target release:** MVP / Version 1.0 Release Candidate  
**Date:** 2026-12-08  
**UAT Environment Tested:** Compiled Vite production bundle (`npm run preview` on `127.0.0.1:15174`) + FastAPI (`APP_ENV=staging`, `Strict-Transport-Security`, `Secure` cookies, on `127.0.0.1:18001`) + PostgreSQL 16 (`sims_test` seeded via `app.cli.seed_staging`)

---

## 1. Release Candidate Readiness Verification (`P9-01`–`P9-02`)

| Check | Result | Evidence |
|---|---|---|
| Production-mode API Dockerfile (`apps/api/Dockerfile`) & Render blueprint (`render.yaml`) | **Ready** | Multi-stage `python:3.12-slim` non-root container + Alembic pre-deploy & `/api/v1/health` check |
| Frontend static SPA build + security headers (`apps/web/vercel.json`, `Dockerfile`, `nginx.conf`) | **Ready** | `tsc --noEmit && vite build` clean (`dist/assets/index-DMGSbV3V.js`) |
| Containerized staging compose stack (`docker-compose.staging.yml`) | **Ready** | PostgreSQL 16 + `APP_ENV=staging` API + Nginx web bundle |
| Fictional non-production staging seed (`app.cli.seed_staging`) | **Passed** | Idempotent 3 fictional users & 4 products (zero real/prod data); unit-tested to refuse `APP_ENV=production` |
| Staging API security headers (`GET /api/v1/health`) | **Passed** | Observed `200 OK` with `strict-transport-security: max-age=31536000` |

---

## 2. Section 14.5 Acceptance Test Matrix (`apps/web/e2e/staging-uat.spec.ts`)

Executed cleanly (`npm run test:uat` → **2/2 specs passed in 14.2s**, zero console/page/5xx runtime errors):

| # | Scenario | Priority | Expected Result | Observed Result |
|---|---|---|---|---|
| 1 | Valid login | Critical | User enters Dashboard | **Pass** (`admin.uat@sims-staging.example` opens `/dashboard` with seeded `24.00` total units) |
| 2 | Invalid login | Critical | Generic error; no session created | **Pass** (`Invalid email or password.` shown; stays on `/login`) |
| 3 | Inactive user login | Critical | Access denied | **Pass** (`inactive.uat@sims-staging.example` receives identical generic error) |
| 4 | Duplicate SKU | High | Product rejected with clear conflict | **Pass** (`UAT-IN-01` rejected with duplicate conflict alert) |
| 5 | Negative minimum level | High | Validation error | **Pass** (`-1.00` triggers inline non-negative validation message) |
| 6 | Stock-in positive quantity | Critical | Balance increases and movement is recorded | **Pass** (`UAT-FLOW-01` increased `0.00 -> 5.00 piece`) |
| 7 | Stock-out within balance | Critical | Balance decreases and movement is recorded | **Pass** (`5.00 -> 3.00 piece` recorded with attribution) |
| 8 | Stock-out exceeds balance | Critical | Rejected; balance/history unchanged | **Pass** (`9.00` rejected with `Insufficient stock`) |
| 9 | Quantity reaches minimum level | Critical | Product appears in low-stock list | **Pass** (`3.00 <= 3.00` listed in `/low-stock`) |
| 10 | Quantity reaches zero | Critical | Product appears as out of stock | **Pass** (`3.00 -> 0.00` listed in `/low-stock?status=OUT_OF_STOCK`) |
| 11 | Archive with history | High | Product is archived; history remains | **Pass** (`UAT-FLOW-01` archived via dialog; all 3 movements remain in history) |
| 12 | Inventory staff opens user admin endpoint | Critical | HTTP 403 & UI blocked | **Pass** (`staff.uat@sims-staging.example` sees no nav link, UI alert on `/users`, and HTTP `403` from `/api/v1/users`) |
| 13 | Report date filter | High | Only matching transactions are included | **Pass** (UTC `date_from`/`date_to` + `STOCK_OUT` filter matches outbound ledger & `0 stock-in records`) |
| 14 | Small viewport navigation (`390x844`) | Medium | Sidebar drawer works without clipped controls | **Pass** (Mobile drawer opens, navigates cleanly, zero horizontal overflow) |

---

## 3. Defects Found During Staging UAT

- None open (`0` critical/high/medium application defects).
- *(Environment script note: added `"preview": "vite preview"` to `apps/web/package.json` to run local Release Candidate preview against the compiled `dist/` bundle.)*

---

## 4. External Gate Before Phase 10 Production Launch

Because no external cloud provider credentials or human project owner accounts are connected in this workspace, the following manual actions remain outside the repository prior to executing Phase 10 production cutover:

- [ ] Deploy release candidate to hosted cloud Staging URLs (Vercel + Render/Railway + Managed PostgreSQL) following [docs/deployment.md](./deployment.md) and run `APP_ENV=staging uv run python -m app.cli.seed_staging`.
- [ ] Record Project Owner sign-off on the live hosted Staging environment before promoting to Production.
