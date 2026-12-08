# Simple Inventory Management System (SIMS) — Deployment & Environment Guide

**Document type:** Operations & Deployment Reference  
**Project:** Simple Inventory Management System (SIMS)  
**Baseline release:** MVP / Version 1.0  
**Updated:** 2026-12-08

---

## 1. Architecture & Hosting Topology

Per [ADR-005](./decisions/ADR-005-hosting-and-deployment.md), SIMS deploys as a modular monolith with strict separation between **Local Development**, **Staging**, and **Production**:

- **Frontend (`apps/web`):** Static Vite SPA build (`dist/`) deployed to **Vercel** (configuration in [vercel.json](../apps/web/vercel.json)) or any static/CDN host / Nginx reverse proxy ([Dockerfile](../apps/web/Dockerfile), [nginx.conf](../apps/web/nginx.conf)).
- **API (`apps/api`):** Containerized Python/FastAPI service ([Dockerfile](../apps/api/Dockerfile)) deployed to **Render** ([render.yaml](../render.yaml)), Railway, or Fly.io in the same region as the database.
- **Database:** Managed **PostgreSQL 16** (e.g., Supabase PostgreSQL or Render Managed PostgreSQL) over TLS with automated backups enabled.

---

## 2. Environment Variables

Configure these secrets exclusively inside each hosting provider's secret manager. Never commit `.env` files or copy production secrets into staging or local development.

### Backend (`apps/api`)

| Variable | Example / Requirement | Notes |
|---|---|---|
| `APP_ENV` | `staging` or `production` | Enables `Secure` cookie flag (`cookie_secure = true`) and `Strict-Transport-Security` header outside `development`/`test`/`local` |
| `DATABASE_URL` | `postgresql+psycopg://<user>:<pass>@<host>:5432/<db>?sslmode=require` | Dedicated least-privileged DB credentials per environment |
| `CORS_ORIGINS` | `https://sims-staging.example.com` | Comma-separated exact HTTPS frontend origin allowlist (never `*` with credentials) |
| `SESSION_SECRET` | `openssl rand -hex 32` | Unique 64-char random secret per environment for HMAC-SHA256 session hashing |
| `CSRF_SECRET` | `openssl rand -hex 32` | Independent 64-char random secret per environment for CSRF token hashing |
| `COOKIE_SAMESITE` | `lax` (or `none` if cross-site HTTPS origin) | Use `lax` when frontend proxies `/api` or shares same top-level site; use `none` with `APP_ENV=production` (`Secure=true`) only if frontend and API sit on distinct domains |
| `LOG_LEVEL` | `INFO` | Avoid debug request body logging |

### Frontend (`apps/web`)

| Variable | Example / Requirement | Notes |
|---|---|---|
| `VITE_API_BASE_URL` | `/api/v1` (same-origin proxy) or `https://api-staging.example.com/api/v1` | Baked in at Vite build time |

---

## 3. Staging Provisioning & Release Procedure

### Option A — Managed Cloud Hosts (Vercel + Render + Managed PostgreSQL)

1. Provision a **Managed PostgreSQL 16** instance for staging (`sims_staging`).
2. Deploy `apps/api` using [render.yaml](../render.yaml) (pre-deploy `uv run alembic upgrade head`, health check `/api/v1/health`).
3. Deploy `apps/web` to Vercel using Root Directory `apps/web` and [vercel.json](../apps/web/vercel.json). Set `CORS_ORIGINS` on the API to the exact HTTPS Vercel staging URL.
4. Seed fictional non-production staging data once using the production-guarded CLI:
   ```bash
   APP_ENV=staging DATABASE_URL="<staging-db-url>" uv run python -m app.cli.seed_staging
   ```
   *(This script raises an error and exits `1` if `APP_ENV` is `production` or `prod`.)*

### Option B — Full Containerized Local Staging Stack

To boot the production-mode Nginx + Vite bundle + `APP_ENV=staging` FastAPI + PostgreSQL 16 stack locally via Docker Compose:

```powershell
docker compose -f docker-compose.staging.yml up -d --build
```

Then seed fictional UAT accounts/products inside the running API container:

```powershell
docker exec sims-staging-api python -m app.cli.seed_staging
```

---

## 4. Production Deployment Sequence

1. Confirm tagged release candidate on `main` and completed staging UAT sign-off.
2. Confirm a fresh managed PostgreSQL backup/snapshot exists.
3. Run backward-compatible Alembic migrations (`uv run alembic upgrade head`).
4. Deploy API and verify `GET /api/v1/health` returns `{"status":"ok","database":"ok"}` over HTTPS.
5. Bootstrap the **first and only initial Administrator** once (do **not** run `seed_staging` in production):
   ```bash
   APP_ENV=production DATABASE_URL="<prod-db-url>" uv run python -m app.cli.bootstrap_admin \
     --email "<admin-email>" \
     --full-name "<admin-name>" \
     --password "<strong-initial-password>"
   ```
6. Deploy frontend static build and verify Section 17.5 Production Smoke-Test Checklist.

---

## 5. Rollback Policy

- If an API or frontend deployment regresses, **roll back only the application/frontend release version** to the previous known-good image/deployment.
- Prefer additive Alembic migrations so older code versions remain safe during rollback.
- **Never restore an old database backup as a routine application rollback**, as doing so discards valid stock movements posted after the snapshot. Database restoration is a disaster-recovery procedure requiring project owner approval.
