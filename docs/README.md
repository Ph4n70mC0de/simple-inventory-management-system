# Simple Inventory Management System (SIMS) — Documentation Index

**Project:** Simple Inventory Management System (SIMS)  
**Release:** MVP / Version 1.0  
**Phase Status:** Version 1.0 Release Candidate & Handover Package Complete *(Awaiting Hosted Deployment & Owner Sign-Off)*  
**Date:** 2026-12-08  

---

## 1. Documentation Index

| Document | Purpose |
|---|---|
| [End-to-End Implementation Plan](./implementation-plan.md) | Complete master technical implementation plan archived verbatim from kickoff |
| [Requirements Baseline & Scope Register](./requirements.md) | Traceability matrix (`REQ-01..09`), user stories, approved `ADMIN`/`INVENTORY_STAFF` permission matrix, business rules, non-functional requirements, and resolved Appendix A decisions |
| [Prioritized MVP Backlog](./backlog.md) | Milestone-by-milestone delivery plan (`Phase 0` through `Phase 11`), acceptance criteria, and phase exit gates |
| [Development Standards & Playbook](./development-standards.md) | Repository layout, React/TS & FastAPI/SQLAlchemy conventions, PostgreSQL-only testing standards, security hygiene, and milestone execution workflow |
| [UX Architecture & Design System](./ux-design-system.md) | Sitemap, role navigation matrix, responsive shell layout, screen wireframes, design tokens, and approved destructive-action copy |
| [ADR-001: Application Architecture](./decisions/ADR-001-application-architecture.md) | Modular monolith (React/Vite/TS + FastAPI/Pydantic/SQLAlchemy/Alembic + PostgreSQL) |
| [ADR-002: Database & Data Model](./decisions/ADR-002-database-and-data-model.md) | PostgreSQL parity (no SQLite tests), `NUMERIC(12,2)` precision, atomic `SELECT ... FOR UPDATE` stock ledger, constraints, and opening-balance convention |
| [ADR-003: Authentication & Authorization](./decisions/ADR-003-authentication-and-authorization.md) | Backend-managed `HttpOnly` cookie sessions (`user_sessions`), CSRF protection, Argon2id, admin bootstrap, and server-side RBAC |
| [ADR-004: Product Archive Policy](./decisions/ADR-004-product-archive-policy.md) | Admin-only soft-delete archiving requiring `quantity_on_hand == 0.00` while preserving movement history |
| [ADR-005: Hosting & Deployment](./decisions/ADR-005-hosting-and-deployment.md) | Managed PostgreSQL + separate frontend/API hosts, dev/staging/prod isolation, CI/CD, backups, and RPO 24h / RTO 4h targets |
| [Phase 8 Hardening Report](./phase-8-hardening-report.md) | Security headers, RBAC/CSRF matrix, Playwright E2E evidence, index/N+1 verification, and `pg_dump`/`pg_restore` rehearsal |
| [Deployment & Environment Guide](./deployment.md) | Vercel, Render, Docker Compose staging, environment variables, pre-deploy migrations, and rollback runbook |
| [Staging UAT Checklist](./staging-uat-checklist.md) | Section 14.5 14-scenario Acceptance Test Matrix verification and external staging sign-off gate |
| [User Guide](./user-guide.md) | Daily operator walkthrough for login, dashboard, products, stock-in/out, low stock, and reports |
| [Administrator Guide](./admin-guide.md) | Initial bootstrap CLI, `/users` management, archive policy, compensating stock entries, and audit review |
| [Backup & Recovery Guide](./backup-and-recovery.md) | RPO/RTO targets, logical `pg_dump`/`pg_restore` steps, ledger parity SQL, and rehearsal evidence |
| [Release Notes v1.0.0 & Readiness](./release-notes-v1.0.md) | Included MVP features, Section 17.5 smoke checklist, Section 25 readiness checklist, and Phase 11 maintenance cadence |

---

## 2. Locked Baseline Summary

- **Frontend:** React + Vite + TypeScript + Tailwind CSS + accessible primitives (Radix UI / shadcn/ui) + Recharts (only where useful)
- **Backend:** Python + FastAPI + Pydantic + SQLAlchemy + Alembic
- **Database:** PostgreSQL across all environments — Docker Compose PostgreSQL with isolated test DB for local development and automated tests (**SQLite prohibited for tests**); managed PostgreSQL in staging/production
- **Authentication & Sessions:** Backend-managed `HttpOnly`, `SameSite`, `Secure` (staging/prod) cookie sessions (`user_sessions` storing hashed tokens) + CSRF protection + Argon2id + controlled admin bootstrap + `must_change_password` on newly created accounts
- **RBAC:** `ADMIN` (full access including users & product archiving) and `INVENTORY_STAFF` (dashboard, create/update products, stock-in/out, low-stock, reports, own profile)
- **Inventory Rules:** Unique trimmed `sku`, `NUMERIC(12,2)` quantities, opening balances recorded as documented movements, atomic `SELECT ... FOR UPDATE` updates to `products` + immutable `stock_transactions`, `0 < qty <= minimum_stock_level` low-stock threshold, `0.00` out-of-stock threshold, zero-balance archive rule
- **Reports & Exclusions:** Current inventory & filtered transaction reports in v1.0 (**CSV export deferred**; online selling, payments, supplier purchasing, AI/ML, barcode/RFID/hardware, multi-branch, and mobile apps excluded)
- **Operations:** Separate frontend/API/DB hosting, GitHub Actions CI, non-production restore rehearsal before launch, initial targets **RPO = 24 hours** / **RTO = 4 hours**

