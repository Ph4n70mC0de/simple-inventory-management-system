# Simple Inventory Management System (SIMS) — UX Architecture, Wireframes & Visual Design System

**Document type:** UX Architecture & Visual Design Specification  
**Project:** Simple Inventory Management System (SIMS)  
**Baseline release:** MVP / Version 1.0  
**Date:** 2026-12-08  
**Status:** Approved Phase 2 Specification  

---

## 1. Sitemap and Route Map

| Route | View | Authentication | Role Access | Purpose |
|---|---|---|---|---|
| `/login` | Sign In | Public | All | Email/password login form with generic error banner |
| `/change-password` | Force / Update Password | Authenticated | All | Mandatory first-login password change when `must_change_password = true` |
| `/dashboard` | Dashboard | Authenticated | `ADMIN`, `INVENTORY_STAFF` | Summary unit counts, low-stock attention list, recent activity, role-aware quick actions |
| `/products` | Products Catalogue | Authenticated | `ADMIN`, `INVENTORY_STAFF` | Searchable, filterable, sortable, paginated product list |
| `/products/new` | Add Product | Authenticated | `ADMIN`, `INVENTORY_STAFF` | Create new product master record (`quantity_on_hand` starts at `0.00`) |
| `/products/:id` | Product Detail | Authenticated | `ADMIN`, `INVENTORY_STAFF` | Product master data, current balance, status badge, movement history, admin archive button |
| `/products/:id/edit` | Edit Product | Authenticated | `ADMIN`, `INVENTORY_STAFF` | Update SKU, name, category, unit, description, minimum stock level (no direct quantity edit) |
| `/stock-in` | Stock In | Authenticated | `ADMIN`, `INVENTORY_STAFF` | Record incoming stock (`STOCK_IN`) and view recent receipts |
| `/stock-out` | Stock Out | Authenticated | `ADMIN`, `INVENTORY_STAFF` | Record outgoing stock (`STOCK_OUT`) with live available-stock check |
| `/low-stock` | Low Stock Monitor | Authenticated | `ADMIN`, `INVENTORY_STAFF` | Active items separated/filtered by `Out of Stock` and `Low Stock` |
| `/reports` | Inventory & Transaction Reports | Authenticated | `ADMIN`, `INVENTORY_STAFF` | Current inventory summary + date/product/type-filtered transaction report (no CSV export in v1.0) |
| `/users` | User Management | Authenticated | **`ADMIN` only** | List users, create staff accounts, update role/active status |
| `/profile` | My Profile | Authenticated | `ADMIN`, `INVENTORY_STAFF` | Account summary and voluntary password change |

Root `/` redirects to `/dashboard` for authenticated users and `/login` for unauthenticated visitors. Direct navigation by `INVENTORY_STAFF` to `/users` renders an access-denied fallback or redirects, backed by `HTTP 403` enforcement on `/api/v1/users*`.

---

## 2. Sidebar Navigation & Role Visibility Matrix

> **Security note:** Hiding administration links for `INVENTORY_STAFF` is strictly a UX convenience. FastAPI enforces role authorization independently on every endpoint.

| Group | Menu Item | Route | `ADMIN` | `INVENTORY_STAFF` |
|---|---|---|---|---|
| **Main** | Dashboard | `/dashboard` | Visible | Visible |
| **Inventory** | Products | `/products` | Visible | Visible |
| **Inventory** | Stock In | `/stock-in` | Visible | Visible |
| **Inventory** | Stock Out | `/stock-out` | Visible | Visible |
| **Monitoring** | Low Stock | `/low-stock` | Visible | Visible |
| **Monitoring** | Reports | `/reports` | Visible | Visible |
| **Administration** | User Management | `/users` | Visible | **Hidden** |
| **Account** | My Profile | `/profile` | Visible | Visible |
| **Account** | Sign Out | Action button | Visible | Visible |

---

## 3. Responsive Application Shell Layout

### 3.1 Desktop (`>= 1024px`, `lg` breakpoint)

```text
+--------------------+----------------------------------------------------------+
| SIMS v1.0          | Top Header: Page Title | Description     [Primary Action] |
|--------------------|----------------------------------------------------------|
| MAIN               |                                                          |
|  > Dashboard       |  Main Content Area (#main-content)                       |
| INVENTORY          |  - Max width container, 24px padding, 16px-24px gaps     |
|    Products        |  - Responsive 1/2/4-column summary grids                 |
|    Stock In        |  - Accessible tables with horizontal scroll fallback     |
|    Stock Out       |                                                          |
| MONITORING         |                                                          |
|    Low Stock       |                                                          |
|    Reports         |                                                          |
| ADMINISTRATION*    |                                                          |
|    User Management |                                                          |
|--------------------|                                                          |
| Account            |                                                          |
|  My Profile        |                                                          |
|  [User Name / Role]|                                                          |
|  [Sign Out]        |                                                          |
+--------------------+----------------------------------------------------------+
* Administration group shown to ADMIN only. Fixed sidebar width: 256px (w-64).
```

