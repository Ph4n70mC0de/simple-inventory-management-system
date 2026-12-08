import { expect, test, type Page } from "@playwright/test";

function attachUatMonitors(page: Page) {
  const runtimeErrors: string[] = [];

  page.on("pageerror", (error) => {
    runtimeErrors.push(`pageerror: ${error.message}`);
  });

  page.on("console", (msg) => {
    if (msg.type() === "error") {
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

test.describe.serial("Section 14.5 Staging Release Candidate UAT Matrix", () => {
  test("verifies staging headers, invalid/inactive/valid login, SKU/stock/low-stock/archive lifecycle, and report date filters", async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    const runtimeErrors = attachUatMonitors(page);

    // Verify staging API readiness & HSTS security header through compiled Vite preview proxy
    const health = await page.request.get("/api/v1/health");
    expect(health.status()).toBe(200);
    expect(await health.json()).toEqual({ status: "ok", database: "ok" });
    expect(health.headers()["strict-transport-security"]).toContain("max-age=31536000");

    // Matrix 2: Invalid login -> generic error, no session created
    await page.goto("/login");
    await page.getByLabel(/Email/i).fill("admin.uat@sims-staging.example");
    await page.getByLabel(/Password/i).fill("IncorrectPassword!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByRole("alert")).toContainText(/Invalid email or password/i);
    await expect(page).toHaveURL(/\/login$/);

    // Matrix 3: Inactive user login -> access denied with identical generic error
    await page.getByLabel(/Email/i).fill("inactive.uat@sims-staging.example");
    await page.getByLabel(/Password/i).fill("InactiveUser1!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page.getByRole("alert")).toContainText(/Invalid email or password/i);
    await expect(page).toHaveURL(/\/login$/);

    // Matrix 1: Valid Administrator login -> Dashboard matches seeded fictional inventory (3 active, 24.00 units)
    await page.getByLabel(/Email/i).fill("admin.uat@sims-staging.example");
    await page.getByLabel(/Password/i).fill("StagingAdmin1!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);
    await expect(page.getByText("24.00", { exact: true }).first()).toBeVisible();

    // Matrix 4: Duplicate SKU rejected with clear conflict
    await page.goto("/products/new");
    await page.getByLabel(/SKU \/ Product Code/i).fill("UAT-IN-01");
    await page.getByLabel(/Product Name/i).fill("Duplicate UAT Paper");
    await page.getByLabel(/Unit of Measure/i).fill("ream");
    await page.getByLabel(/Minimum Stock Level/i).fill("5.00");
    await page.getByRole("button", { name: "Create Product" }).click();
    await expect(page.getByRole("alert")).toContainText(/already exists/i);

    // Matrix 5: Negative minimum stock level rejected by validation
    await page.getByLabel(/SKU \/ Product Code/i).fill("UAT-FLOW-01");
    await page.getByLabel(/Product Name/i).fill("UAT Lifecycle Notebook");
    await page.getByLabel(/Unit of Measure/i).fill("piece");
    await page.getByLabel(/Minimum Stock Level/i).fill("-1.00");
    await page.getByRole("button", { name: "Create Product" }).click();
    await expect(page.getByText(/non-negative number/i)).toBeVisible();

    // Create UAT-FLOW-01 with valid minimum level 3.00
    await page.getByLabel(/Minimum Stock Level/i).fill("3.00");
    await page.getByRole("button", { name: "Create Product" }).click();
    await expect(page).toHaveURL(/\/products\/[0-9a-f-]+$/);
    const detailUrl = page.url();
    await expect(page.getByText("UAT-FLOW-01", { exact: true })).toBeVisible();

    // Matrix 6: Stock-in positive quantity (5.00) -> balance becomes 5.00 and movement recorded
    await page.getByRole("link", { name: "Record Stock In" }).click();
    await expect(page).toHaveURL(/\/stock-in\?product_id=/);
    await page.getByLabel(/^Quantity/i).fill("5.00");
    await page.getByLabel(/Reference Note/i).fill("UAT receipt");
    await page.getByRole("button", { name: "Submit Stock In" }).click();
    await expect(page.getByText(/New quantity on hand: 5\.00 piece/i)).toBeVisible();

    // Matrix 8: Stock-out exceeds available balance (9.00) -> rejected cleanly
    await page.goto(detailUrl);
    await page.getByRole("link", { name: "Record Stock Out" }).click();
    await expect(page).toHaveURL(/\/stock-out\?product_id=/);
    await page.getByLabel(/^Quantity/i).fill("9.00");
    await page.getByRole("button", { name: "Submit Stock Out" }).click();
    await expect(page.getByRole("alert")).toContainText(/Insufficient stock/i);

    // Matrix 7 & 9: Stock-out 2.00 brings balance to 3.00 (minimum_stock_level -> Low Stock)
    await page.getByLabel(/^Quantity/i).fill("2.00");
    await page.getByLabel(/Reference Note/i).fill("UAT partial issue");
    await page.getByRole("button", { name: "Submit Stock Out" }).click();
    await expect(page.getByText(/New quantity on hand: 3\.00 piece/i)).toBeVisible();

    await page.getByRole("link", { name: "Low Stock" }).click();
    await expect(page).toHaveURL(/\/low-stock$/);
    await expect(page.getByText("UAT-FLOW-01").first()).toBeVisible();

    // Matrix 10: Stock-out remaining 3.00 brings quantity to 0.00 (Out of Stock)
    await page.goto(detailUrl);
    await page.getByRole("link", { name: "Record Stock Out" }).click();
    await page.getByLabel(/^Quantity/i).fill("3.00");
    await page.getByLabel(/Reference Note/i).fill("UAT final issue to zero");
    await page.getByRole("button", { name: "Submit Stock Out" }).click();
    await expect(page.getByText(/New quantity on hand: 0\.00 piece/i)).toBeVisible();

    await page.goto("/low-stock?status=OUT_OF_STOCK");
    await expect(page.getByText("UAT-FLOW-01").first()).toBeVisible();

    // Matrix 11: Archive product with zero balance preserves immutable movement history
    await page.goto(detailUrl);
    await page.getByRole("button", { name: "Archive Product" }).click();
    const confirmDialog = page.getByRole("dialog", { name: /Archive product/i });
    await expect(confirmDialog).toBeVisible();
    await confirmDialog.getByRole("button", { name: "Archive Product" }).click();
    await expect(page.getByText("Archived Product")).toBeVisible();
    await expect(page.getByText("UAT final issue to zero")).toBeVisible();
    await expect(page.getByText("UAT partial issue")).toBeVisible();
    await expect(page.getByText("UAT receipt")).toBeVisible();

    // Matrix 13: Report date & movement type filter returns matching transactions
    await page.getByRole("link", { name: "Reports" }).click();
    await page.getByRole("tab", { name: "Stock Transaction Report" }).click();
    const todayUtc = new Date().toISOString().slice(0, 10);
    await page.getByLabel("Date From").fill(todayUtc);
    await page.getByLabel("Date To").fill(todayUtc);
    await page.getByLabel("Movement Type").selectOption("STOCK_OUT");
    await page.getByRole("button", { name: "Apply Filters" }).click();
    await expect(page.getByText("UAT final issue to zero")).toBeVisible();
    await expect(page.getByText("0 stock-in records")).toBeVisible();

    await page.getByRole("button", { name: "Sign Out" }).click();
    await expect(page).toHaveURL(/\/login$/);

    expect(runtimeErrors).toEqual([]);
  });

  test("verifies Inventory Staff RBAC 403 enforcement and small-viewport drawer navigation", async ({
    page,
  }) => {
    const runtimeErrors = attachUatMonitors(page);

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto("/login");
    await page.getByLabel(/Email/i).fill("staff.uat@sims-staging.example");
    await page.getByLabel(/Password/i).fill("StagingStaff1!");
    await page.getByRole("button", { name: "Sign In" }).click();
    await expect(page).toHaveURL(/\/dashboard$/);

    // Matrix 12: Inventory Staff blocked from User Management UI and HTTP 403 on API
    await expect(page.getByRole("link", { name: "User Management" })).toHaveCount(0);
    await page.goto("/users");
    await expect(page.getByRole("alert")).toContainText(/Administrator permissions are required/i);

    const apiStatus = await page.evaluate(async () => {
      const response = await fetch("/api/v1/users", { credentials: "include" });
      return response.status;
    });
    expect(apiStatus).toBe(403);

    // Matrix 14: Small viewport navigation drawer works cleanly without clipped controls
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/dashboard");
    await page.getByRole("button", { name: "Open navigation menu" }).click();
    const drawer = page.getByRole("dialog", { name: "Navigation menu" });
    await expect(drawer).toBeVisible();
    await drawer.getByRole("link", { name: "Products" }).click();
    await expect(page).toHaveURL(/\/products$/);
    await expect(page.getByRole("heading", { level: 1, name: "Products" })).toBeVisible();

    const hasHorizontalOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(hasHorizontalOverflow).toBe(false);

    expect(runtimeErrors).toEqual([]);
  });
});
