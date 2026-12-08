# Simple Inventory Management System (SIMS) — User Guide

**Audience:** Inventory Staff and Authorized Daily Operators  
**Release:** Version 1.0  
**Updated:** 2026-12-08

---

## 1. Signing In & First-Login Password Rotation

1. Open SIMS in your web browser (`/login`).
2. Enter the **Email address** and temporary/assigned **Password** provided by your Administrator, then click **Sign In**.
3. If your account is flagged as **Password change required** (`must_change_password`), SIMS directs you automatically to `/change-password`. Enter your current temporary password and set a new password (minimum **8 characters**) before accessing inventory screens.
4. Always click **Sign Out** in the sidebar footer when finishing work on a shared workstation.

---

## 2. Dashboard (`/dashboard`)

After signing in, the **Dashboard** displays:

- **Total Products:** Total count of active products in the catalogue.
- **Total Quantity on Hand:** Combined physical unit count across active products *(unit count, not currency/monetary valuation)*.
- **Low Stock:** Active products with `quantity_on_hand > 0` and `quantity_on_hand <= minimum_stock_level`.
- **Out of Stock:** Active products with `quantity_on_hand = 0.00`.
- **Products Needing Attention:** Quick table ordered with **Out of Stock** first, linking directly to **Stock In** or product details.
- **Recent Stock Movements:** Latest 10 posted stock-in and stock-out entries with user attribution.

---

## 3. Product Catalogue (`/products`)

1. **Browse, Search & Filter:** Filter active or archived items by SKU/product name/category text, lifecycle state, or stock status (`In Stock`, `Low Stock`, `Out of Stock`).
2. **Add Product (`/products/new`):**
   - Enter a **SKU / Product Code** (trimmed and uppercased automatically; must be unique).
   - Enter **Product Name**, optional **Category**, **Unit of Measure** (for example `piece`, `box`, `ream`, `bottle`), **Minimum Stock Level** (`0.00` or greater), and optional **Description**.
   - Every newly created product begins with `0.00` quantity on hand.
3. **Edit Product (`/products/{id}/edit`):** Update product metadata or minimum stock levels. **Current stock quantity cannot be edited directly here**; all balance changes must flow through Stock In or Stock Out so the ledger stays auditable.

---

## 4. Recording Stock Movements (`/stock-in`, `/stock-out`)

1. **Stock In (`/stock-in`):**
   - Select an active product, enter a positive **Quantity** (up to 2 decimal places, strictly `> 0.00`), and optionally add a **Reference Note** (for example `"Opening balance"` when recording approved initial stock, or `"Supplier delivery #104"`).
   - Submit **Submit Stock In**. The banner displays the updated `quantity_on_hand`.
2. **Stock Out (`/stock-out`):**
   - Select an active product, check the displayed **Available on Hand** panel, enter a positive **Quantity** and optional **Reference Note**, and click **Submit Stock Out**.
   - The server verifies available balance atomically under database row locking. Requests greater than current stock are rejected (`Insufficient stock...`) without changing the balance.
3. **Corrections:** Posted stock movements are immutable and cannot be edited or deleted. If an incorrect quantity was submitted, contact your Administrator or post a compensating Stock In / Stock Out entry with a clear explanatory note.

---

## 5. Low-Stock Monitoring (`/low-stock`) & Reports (`/reports`)

1. **Low Stock (`/low-stock`):** View all active items needing replenishment, switch between **All Attention Items**, **Low Stock Only**, and **Out of Stock Only**, and jump straight to **Stock In**. Each status badge includes both an icon and clear text label rather than relying on color alone.
2. **Reports (`/reports`):**
   - **Current Inventory Report:** Displays active SKU, product name, category, unit, current quantity, minimum stock level, and status breakdown.
   - **Stock Transaction Report:** Filter immutable movement history by **Date From** / **Date To** (UTC dates), **Product**, and **Movement Type** (`Stock In` / `Stock Out`) to view period totals (`Total Stock In`, `Total Stock Out`, and `Net Unit Change`).
   - *(Note: CSV file export is excluded from SIMS Version 1.0 by approved project scope.)*

---

## 6. Profile (`/profile`) & Mobile Navigation

- Open **My Profile** to inspect your role (`Administrator` or `Inventory Staff`) and rotate your password voluntarily.
- On tablet and mobile screens, use the top-left menu button (**Open navigation menu**) to open or close the navigation drawer.
