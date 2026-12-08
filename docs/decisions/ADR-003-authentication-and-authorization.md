# ADR-003: Backend-Managed Cookie Sessions, Argon2id & Server-Side RBAC

**Status:** Accepted  
**Date:** 2026-12-08  
**Project:** Simple Inventory Management System (SIMS)  

---

## Context

SIMS protects operational inventory data with two distinct roles: **Administrator (`ADMIN`)** and **Inventory Staff (`INVENTORY_STAFF`)**. Requirements mandate immediate access revocation when a staff account is deactivated, no reliance on browser-side UI hiding for security, protection against credential theft/XSS token exfiltration, and safe initial administrator setup without public admin registration.

## Decision

1. **Backend-Managed Server-Side Sessions via Cookies:**
   - Authentication is handled exclusively by the FastAPI backend; do not mix external auth providers with local sessions.
   - On login (`POST /api/v1/auth/login`), the server generates a cryptographically random session token, stores only its cryptographic hash in `user_sessions` (with `user_id`, `expires_at`, `created_at`, `revoked_at`), and sets a cookie with `HttpOnly`, `SameSite` (`Lax` or `Strict`), and `Secure` (enabled in staging/production HTTPS).
   - Logout (`POST /api/v1/auth/logout`) revokes the server-side session record and clears the cookie.
   - **CSRF Protection:** All state-changing requests (`POST`, `PATCH`, `DELETE`) authenticated via cookies must pass CSRF validation.

2. **Password Hashing & Credential Lifecycle:**
   - Passwords are hashed using **Argon2id**. Plaintext passwords are never persisted or logged.
   - Login endpoints are rate-limited and return generic credential error messages so attackers cannot enumerate valid emails.
   - Newly provisioned user accounts default to `must_change_password = true`, requiring password change on first login before normal workspace access.
   - Initial `ADMIN` creation uses a controlled, one-time CLI/bootstrap operation; public administrator self-registration is prohibited.

3. **Server-Side RBAC & Immediate Revocation:**
   - Centralized FastAPI dependencies (`get_current_active_user`, `require_admin`) verify on every protected request that the session is valid, unexpired, unrevoked, and that `user.is_active` is `true`.
   - Deactivating a user (`is_active = false`) revokes active sessions and blocks access on the very next request.
   - Role permissions:
     - `ADMIN`: full access including `/users` management, product archiving (`DELETE /products/{id}`), and audit review.
     - `INVENTORY_STAFF`: dashboard, view/create/update products (cannot archive), stock-in/out, low-stock, reports, own profile/password change.
   - Actor identity (`performed_by`, `actor_user_id`) is always derived from the server-side session—never trusted from client payloads. Sensitive administrative actions (user creation/deactivation/role changes, product archiving) are recorded in `audit_logs`.

## Alternatives Considered

1. **Stateless JWTs stored in `localStorage`:** Rejected because `localStorage` is exposed to XSS and stateless JWTs cannot be revoked immediately without adding a revocation/session store anyway.
2. **External Auth Provider (e.g., Supabase Auth) with mixed local logic:** Rejected to keep a single, self-contained, auditable authentication model inside FastAPI.
3. **Restricting `INVENTORY_STAFF` from creating/updating products:** Rejected for MVP baseline per proposal workflow where staff maintain product records alongside stock movements, while keeping destructive/admin actions (`archive`, `users`) strictly `ADMIN`-only.

## Consequences

- **Positive:** Instant session revocation on logout or account deactivation, immunity to `localStorage` token theft, strict backend authorization boundaries, and full auditability.
- **Negative / Trade-offs:** Every authenticated request incurs a lightweight `user_sessions` + `users` lookup, and cross-origin frontend/API deployments require explicit `CORS` credential settings and CSRF handling.

## References

- [End-to-End Implementation Plan — Sections 4 & 15](../implementation-plan.md#4-users-roles-and-permissions)
- [Requirements Baseline — Section 4](../requirements.md#4-approved-role--permission-matrix)
- [ADR-005: Hosting and Deployment](./ADR-005-hosting-and-deployment.md)
