# ADR-001: Modular Monolith Application Architecture & Tech Stack

**Status:** Accepted  
**Date:** 2026-12-08  
**Project:** Simple Inventory Management System (SIMS)  

---

## Context

The Simple Inventory Management System serves a single small store, office, or supply room with core capabilities: authentication, dashboard summaries, product management, atomic stock-in/stock-out tracking, low-stock monitoring, basic reports (without CSV export in v1.0), and administrator user management. The team needs an architecture that keeps business rules and authorization centralized on the server, avoids operational overhead disproportionate to the MVP scale, and separates frontend and backend cleanly.

## Decision

Adopt a **modular monolith** architecture composed of one React Single-Page Application (`apps/web`), one Python FastAPI REST API (`apps/api`), and one PostgreSQL relational database:

1. **Frontend (`apps/web`):**
   - **React + TypeScript + Vite + Tailwind CSS**, using accessible UI primitives (**Radix UI / shadcn/ui**) and **Recharts** only where charts add operational clarity.
   - Organized by application shell and domain features: `app/`, `components/`, `components/layout/`, `features/{auth,dashboard,products,stock,low-stock,reports,users}/`, and `lib/`.
   - All inventory data access flows exclusively through the backend REST API (`/api/v1/...`). No database credentials or direct DB calls exist in browser code.

2. **Backend (`apps/api`):**
   - **Python + FastAPI + Pydantic + SQLAlchemy + Alembic**.
   - Strictly layered internal module boundaries:
     - `api/routes/` — thin HTTP transport handlers, request parsing, auth dependencies.
     - `schemas/` — Pydantic request/response contracts and OpenAPI generation.
     - `services/` — business rules (stock-in/out atomicity, low-stock classification, archiving preconditions, report aggregation).
     - `repositories/` — SQLAlchemy query and persistence methods.
     - `models/` — relational SQLAlchemy models, constraints, and indexes.
     - `core/` — configuration, password/session security, RBAC dependencies, structured error handling, logging.
   - Do **not** introduce microservices, message brokers/queues, Redis, Kubernetes, or event streaming for MVP v1.0.

## Alternatives Considered

1. **Microservices / distributed services:** Rejected because splitting auth, products, stock, and reporting into separate services adds network latency, distributed transaction complexity, and deployment overhead without scaling benefit for a small supply room.
2. **All-in-one full-stack framework (e.g., Next.js server actions):** Rejected in favor of a dedicated Python + FastAPI backend to keep clear separation between the React UI and typed REST/OpenAPI backend services.
3. **Direct browser-to-database access (e.g., Supabase client SDK + RLS):** Rejected to avoid duplicating authorization logic or mixing session systems; all rules reside cleanly in FastAPI services.

## Consequences

- **Positive:** Simple local development, single transactional boundary in PostgreSQL for stock movements, clear layer separation, automatic OpenAPI contract generation, and low operational cost.
- **Negative / Trade-offs:** Two runtimes/build toolchains (Node/Vite for frontend, Python/FastAPI for backend) must be maintained in CI and deployment, requiring explicit CORS and cookie configuration across origins.

## References

- [End-to-End Implementation Plan — Sections 6 & 7](../implementation-plan.md#6-recommended-technology-stack)
- [Requirements Baseline](../requirements.md)
- [Development Standards](../development-standards.md)
