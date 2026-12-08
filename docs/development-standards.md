# Simple Inventory Management System (SIMS) — Development Standards & Engineering Playbook

**Document type:** Engineering Standards & Delivery Playbook  
**Project:** Simple Inventory Management System (SIMS)  
**Date:** 2026-12-08  
**Status:** Approved Standard  

---

## 1. Target Repository Structure

Phase 1 will scaffold the repository to match this layout:

```text
simple-inventory-management-system/
├── apps/
│   ├── web/                        # React + Vite + TypeScript + Tailwind CSS
│   │   ├── src/
│   │   │   ├── app/                # Router, providers, route guards, error boundary
│   │   │   ├── components/         # Shared UI primitives & layout shell
│   │   │   │   └── layout/
│   │   │   ├── features/           # auth, dashboard, products, stock, low-stock, reports, users
│   │   │   ├── lib/                # Typed API client, CSRF/error helpers, decimal formatting
│   │   │   ├── styles/             # Tailwind & CSS tokens
│   │   │   └── tests/              # Vitest + React Testing Library setup & specs
│   │   ├── public/
│   │   └── package.json
│   └── api/                        # Python + FastAPI + SQLAlchemy + Alembic
│       ├── app/
│       │   ├── api/
│       │   │   └── routes/         # Thin HTTP routers (/api/v1/...)
│       │   ├── core/               # Settings, Argon2id/session auth, RBAC, logging, exceptions
│       │   ├── db/                 # Engine, session factory, base metadata
│       │   ├── models/             # SQLAlchemy 2.0 ORM models & constraints
│       │   ├── repositories/       # Parameterized database queries
│       │   ├── schemas/            # Pydantic v2 request/response contracts
│       │   ├── services/           # Business rules (atomic stock engine, archive, reports)
│       │   └── main.py
│       ├── migrations/             # Alembic versioned migrations
│       ├── tests/                  # Pytest unit & PostgreSQL integration tests
│       └── pyproject.toml
├── docs/                           # Phase 0 baseline, ADRs, backlog, guides
├── .github/
│   └── workflows/                  # GitHub Actions CI
├── .env.example                    # Template variable names only (never real secrets)
├── .gitignore
├── docker-compose.yml              # Local dev + isolated test PostgreSQL
└── README.md
```

---

## 2. Backend Coding Conventions (`apps/api`)

- **Runtime & Libraries:** Python 3.12+ (target repo uses Python 3.14 locally), FastAPI, Pydantic v2, SQLAlchemy 2.0, Alembic, `argon2-cffi` (or vetted Argon2id wrapper), `psycopg` (v3).
- **Formatting, Linting & Typing:** Enforce formatting and lint rules with **Ruff** (`ruff check`, `ruff format --check`) and static type checking (`mypy` or `pyright`) configured in `pyproject.toml`.
- **Strict Layering:**
  - `api/routes/` handlers must remain thin: parse inputs, apply FastAPI auth/RBAC dependencies (`get_current_active_user`, `require_admin`), delegate to `services/`, and return Pydantic schemas.
  - `services/` own all domain logic (stock arithmetic, `SELECT ... FOR UPDATE` transactions, zero-balance archive validation, low-stock classification, audit logging).
  - `repositories/` encapsulate SQLAlchemy queries using parameterized ORM/Core statements—never string-concatenated SQL.
- **Decimal Safety:** Represent all quantities with `decimal.Decimal` in Python and `NUMERIC(12,2)` in PostgreSQL. Never convert inventory quantities to `float`.
- **Standardized Error Format:** Return a consistent JSON envelope for all HTTP and domain errors without stack traces or SQL leaks:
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
- **API Pagination & Sorting:** List endpoints must accept `page`, `page_size` (capped at a safe maximum, e.g., `100`), `sort_by`, and `sort_order`. Validate `sort_by` against an explicit allowlist per endpoint.

---

## 3. Frontend Coding Conventions (`apps/web`)

- **Stack & Package Management:** React + TypeScript (`strict: true`), Vite, Tailwind CSS, Radix UI / shadcn/ui primitives, Recharts (only where helpful). Use **`npm`** with committed `package-lock.json`.
- **Linting & Formatting:** Enforce ESLint, TypeScript (`tsc --noEmit`), and Prettier checks in CI.
- **Typed API Client:** Centralize `fetch` calls in `src/lib/` with `credentials: "include"`, automatic CSRF header forwarding for mutations, and typed parsing of the backend `{ error: { code, message, details, request_id } }` envelope.
- **UI State Completeness:** Every data-driven screen must explicitly handle:
  1. Loading skeleton state
  2. Empty state with helpful next action
  3. Inline field validation errors
  4. Server error banner with retry action
  5. Mutation in-flight lock (disable submit buttons to avoid duplicate requests)