### 3.2 Tablet & Mobile (`< 1024px`)

```text
+-----------------------------------------------+
| [Menu]  SIMS       Page Title   [Quick Action]|
+-----------------------------------------------+
| Main Content Area (#main-content)             |
| - Single-column stacked cards & full-width    |
|   form inputs                                 |
| - Tables wrap in overflow-x-auto container    |
+-----------------------------------------------+

When [Menu] is activated:
+--------------------------+--------------------+
| [role="dialog" Drawer]   | Dimmed Backdrop    |
| SIMS v1.0           [X]  | (click closes)     |
| Grouped Navigation Links | (Escape closes)    |
| User Summary + Sign Out  |                    |
+--------------------------+--------------------+
```

---

## 4. Screen Wireframes & Page Acceptance Checklists

### 4.1 Login (`/login`) & Force Password Change (`/change-password`)
- **Layout:** Centered single card (`max-w-md`) on neutral page background; no sidebar.
- **Fields (Login):** Email address (`type="email"`, visible `<label>`), Password (`type="password"`, visible `<label>`), Sign In button (disabled with loading spinner while submitting).
- **Fields (Force Password Change):** Current password, New password, Confirm new password, Save Password button.
- **Acceptance:** Missing/invalid credentials display generic error banner (`"Invalid email or password."`) without revealing account existence; inactive accounts receive generic/access-denied guidance.

### 4.2 Dashboard (`/dashboard`)
- **Quick Actions Header:** `Stock In`, `Stock Out`, `Add Product` (all visible to `ADMIN` and `INVENTORY_STAFF`).
- **4 Summary Cards:**
  1. `Total Products` — active product count.
  2. `Total Quantity on Hand` — total unit count across active products (explicitly labeled as unit count, not currency).
  3. `Low Stock` — active products with `0 < quantity_on_hand <= minimum_stock_level`.
  4. `Out of Stock` — active products with `quantity_on_hand == 0.00`.
- **Sections:**
  - *Products Needing Attention* table (Product Name/SKU, Current Qty, Min Level, `StatusBadge`, quick link to Detail / Stock In).
  - *Recent Stock Movements* list/table (Timestamp, Product, Type `STOCK_IN`/`STOCK_OUT`, Quantity, Performed By).

### 4.3 Products List (`/products`), Product Form (`/products/new`, `/products/:id/edit`), and Detail (`/products/:id`)
- **List Controls:** Search input (SKU/name), Active/Archived filter (default Active), Stock Status filter (`All`, `In Stock`, `Low Stock`, `Out of Stock`), Sort selector, Pagination controls.
- **Form Fields (Add/Edit):**
  - `SKU` (required, trimmed & normalized, unique)
  - `Product Name` (required)
  - `Category` (optional)
  - `Unit of Measure` (required, e.g., `piece`, `box`, `ream`, `bottle`)
  - `Minimum Stock Level` (required, decimal `>= 0.00`)
  - `Description` (optional)
  - **Rule:** Ordinary Edit Product form never exposes an editable `Quantity on Hand` input; current stock is displayed read-only with guidance to use Stock In / Stock Out.
- **Product Detail (`/products/:id`):** Shows master fields, `StatusBadge`, read-only `Quantity on Hand`, shortcuts to Stock In / Stock Out (if active), recent product movements, and **Archive Product** button (`ADMIN` only).

### 4.4 Stock In (`/stock-in`) & Stock Out (`/stock-out`)
- **Form Controls:** Active product selector (with current `quantity_on_hand` & unit displayed), Quantity (`decimal > 0.00`, 2 decimal places), Reference Note (optional, max 500 chars), Submit button locked during submission.
- **Feedback:** Success banner announces the recorded movement and the new authoritative balance returned by the backend; `409 INSUFFICIENT_STOCK` displays the exact error banner with backend `available_quantity`.
- **History Section:** Paginated/filterable recent movements table below or linked from the workflow.

### 4.5 Low Stock (`/low-stock`)
- **Tabs / Filter:** `All Attention`, `Out of Stock` (`0.00`), `Low Stock` (`0 < qty <= min_level`).
- **Row Columns:** SKU, Product Name, Unit, Quantity on Hand, Minimum Level, `StatusBadge`, Actions (`View`, `Record Stock In`).