---

## 3. Phase 0 Exit-Gate Checklist

- [x] Master implementation plan archived verbatim in `docs/implementation-plan.md`
- [x] All Appendix A open decisions resolved and documented with zero contradictions
- [x] Requirements baseline (`REQ-01..09`), role permission matrix, and explicit scope exclusions documented in `docs/requirements.md`
- [x] Prioritized milestone backlog (`Phase 0`–`Phase 11`) with acceptance criteria and exit gates documented in `docs/backlog.md`
- [x] All five Architecture Decision Records (`ADR-001`–`ADR-005`) authored and marked `Accepted`
- [x] Engineering conventions, Git workflow, PostgreSQL-only test parity, and security standards documented in `docs/development-standards.md`
- [x] **Phase 1 Complete:** Git repository initialized, `apps/web` & `apps/api` skeletons built and verified, Docker Compose PostgreSQL (`sims-db` / `sims-db-test`) healthy, Alembic configured, and GitHub Actions CI added
- [x] **Phase 2 Complete:** UX specification (`docs/ux-design-system.md`), Tailwind design tokens, accessible UI primitives, responsive role-aware `AppShell`, and component tests passing
- [x] **Phase 3 Complete:** PostgreSQL schema migrations (`users`, `user_sessions`, `products`, `stock_transactions`, `audit_logs`), Argon2id cookie-session auth, CSRF protection, rate limiting, admin bootstrap CLI, server-side RBAC, and live Login/Password/Profile UI
- [x] **Phase 4 Complete:** Product CRUD, SKU normalization & duplicate check, search/filter/pagination, admin-only zero-balance archiving with audit logs, and Products UI/tests passing
- [x] **Phase 5 Complete:** Atomic `SELECT ... FOR UPDATE` stock-in/out engine, immutable ledger endpoints, opening-balance support, real PostgreSQL concurrency/reconciliation tests, and Stock In / Stock Out / Movement History UI
- [x] **Phase 6 Complete:** Consolidated `GET /api/v1/dashboard/summary` and `GET /api/v1/low-stock` endpoints, live Dashboard summary cards/attention table/recent movements, `/low-stock` separated filter UI, and fixture reconciliation tests
- [x] **Phase 7 Complete:** `GET /api/v1/reports/inventory` and `GET /api/v1/reports/transactions` (without CSV export in v1.0), complete `ADMIN`-only user management (`GET/POST /api/v1/users`, `PATCH /api/v1/users/{id}`) with immediate session revocation and audit logs, `/reports` and `/users` UI, and PostgreSQL integration & component tests
- [x] **Phase 8 Complete:** Security headers & DB timeout hardening, comprehensive PostgreSQL RBAC/CSRF/SQLi/XSS/index/N+1 integration tests (`36 passed`), full-journey Playwright E2E suite across desktop & mobile viewports, non-production `pg_dump`/`pg_restore` rehearsal (`0.41s`), and [Phase 8 Hardening Report](./phase-8-hardening-report.md)
- [x] **Phase 9 (Engineering & Release Candidate UAT):** Multi-stage Dockerfiles (`apps/api/Dockerfile`, `apps/web/Dockerfile`), Vercel/Render configs (`apps/web/vercel.json`, `render.yaml`), `docker-compose.staging.yml`, production-guarded `app.cli.seed_staging` CLI + tests, full Section 14.5 UAT Playwright suite (`test:uat` -> 14/14 scenarios passed against compiled `dist/` + `APP_ENV=staging`), [Deployment Guide](./deployment.md), and [Staging UAT Checklist](./staging-uat-checklist.md)
- [x] **Phase 10 (Handover Package & Smoke-Check Tooling):** Section 21 handover docs ([User Guide](./user-guide.md), [Administrator Guide](./admin-guide.md), [Deployment Guide](./deployment.md), [Backup & Recovery Guide](./backup-and-recovery.md), [Release Notes v1.0.0](./release-notes-v1.0.md)), non-destructive `app.cli.smoke_check` CLI + tests, and Section 17.5 / Section 25 checklists
- [ ] **Next step (External Operations):** Provision cloud Staging & Production hosts, obtain Project Owner UAT sign-off, run `app.cli.smoke_check` against live Production HTTPS URL, and train designated staff/administrators
