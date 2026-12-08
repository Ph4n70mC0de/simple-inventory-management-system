# ADR-002: PostgreSQL Schema, Quantity Precision & Atomic Stock Ledger

**Status:** Accepted  
**Date:** 2026-12-08  
**Project:** Simple Inventory Management System (SIMS)  

---

## Context

Manual inventory tracking suffers from lost records, calculation errors, and missed low-stock items. Digital stock tracking must guarantee that concurrent stock-out requests cannot drive inventory negative, every balance change has an immutable audit trail, fractional or measurable units (as well as whole units) are represented accurately without floating-point rounding drift, and automated tests catch real database constraint and locking behavior.

## Decision

1. **PostgreSQL Everywhere (No SQLite Testing):**
   - Use **PostgreSQL** across all environments: **Docker Compose PostgreSQL** for local development, an **isolated PostgreSQL test database** (reset between test runs) for automated tests, and **managed PostgreSQL** for staging/production.
   - **SQLite is explicitly prohibited for automated tests** so that `NUMERIC(12,2)` behavior, `CHECK` constraints, `TIMESTAMPTZ`, `JSONB`, `RESTRICT` foreign keys, and row-level locking (`SELECT ... FOR UPDATE`) are verified against the true production database engine.

2. **Core Relational Tables:**
   - `users` — identity, lowercase unique `email`, Argon2id `password_hash`, `role` (`ADMIN` | `INVENTORY_STAFF`), `is_active`, `must_change_password`, timestamps.
   - `user_sessions` — hashed session token, `user_id` FK, expiry, creation, revocation state.
   - `products` — unique trimmed/normalized `sku`, `name`, optional `category`, required `unit`, optional `description`, `quantity_on_hand`, `minimum_stock_level`, `is_active`, timestamps.
   - `stock_transactions` — immutable movement ledger referencing `product_id` and `performed_by` (both `RESTRICT` FKs), `transaction_type` (`STOCK_IN` | `STOCK_OUT`), `quantity`, `quantity_before`, `quantity_after`, optional `reference_note`, `created_at`.
   - `audit_logs` — `actor_user_id`, `action`, `entity_type`, `entity_id`, `details` (`JSONB`), `created_at`.

3. **Exact Decimal Quantities & Constraints:**
   - Store all quantities as **`NUMERIC(12,2)`** (2 decimal places).
   - Enforce DB constraints: `quantity_on_hand >= 0`, `minimum_stock_level >= 0`, transaction `quantity > 0`, and `quantity_after >= 0`.
   - New products initialize `quantity_on_hand` to `0.00`. Ordinary product updates (`PATCH /api/v1/products/{id}`) must never overwrite `quantity_on_hand`.

4. **Atomic Concurrency-Safe Stock Movements & Immutable Ledger:**
   - Every `STOCK_IN` or `STOCK_OUT` locks the target product row inside a database transaction (`SELECT ... FOR UPDATE`), verifies `is_active = true` and (for `STOCK_OUT`) `quantity <= quantity_on_hand`, computes `quantity_before` and `quantity_after`, inserts an immutable `stock_transactions` record, and updates `products.quantity_on_hand` atomically.
   - Posted `stock_transactions` rows are never edited or deleted. Corrections are made by posting a new compensating movement with an explanatory `reference_note`.
   - Initial starting stock is recorded via a documented opening-balance movement convention (`STOCK_IN` with explicit opening-balance reference) so balances reconcile with the ledger.

5. **Consistent Low-Stock Rule (Active Products):**
   - **Out of stock:** `quantity_on_hand = 0.00`
   - **Low stock:** `quantity_on_hand > 0.00 AND quantity_on_hand <= minimum_stock_level`
   - **In stock:** `quantity_on_hand > minimum_stock_level`

## Alternatives Considered

1. **Integer-only quantities:** Rejected because small stores and supply rooms may track measurable quantities (e.g., `1.50` liters/meters/kg) alongside whole counts; `NUMERIC(12,2)` supports both safely.
2. **Floating-point (`FLOAT`/`DOUBLE`) quantities:** Rejected due to binary rounding errors in arithmetic and comparisons.
3. **SQLite for local/CI tests:** Rejected because SQLite differs in locking semantics (`SELECT ... FOR UPDATE`), strict `CHECK` enforcement, and PostgreSQL column types.
4. **Mutable transaction rows / direct balance editing:** Rejected because it destroys traceability and breaks balance reconciliation.

## Consequences

- **Positive:** Strong ACID guarantees against negative stock under concurrent requests, exact decimal arithmetic, complete movement traceability, and high confidence that tests mirror production SQL behavior.
- **Negative / Trade-offs:** Local development and CI require Docker/PostgreSQL running before integration tests execute, and users must correct input mistakes via compensating movements rather than inline edits.

## References

- [End-to-End Implementation Plan — Sections 10 & 11](../implementation-plan.md#11-database-design)
- [Requirements Baseline — Section 5](../requirements.md#5-approved-business-rules--data-policies)
- [ADR-004: Product Archive Policy](./ADR-004-product-archive-policy.md)
