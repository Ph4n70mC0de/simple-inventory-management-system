# Simple Inventory Management System (SIMS)

A web-based inventory management application for a single small store, office, or supply room. SIMS replaces manual notebook tracking with centralized digital product records, atomic stock-in/stock-out ledgers, low-stock and out-of-stock monitoring, basic inventory and transaction reports, and role-based access control (`ADMIN` and `INVENTORY_STAFF`).

---

## Architecture & Tech Stack

- **Frontend (`apps/web`):** React, TypeScript, Vite, Tailwind CSS, Vitest + React Testing Library
- **Backend (`apps/api`):** Python 3.12+, FastAPI, Pydantic, SQLAlchemy 2.0, Alembic, Argon2id, Pytest
- **Database:** PostgreSQL 16 (Docker Compose for local development and isolated automated testing; SQLite is not used for tests)
- **CI:** GitHub Actions (`.github/workflows/ci.yml`)

---

## Documentation

Start with [docs/README.md](docs/README.md) for the complete documentation index:

- [End-to-End Implementation Plan](docs/implementation-plan.md)
- [Requirements Baseline & Permission Matrix](docs/requirements.md)
- [Prioritized MVP Backlog](docs/backlog.md)
- [Development Standards & Playbook](docs/development-standards.md)
- [User Guide](docs/user-guide.md) · [Administrator Guide](docs/admin-guide.md)
- [Deployment Guide](docs/deployment.md) · [Backup & Recovery Guide](docs/backup-and-recovery.md)
- [Phase 8 Hardening Report](docs/phase-8-hardening-report.md) · [Staging UAT Checklist](docs/staging-uat-checklist.md) · [Release Notes v1.0.0](docs/release-notes-v1.0.md)
- Architecture Decision Records: [ADR-001](docs/decisions/ADR-001-application-architecture.md) · [ADR-002](docs/decisions/ADR-002-database-and-data-model.md) · [ADR-003](docs/decisions/ADR-003-authentication-and-authorization.md) · [ADR-004](docs/decisions/ADR-004-product-archive-policy.md) · [ADR-005](docs/decisions/ADR-005-hosting-and-deployment.md)

---

## Prerequisites

- **Docker** (with Docker Compose v2)
- **Python 3.12+** and **[uv](https://docs.astral.sh/uv/)**
- **Node.js 22+** and **npm**

---

## Local Development Setup

### 1. Environment Configuration

Copy the template environment files if you need custom local overrides (do **not** commit `.env` files):

- Root: `.env.example` → `.env`
- Backend: `apps/api/.env.example` → `apps/api/.env`
- Frontend: `apps/web/.env.example` → `apps/web/.env`

Default local PostgreSQL ports avoid `5432` conflicts by mapping:
- Local development PostgreSQL (`sims-db`): `127.0.0.1:5433` (`sims_dev`)
- Isolated test PostgreSQL (`sims-db-test`): `127.0.0.1:5434` (`sims_test`)

### 2. Start PostgreSQL via Docker Compose

```powershell
docker compose up -d --wait
docker compose ps
```

### 3. Backend Setup & Run (`apps/api`)

```powershell
cd apps/api
uv sync --dev
uv run alembic upgrade head
# One-time initial Administrator bootstrap:
uv run python -m app.cli.bootstrap_admin --email admin@sims.local --full-name "System Administrator" --password "ReplaceWithStrongPassword!"
uv run uvicorn app.main:app --reload --port 8000
```

Health check endpoint: `http://127.0.0.1:8000/api/v1/health`

### 4. Frontend Setup & Run (`apps/web`)

```powershell
cd apps/web
npm install
npm run dev
```

Frontend dev server: `http://127.0.0.1:5173` (proxies `/api` requests to `http://127.0.0.1:8000`).

---

## Quality & Verification Commands

### Backend (`apps/api`)

Requires `sims-db` (`5433`) and `sims-db-test` (`5434`) running via `docker compose up -d --wait`. Automated tests enforce PostgreSQL and reject SQLite URLs.

```powershell
cd apps/api
uv run ruff check .
uv run ruff format --check .
uv run mypy app tests
uv run alembic upgrade head
uv run pytest -v
```

### Frontend (`apps/web`)

```powershell
cd apps/web
npm run lint
npm run format:check
npm run typecheck
npm run test
npm run build
```

### Browser E2E, Staging Release Candidate & Production Smoke Checks

Requires Docker Compose PostgreSQL running (`sims-db-test` on port `5434`):

```powershell
# Full-journey browser E2E suite (test DB)
$env:APP_ENV = "test"
cd apps/api; uv run python -m app.cli.prepare_e2e
cd ../web; npm run test:e2e

# Staging Release Candidate UAT against compiled dist/ + APP_ENV=staging
$env:APP_ENV = "staging"
cd apps/api; uv run python -m app.cli.seed_staging --reset-test-db
cd ../web; npm run test:uat

# Containerized local staging stack
docker compose -f docker-compose.staging.yml up -d --build

# Read-only deployment smoke check (run against Staging/Production API URL)
cd apps/api; uv run python -m app.cli.smoke_check --base-url "https://<api-origin>"
```

---

## Repository Layout

```text
simple-inventory-management-system/
├── apps/
│   ├── api/                        # FastAPI backend, Alembic migrations, Pytest suite
│   └── web/                        # React + Vite + TypeScript frontend, Vitest suite
├── docs/                           # Requirements, backlog, ADRs, standards, master plan
├── .github/workflows/ci.yml        # GitHub Actions CI pipeline
├── .env.example                    # Template environment variables
├── .gitignore
├── docker-compose.yml              # Local dev + isolated test PostgreSQL
├── docker-compose.staging.yml      # Full containerized Staging stack (DB + API + Nginx SPA)
├── render.yaml                     # Render blueprint for apps/api
└── README.md
```

## Git Workflow

- `main` holds the baseline branch.
- Work in short-lived feature branches (`feat/*`, `fix/*`, `docs/*`, `chore/*`) and merge via pull requests after all CI checks pass.
