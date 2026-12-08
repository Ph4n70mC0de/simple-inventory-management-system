import { expect, test, type Page } from "@playwright/test";

const SCREENSHOT_DIR = "test-results/phase-8-screenshots";

function attachRuntimeMonitors(page: Page) {
  const runtimeErrors: string[] = [];

  page.on("pageerror", (error) => {
    runtimeErrors.push(`pageerror: ${error.message}`);
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      // Allow browser resource error logs tied to expected negative API status checks (401/403/409)
      const text = msg.text();
      if (
        !text.includes("status of 401") &&
        !text.includes("status of 403") &&
        !text.includes("status of 409")
      ) {
        runtimeErrors.push(`console.error: ${text}`);
      }
    }
  });

  page.on("response", (response) => {
    if (response.status() >= 500) {
      runtimeErrors.push(`HTTP ${response.status()} at ${response.url()}`);
    }
  });

  return runtimeErrors;
}

test.describe.serial("SIMS Critical MVP E2E Journeys", () => {
  test("Journeys 1-8: login, staff creation, product XSS/SKU checks, stock-in/out, low stock, and reports", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const runtimeErrors = attachRuntimeMonitors(page);

    // 1. Anonymous visitor redirected to /login
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
    await expect(page.getByRole("heading", { name: "Sign In" })).toBeVisible();

    // Keyboard navigation reaches email input and Sign In button cleanly
    await page.keyboard.press("Tab");
    await expect(page.getByLabel(/Email/i)).toBeFocused();

    // 2. Invalid credentials produce generic server error
    await page.getByLabel(/Email/i).fill("admin@e2e.sims.local");
    await page.getByLabel(/Password/i).fill("WrongPassword!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByRole("alert")).toContainText(/invalid/i);

    // 3. Valid Administrator login reaches /dashboard
    await page.getByLabel(/Password/i).fill("AdminE2EPass1!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();

    // Verify no tokens or secrets stored in localStorage / sessionStorage
    const storageDump = await page.evaluate(() => ({
      local: Object.keys(window.localStorage),
      session: Object.keys(window.sessionStorage),
    }));
    expect(storageDump.local).toHaveLength(0);
    expect(storageDump.session).toHaveLength(0);

    // 4. Create Inventory Staff account in /users
    await page.getByRole("link", { name: "User Management" }).click();
    await expect(page).toHaveURL(/\/users$/);
    await page.getByRole("button", { name: "Add User" }).click();
    await page.getByLabel(/Full Name/i).fill("Sam Staff E2E");
    await page.getByLabel(/Email Address/i).fill("staff@e2e.sims.local");
    await page.locator("#create-role").selectOption("INVENTORY_STAFF");
    await page.getByLabel(/Temporary Password/i).fill("StaffTemp123!");
    await page.getByRole("button", { name: "Create User" }).click();
    await expect(page.getByText(/Created account for Sam Staff E2E/i)).toBeVisible();

    // 5. Add product with XSS-like characters and validate negative/duplicate checks
    await page.getByRole("link", { name: "Products" }).click();
    await expect(page).toHaveURL(/\/products$/);
    await page.getByRole("link", { name: "Add Product" }).click();
    await expect(page).toHaveURL(/\/products\/new$/);

    await page.getByLabel(/SKU \/ Product Code/i).fill("sku-paper-01");
    await page.getByLabel(/Product Name/i).fill("A4 Paper <img src=x onerror=window.__xss=1>");
    await page.getByLabel(/Category/i).fill("Office Supplies");
    await page.getByLabel(/Unit of Measure/i).fill("ream");
    await page.getByLabel(/Minimum Stock Level/i).fill("-5.00");
    await page.getByRole("button", { name: "Create Product" }).click();
    await expect(page.getByText(/non-negative number/i)).toBeVisible();

    await page.getByLabel(/Minimum Stock Level/i).fill("5.00");
    await page.getByRole("button", { name: "Create Product" }).click();
    await expect(page).toHaveURL(/\/products\/[0-9a-f-]+$/);
    await expect(page.getByText("SKU-PAPER-01", { exact: true })).toBeVisible();
    await expect(
      page.evaluate(() => (window as unknown as { __xss?: unknown }).__xss),
    ).resolves.toBeUndefined();

    // Duplicate SKU rejected cleanly
    await page.goto("/products/new");
    await page.getByLabel(/SKU \/ Product Code/i).fill("SKU-PAPER-01");
    await page.getByLabel(/Product Name/i).fill("Duplicate Paper");
    await page.getByLabel(/Unit of Measure/i).fill("ream");
    await page.getByLabel(/Minimum Stock Level/i).fill("2.00");
    await page.getByRole("button", { name: "Create Product" }).click();
    await expect(page.getByRole("alert")).toContainText(/already exists/i);

    await page.goto("/products");
    await page.screenshot({ path: `${SCREENSHOT_DIR}/desktop-products.png`, fullPage: true });

    // 6. Stock In 10.00 reams -> balance becomes 10.00
    await page.getByRole("link", { name: "Stock In" }).click();
    await expect(page).toHaveURL(/\/stock-in$/);
    const productSelectIn = page.getByLabel(/^Product/i);
    const paperOptionValue = await productSelectIn
      .locator("option", { hasText: "SKU-PAPER-01" })
      .getAttribute("value");
    expect(paperOptionValue).toBeTruthy();
    await productSelectIn.selectOption(paperOptionValue!);
    await page.getByLabel(/^Quantity/i).fill("10.00");
    await page.getByLabel(/Reference Note/i).fill("Initial supply receipt");
    await page.getByRole("button", { name: "Submit Stock In" }).click();
    await expect(page.getByText(/New quantity on hand: 10\.00 ream/i)).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/desktop-stock-in.png`, fullPage: true });

    // 7. Excessive Stock Out (25.00) rejected, then valid Stock Out (6.00) leaves 4.00 (LOW_STOCK)
    await page.getByRole("link", { name: "Stock Out" }).click();
    await expect(page).toHaveURL(/\/stock-out$/);
    await page.getByLabel(/^Product/i).selectOption(paperOptionValue!);
    await page.getByLabel(/^Quantity/i).fill("25.00");
    await page.getByRole("button", { name: "Submit Stock Out" }).click();
    await expect(page.getByRole("alert")).toContainText(/Insufficient stock/i);
    await page.screenshot({ path: `${SCREENSHOT_DIR}/desktop-stock-out.png`, fullPage: true });

    await page.getByLabel(/^Quantity/i).fill("6.00");
    await page.getByLabel(/Reference Note/i).fill("Issued to front desk");
    await page.getByRole("button", { name: "Submit Stock Out" }).click();
    await expect(page.getByText(/New quantity on hand: 4\.00 ream/i)).toBeVisible();

    // 8. Verify Low Stock & Dashboard metrics reconcile
    await page.getByRole("link", { name: "Low Stock" }).click();
    await expect(page).toHaveURL(/\/low-stock$/);
    await expect(page.getByText("SKU-PAPER-01").first()).toBeVisible();
    await expect(page.getByText("Low Stock", { exact: true }).first()).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/desktop-low-stock.png`, fullPage: true });

    await page.getByRole("link", { name: "Dashboard" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText("SKU-PAPER-01").first()).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/desktop-dashboard.png`, fullPage: true });

    // 9. Reports verification (Inventory & date-filtered Transactions; zero CSV button)
    await page.getByRole("link", { name: "Reports" }).click();
    await expect(page).toHaveURL(/\/reports$/);
    await expect(page.getByRole("button", { name: /csv/i })).toHaveCount(0);
    await expect(
      page.getByRole("table", { name: "Current active inventory report" }),
    ).toContainText("SKU-PAPER-01");

    await page.getByRole("tab", { name: "Stock Transaction Report" }).click();
    await expect(page.getByText("1 stock-in records")).toBeVisible();
    await expect(page.getByText("1 stock-out records")).toBeVisible();

    const todayUtc = new Date().toISOString().slice(0, 10);
    await page.getByLabel("Date From").fill(todayUtc);
    await page.getByLabel("Date To").fill(todayUtc);
    await page.getByLabel("Movement Type").selectOption("STOCK_IN");
    await page.getByRole("button", { name: "Apply Filters" }).click();
    await expect(page.getByText("1 stock-in records")).toBeVisible();
    await expect(page.getByText("0 stock-out records")).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/desktop-reports.png`, fullPage: true });

    // Sign out revokes session and blocks protected routes
    await page.getByRole("button", { name: "Sign Out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);

    expect(runtimeErrors).toEqual([]);
  });

  test("Journeys 9-10: staff password rotation, RBAC 403 enforcement, mobile drawer, and logout", async ({
    page,
  }) => {
    const runtimeErrors = attachRuntimeMonitors(page);

    // 1. Staff logs in with temporary password -> mandatory rotation flow
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login");
    await page.getByLabel(/Email/i).fill("staff@e2e.sims.local");
    await page.getByLabel(/Password/i).fill("StaffTemp123!");
    await page.getByRole("button", { name: "Sign In" }).click();

    await expect(page).toHaveURL(/\/change-password$/);
    await page.locator("#current-password").fill("StaffTemp123!");
    await page.locator("#new-password").fill("StaffFinal123!");
    await page.locator("#confirm-password").fill("StaffFinal123!");
    await page.getByRole("button", { name: "Save Password" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // 2. Staff navigation hides User Management; direct /users blocked and API returns 403
    await expect(page.getByRole("link", { name: "User Management" })).toHaveCount(0);
    await page.goto("/users");
    await expect(page.getByRole("alert")).toContainText(/Administrator permissions are required/i);

    const apiStatus = await page.evaluate(async () => {
      const response = await fetch("/api/v1/users", { credentials: "include" });
      return response.status;
    });
    expect(apiStatus).toBe(403);

    // 3. Mobile viewport (390x844): drawer navigation works cleanly without horizontal overflow
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard");
    await expect(page.getByRole("heading", { level: 1, name: "Dashboard" })).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/mobile-dashboard.png`, fullPage: true });

    await page.getByRole("button", { name: "Open navigation menu" }).click();
    const drawer = page.getByRole("dialog", { name: "Navigation menu" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("link", { name: "Reports" }).click();
    await expect(page).toHaveURL(/\/reports$/);
    await expect(page.getByRole("heading", { level: 1, name: "Reports" })).toBeVisible();
    await page.screenshot({ path: `${SCREENSHOT_DIR}/mobile-reports.png`, fullPage: true });

    const hasPageOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasPageOverflow).toBe(false);

    // Sign out from mobile drawer and confirm protected route redirects to /login
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    await page
      .getByRole("dialog", { name: "Navigation menu" })
      .getByRole("button", { name: "Sign Out" })
      .click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/reports");
    await expect(page).toHaveURL(/\/login$/);

    expect(runtimeErrors).toEqual([]);
  });
});
