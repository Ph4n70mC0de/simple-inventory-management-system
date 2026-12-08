# Simple Inventory Management System (SIMS) — Administrator Guide

**Audience:** System Administrators  
**Release:** Version 1.0  
**Updated:** 2026-12-08

---

## 1. Initial Administrator Provisioning

Public administrator self-registration is intentionally disabled. Provision the first and only initial Administrator account once during environment setup via the CLI:

```bash
cd apps/api
uv run python -m app.cli.bootstrap_admin \
  --email "admin@your-organization.com" \
  --full-name "System Administrator" \
  --password "<strong-password-min-8-chars>"
```

- Fails safely (`ADMIN_ALREADY_EXISTS`) once an active or existing Administrator exists.
- Never run `app.cli.seed_staging` in Production; that command is strictly for non-production UAT/staging and refuses execution when `APP_ENV=production`.

---

## 2. Managing User Accounts (`/users`)

Only authenticated users with the `ADMIN` role can view `/users` or call `/api/v1/users*` endpoints (`INVENTORY_STAFF` users receive HTTP `403 FORBIDDEN`).

- **Create User (`Add User`):** Enter Full Name, Email (lowercased automatically), Role (`Inventory Staff` or `Administrator`), and a **Temporary Password** (minimum 8 characters). Newly created accounts always set `must_change_password = true`, requiring the user to pick their own password at first login.
- **Update Role:** Change another user's role between `Inventory Staff` and `Administrator`.
- **Reset Temporary Password (`Reset Password`):** Issues a new temporary password, marks `must_change_password = true`, and **immediately revokes all active sessions** for that user.
- **Deactivate / Reactivate:** Click **Deactivate** and confirm in the dialog to revoke all active sessions immediately (`401 UNAUTHORIZED` on their very next API call) while preserving historical `stock_transactions.performed_by` attribution.
- **Safety Guards:** Administrators cannot deactivate or demote their own account (`SELF_MODIFICATION_NOT_ALLOWED`), and the system prevents removing the last active Administrator (`LAST_ACTIVE_ADMIN`).

---

## 3. Product Archiving Policy (`/products/{id}`)

SIMS never physically deletes products that could orphan movement history or reports:

- Only **Administrators** see and can trigger **Archive Product** (from the product detail view).
- A product **must have `quantity_on_hand = 0.00`** before archiving (`NON_ZERO_STOCK_CANNOT_ARCHIVE`). If stock remains, record a Stock Out movement to clear the balance first.
- Archived products are removed from default active lists, dashboard KPI counts, and Stock In/Out dropdowns, while remaining visible when filtering `Active Filter: Archived` and inside historical reports and transaction ledgers.

---

## 4. Audit History & Operational Security Responsibilities

- **Audit Log Coverage (`audit_logs`):** Records sensitive actions including `ADMIN_BOOTSTRAPPED`, `USER_CREATED`, `USER_PROFILE_UPDATED`, `USER_ROLE_UPDATED`, `USER_DEACTIVATED`, `USER_REACTIVATED`, `USER_PASSWORD_RESET`, and `PRODUCT_ARCHIVED`. Passwords, hashes, and session secrets are **never** stored in `audit_logs.details` or application logs.
- **Stock Corrections:** Because `stock_transactions` is append-only/immutable, instruct staff to post a compensating Stock In or Stock Out transaction referencing the original note whenever a data-entry mistake must be corrected.
- **Periodic Checks (Phase 11 Cadence):** Review `audit_logs` periodically for unexpected role changes or deactivations, rotate compromised user passwords immediately via **Reset Password**, and verify managed PostgreSQL backups and restore drills using [Backup & Recovery Guide](./backup-and-recovery.md).
