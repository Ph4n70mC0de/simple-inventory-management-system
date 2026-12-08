# ADR-005: Hosting, Environment Isolation, CI/CD & Backup Recovery

**Status:** Accepted  
**Date:** 2026-12-08  
**Project:** Simple Inventory Management System (SIMS)  

---

## Context

SIMS is built for a small store, office, or supply room with a small team. Infrastructure must be straightforward to maintain, affordable, secure over HTTPS, consistent between local development/CI and production, and backed by verified backup and recovery procedures without requiring dedicated DevOps or container orchestration clusters.

## Decision

1. **Managed Hosting Topology (Separate Frontend, API, and Database):**
   - **Frontend (`apps/web`):** Static/CDN web hosting on **Vercel** (or equivalent).
   - **API (`apps/api`):** Managed Python application host on **Render, Railway, Fly.io** (or equivalent).
   - **Database:** **Managed PostgreSQL** (e.g., **Supabase-hosted PostgreSQL** or equivalent managed PostgreSQL service) in a compatible region to the API host to minimize query latency.
   - **Local Development & CI:** **Docker Compose** runs local PostgreSQL (plus an isolated test database for Pytest). GitHub Actions runs lint, type checks, unit/component tests, and PostgreSQL integration tests on every pull request.

2. **Environment & Secret Isolation:**
   - Maintain three distinct environments: **Local Development**, **Staging**, and **Production**.
   - Never share database credentials, session secrets, or data across environments. Staging uses fictional test data only; production holds live operational data.
   - Store all secrets in each hosting provider's secret manager / environment configuration. Commit `.env.example` templates only—never real `.env` files.
   - Enforce HTTPS in staging and production, with strict `CORS` allowlists restricted to the deployed frontend origin(s).

3. **Migrations, Deployment & Rollback Strategy:**
   - Apply versioned **Alembic** migrations during the release procedure before rolling out new API code, favoring backward-compatible additive migrations.
   - If an application release fails, roll back the frontend/API deployment version. **Never automatically restore an old database backup as a routine application rollback**, as that discards valid stock movements posted since the backup.

4. **Backup, Restore Verification & Recovery Targets:**
   - Enable automated managed PostgreSQL backups on the production database.
   - Establish initial operational recovery targets (subject to formal owner sign-off):
     - **RPO (Recovery Point Objective):** **24 hours** maximum acceptable data loss.
     - **RTO (Recovery Time Objective):** **4 hours** target service restoration time.
   - Conduct and document a **non-production backup/restore rehearsal** during Phase 8 before production launch.

## Alternatives Considered

1. **Self-managed VPS + manual PostgreSQL + Nginx:** Rejected because OS patching, TLS renewal, and manual backup scripting increase operational risk for a small team compared to managed hosts.
2. **Kubernetes / multi-region container clusters:** Rejected as unnecessary complexity and cost for a single store/office MVP.

## Consequences

- **Positive:** Low operational maintenance, automatic TLS/CDN delivery for React assets, managed PostgreSQL backups, and deterministic CI validation before merges to `main`.
- **Negative / Trade-offs:** Cross-origin deployment (frontend host vs. API host) requires careful HTTPS, `CORS` (`allow_credentials=True`), and `SameSite` cookie configuration, which must be verified in Staging (Phase 9).

## References

- [End-to-End Implementation Plan — Sections 6, 7.4, 16.1 & 17](../implementation-plan.md#17-deployment-and-release-management)
- [Development Standards](../development-standards.md)
- [ADR-003: Authentication and Authorization](./ADR-003-authentication-and-authorization.md)