### 4.6 Reports (`/reports`)
- **Two Report Sections / Views:**
  1. **Current Inventory Report:** Active products with SKU, Name, Category, Unit, Quantity on Hand, Minimum Level, and `StatusBadge`.
  2. **Stock Transaction Report:** Filterable by `Date From`, `Date To`, `Product`, and `Movement Type` (`ALL`, `STOCK_IN`, `STOCK_OUT`); displays period totals (`Total Stock In`, `Total Stock Out`) and paginated movement rows.
- **Scope Rule:** CSV export is explicitly omitted in v1.0 per [Requirements Baseline](./requirements.md).

### 4.7 User Management (`/users` — `ADMIN` only) & My Profile (`/profile`)
- **Users Table:** Full Name, Email, Role (`ADMIN` / `INVENTORY_STAFF`), Account Status (`Active` / `Inactive`), Must Change Password badge, Actions (`Edit Role / Status`, `Deactivate` / `Reactivate`).
- **Create User Dialog/Form:** Full Name, Email, Role, Temporary Initial Password (`must_change_password` defaults to `true`).
- **My Profile:** Read-only identity details (`full_name`, `email`, `role`) + voluntary Change Password form.

---

## 5. Standard Interaction States & Approved Copy

### 5.1 Required Page States
Every data-driven screen must implement all five states:
1. **Loading:** Structural `LoadingSkeleton` matching card/table layout with `aria-busy="true"`.
2. **Empty:** `EmptyState` icon, plain-language explanation, and primary action CTA where permitted.
3. **Validation Error:** Inline field error under the offending control (`role="alert"`, linked via `aria-describedby`).
4. **Server Error:** Page-level `AlertBanner` (`variant="error"`) displaying a safe user message, optional `request_id`, and a `Retry` action.
5. **In-Flight Submission:** Submit button shows `disabled` + `aria-busy="true"` + loading indicator to prevent double posting.

### 5.2 Approved Copy for Critical & Destructive Actions

- **Archive Product Confirmation (`ADMIN` only):**
  - Title: `Archive product "{name}"?`
  - Description: `Archiving removes this product from active inventory lists and Stock In/Out selectors while preserving all historical stock movements and reports. Only products with 0.00 quantity on hand can be archived.`
  - Confirm CTA: `Archive Product` (`danger` variant)
- **Deactivate User Confirmation (`ADMIN` only):**
  - Title: `Deactivate user "{fullName}"?`
  - Description: `Deactivating this account immediately ends any active sessions and prevents the user from signing in until reactivated by an administrator. Past transaction history remains attributed to this account.`
  - Confirm CTA: `Deactivate Account` (`danger` variant)
- **Insufficient Stock Error (`409 INSUFFICIENT_STOCK`):**
  - Banner / Inline Message: `Insufficient stock for this stock-out request. Available quantity is {available_quantity} {unit}.`

---

## 6. Design Tokens & Accessibility Standards

### 6.1 Visual Tokens (`apps/web/src/styles/index.css`)
- **Surface & Text:** Page background `#f8fafc` (`slate-50`), Card/Sidebar surface `#ffffff`, Border `#e2e8f0` (`slate-200`), Primary text `#0f172a` (`slate-900`), Muted text `#475569` (`slate-600`).
- **Primary Action:** `#1d4ed8` (`blue-700`, hover `#1e40af` `blue-800`) with white foreground (`>= 4.5:1` contrast).
- **Semantic Status Tokens:**
  - `IN_STOCK`: Emerald/Green (`#15803d` text on `#ecfdf5` surface, check-circle icon)
  - `LOW_STOCK`: Amber (`#b45309` text on `#fffbeb` surface, alert-triangle icon)
  - `OUT_OF_STOCK`: Red (`#b91c1c` text on `#fef2f2` surface, x-circle / alert-octagon icon)
  - `ARCHIVED`: Slate (`#475569` text on `#f1f5f9` surface, archive icon)
- **Typography & Geometry:** System sans-serif UI stack (`Inter, system-ui, sans-serif`), `tabular-nums` for all stock quantities and counts, `0.5rem` (`rounded-lg`) card/input radius, `2px` blue focus ring (`focus-visible:outline-2 focus-visible:outline-blue-700`).

### 6.2 Accessibility Checklist
- [x] Skip-to-content link (`#main-content`) present in `AppShell`.
- [x] Persistent `<label htmlFor>` on every form control (no placeholder-only labels).
- [x] Status indicators always pair **text + Lucide icon + color**.
- [x] Keyboard-navigable sidebar, buttons, forms, and `ConfirmDialog` (`Escape` dismisses, `aria-modal="true"`).
- [x] Tested at desktop (`1280px+`) and mobile (`375px`) widths without clipped controls.