- **Accessibility Rules:**
  - Every input has a visible `<label>` (placeholders are not labels).
  - Preserve visible keyboard focus rings across sidebar, tables, dialogs, and buttons.
  - Status badges (In Stock, Low Stock, Out of Stock) must always display text and icon alongside color.
  - Confirmation dialogs for destructive/irreversible actions (`Archive Product`, `Deactivate User`) must explain their exact effect.

---

## 4. Git Workflow & Branching

- **`main` branch:** Production-ready baseline. Direct unreviewed commits to `main` are avoided once the project skeleton is initialized; work lands via short-lived branches and pull requests.
- **Branch Naming:**
  - `feat/<short-topic>` (e.g., `feat/phase-3-auth-rbac`)
  - `fix/<short-topic>`
  - `docs/<short-topic>`
  - `chore/<short-topic>`
- **Pull Request & CI Gate:** Every PR must pass GitHub Actions CI (frontend lint/type/unit/build + backend lint/type/unit/PostgreSQL integration + migration check) before merge. Keep PRs scoped to a single milestone or cohesive slice.

---

## 5. Testing Requirements

SIMS uses a **test pyramid** built strictly on PostgreSQL parity:

| Layer | Tooling | Scope & Rules |
|---|---|---|
| **Backend Unit Tests** | `pytest` | Pure domain rules: low-stock classification, decimal quantity parsing/validation, SKU normalization, report boundary logic, RBAC predicates |
| **Backend Integration Tests** | `pytest` + **Docker Compose PostgreSQL** | Real HTTP + DB tests against an **isolated PostgreSQL test database** reset between test runs. **Never use SQLite for automated tests.** Covers auth/sessions/CSRF, RBAC 401/403, unique SKU conflicts, atomic stock-in/out, concurrent stock-out row-locking tests, archive zero-balance & history retention, pagination/filtering, and report reconciliation |
| **Frontend Component Tests** | `vitest` + `@testing-library/react` | Role-based sidebar visibility, form validation & disabled submit states, loading/empty/error states, archive confirmation dialog, accessible table/form labels |
| **End-to-End Browser Tests** | `playwright` | All 10 critical browser journeys & Section 14.5 acceptance scenarios in a dedicated clean browser profile; verify zero uncaught console errors or unexpected failed network calls |

### Definition of Done (DoD)
A feature or milestone item is **not done** until:
1. Backend validation, RBAC authorization, and PostgreSQL constraints/migrations are implemented.
2. Frontend UI handles loading, empty, validation, error, and accessible states.
3. Unit, PostgreSQL integration, and component tests (plus E2E for milestone completion) pass locally and in CI.
4. No secrets, debug logs, or out-of-scope features were introduced.

---

## 6. Security & Configuration Hygiene

- **Secrets:** Store all runtime secrets in local `.env` (git-ignored) or hosting provider secret managers. Commit `.env.example` with variable names and safe placeholder descriptions only.
- **Authentication & Sessions:**
  - Hash passwords with **Argon2id**.
  - Store only hashed session tokens in `user_sessions`.
  - Use `HttpOnly`, `SameSite`, and `Secure` (staging/prod) cookies with CSRF enforcement on state-changing requests.
  - Never store auth tokens or secrets in `localStorage`, `sessionStorage`, HTML, or URL query parameters.
- **Logging:** Log authentication failures, request correlation IDs, and administrative audit events (`audit_logs`) without logging passwords, cookies, CSRF tokens, or sensitive request bodies.
- **XSS & Injection Defense:** Escape all user-entered product names, descriptions, and `reference_note` strings (relying on React escaping and avoiding unsafe raw HTML rendering); parameterize all SQL via SQLAlchemy.

---

## 7. Milestone-by-Milestone Execution Protocol

Every implementation milestone follows this disciplined loop:

1. **Inspect:** Review current workspace structure, relevant docs (`requirements.md`, `backlog.md`, ADRs), and existing test commands.
2. **Scope:** State the exact milestone ID/items and acceptance criteria being implemented—avoid unrelated refactors or scope creep (no CSV export, barcode/RFID, AI, or sales modules).
3. **Test-First / Co-Developed Tests:** Write or update unit, PostgreSQL integration, and component tests covering both happy paths and negative/RBAC/boundary cases.
4. **Implement:** Build backend models/migrations/repositories/services/routes and frontend components/pages cleanly within the layered structure.
5. **Verify:** Run focused tests, full backend Pytest suite (against Docker PostgreSQL), full frontend Vitest + typecheck + lint + Vite build, and migration checks.
6. **Security & Consistency Review:** Verify server-side RBAC, decimal precision, atomic locking, error formatting, and documentation alignment.
7. **Report:** Summarize changed files, exact commands run and observed results, and readiness for the next milestone.
