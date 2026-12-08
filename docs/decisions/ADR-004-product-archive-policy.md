# ADR-004: Product Archive (Soft Delete) Policy

**Status:** Accepted  
**Date:** 2026-12-08  
**Project:** Simple Inventory Management System (SIMS)  

---

## Context

Proposal requirement `REQ-03` includes the ability to delete product records that are no longer in use. However, physically deleting a product row that has `stock_transactions` would either fail due to foreign key constraints or orphan/corrupt historical inventory and transaction reports. Additionally, archiving a product that still holds positive stock on hand would silently remove live inventory from dashboard totals and active stock reports.

## Decision

Implement product deletion as an **Administrator-only soft-delete / archive operation** (`DELETE /api/v1/products/{product_id}`):

1. **Authorization:** Only `ADMIN` users may archive products. `INVENTORY_STAFF` requests to archive receive `HTTP 403`.
2. **Zero-Balance Pre-Condition:** A product can only be archived when `quantity_on_hand == 0.00`. If stock remains (`quantity_on_hand > 0.00`), the API rejects the archive request (`HTTP 400` or `409`) so the user must first clear the remaining balance via a recorded `STOCK_OUT` movement.
3. **State Transition & History Preservation:**
   - Archiving sets `products.is_active = false` and updates `updated_at`.
   - Physical `DELETE` of product rows is prohibited once referenced by `stock_transactions` (enforced by `ON DELETE RESTRICT` foreign keys); MVP standardizes on archiving across all products for consistent UX and auditability.
   - Record an `audit_logs` entry (`action = "PRODUCT_ARCHIVED"`, `entity_type = "product"`, `entity_id = product_id`, `actor_user_id = current_admin.id`).
4. **Visibility & Operational Rules for Archived Products:**
   - Excluded from default active product lists, dashboard active totals, low-stock monitoring, and Stock In / Stock Out product selectors.
   - Attempted stock movements targeting an archived product are rejected.
   - Historical `stock_transactions` and transaction reports continue to display the archived product's name/SKU accurately.
   - UI labels the action **"Archive Product"** and presents a confirmation dialog explaining that it removes the product from active inventory while preserving historical records.

## Alternatives Considered

1. **Hard physical SQL `DELETE` with cascade:** Rejected because cascading deletes would erase historical stock movements and invalidate past period reports.
2. **Allowing archive with non-zero stock:** Rejected because dashboard `Total Products` / `Total Quantity on Hand` and active inventory reports would diverge from physical stock still sitting in the supply room.
3. **Allowing `INVENTORY_STAFF` to archive products:** Rejected to protect product catalog integrity and limit lifecycle removal to administrators.

## Consequences

- **Positive:** 100% referential integrity for `stock_transactions` and historical reports, no hidden live inventory on archived items, and clear audit logging of retired products.
- **Negative / Trade-offs:** Archived SKUs remain reserved in the `products` table (enforcing unique SKU history), and users must record a stock-out before archiving a discontinued item that still shows positive stock.

## References

- [End-to-End Implementation Plan — Section 10.6](../implementation-plan.md#106-product-archivingdeletion)
- [Requirements Baseline — Sections 4 & 5](../requirements.md#5-approved-business-rules--data-policies)
- [ADR-002: Database and Data Model](./ADR-002-database-and-data-model.md)
