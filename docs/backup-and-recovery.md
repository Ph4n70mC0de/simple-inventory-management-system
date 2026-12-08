# Simple Inventory Management System (SIMS) — Backup & Recovery Guide

**Document type:** Operations & Disaster Recovery Runbook  
**Project:** Simple Inventory Management System (SIMS)  
**Updated:** 2026-12-08

---

## 1. Recovery Objectives

Per [ADR-005](./decisions/ADR-005-hosting-and-deployment.md) and Section 16.1 of the Implementation Plan, SIMS targets:

- **RPO (Recovery Point Objective):** **24 hours** maximum acceptable data loss (daily automated managed PostgreSQL snapshots + pre-release manual snapshot before schema migrations).
- **RTO (Recovery Time Objective):** **4 hours** maximum service restoration window.

Access to database snapshots and dump files is restricted to authorized administrators via the managed PostgreSQL provider console and encrypted storage.

---

## 2. Manual Logical Backup & Restore Procedures

Use PostgreSQL 16 `pg_dump` (custom compressed format `-Fc`) and `pg_restore`:

### Create Verified Dump

```bash
pg_dump "$DATABASE_URL" -Fc --no-owner -f "sims_backup_$(date -u +%Y%m%dT%H%M%SZ).dump"
```

### Restore into Isolated Verification or Recovery Database

> **Warning:** Never restore a historical database dump onto live Production merely to roll back an application code deploy — always roll back the application version first. Database restore is a disaster-recovery procedure requiring Project Owner approval because movements recorded after the snapshot timestamp would be lost.

```bash
createdb -O sims sims_recovery
pg_restore -d "$RECOVERY_DATABASE_URL" --no-owner --exit-on-error sims_backup_YYYYMMDDTHHMMSSZ.dump
```

### Post-Restore Integrity & Ledger Parity Queries

Run both queries after any restore rehearsal or disaster recovery event:

```sql
SELECT 'users' AS tbl, COUNT(*) FROM users
UNION ALL SELECT 'products', COUNT(*) FROM products
UNION ALL SELECT 'stock_transactions', COUNT(*) FROM stock_transactions
UNION ALL SELECT 'audit_logs', COUNT(*) FROM audit_logs
ORDER BY tbl;

SELECT
  COALESCE((SELECT SUM(quantity_on_hand) FROM products), 0.00) AS total_product_balance,
  COALESCE((
    SELECT SUM(CASE WHEN transaction_type = 'STOCK_IN' THEN quantity ELSE -quantity END)
    FROM stock_transactions
  ), 0.00) AS ledger_net;
```

Confirm `total_product_balance = ledger_net` before directing live traffic to the restored database.

---

## 3. Recorded Restore Rehearsal Evidence

| Field | Recorded Value |
|---|---|
| **Rehearsal Date** | 2026-12-08 (`Phase 8`, `P8-05`) |
| **Environment** | Non-production Docker PostgreSQL `16.16` (`sims-db-test`, DB `sims_test` -> `sims_restore_check`) |
| **Backup File Size** | `14.8K` (`/tmp/sims_rehearsal.dump`) |
| **Measured Restore Duration** | **`0.41 seconds`** *(well within 4-hour RTO)* |
| **Row-Count Parity (`sims_test` vs `sims_restore_check`)** | Exact match: `users=2`, `products=1`, `stock_transactions=2`, `audit_logs=2` |
| **Ledger Parity on Restored DB** | `total_product_balance = 4.00`, `ledger_net = 4.00` |
| **Cleanup** | Dropped `sims_restore_check` and removed temporary dump file |

---

## 4. Ongoing Verification Schedule (Phase 11)

- Verify automated daily managed PostgreSQL backup status weekly.
- Repeat a non-production restore rehearsal before major schema migrations and at least quarterly post-launch, recording date, duration, and parity output here.
