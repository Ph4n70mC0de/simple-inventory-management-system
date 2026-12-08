import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../app/App";
import type { UserProfile } from "../features/auth/types";

function makeUser(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: "00000000-0000-0000-0000-000000000001",
    full_name: "Ada Admin",
    email: "ada@sims.local",
    role: "ADMIN",
    is_active: true,
    must_change_password: false,
    created_at: "2026-12-08T10:00:00Z",
    updated_at: "2026-12-08T10:00:00Z",
    ...overrides,
  };
}

describe("Reports and Admin User Management UI workflows", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders inventory report without CSV export and switches to date-filtered transaction report", async () => {
    const user = userEvent.setup();
    const staffUser = makeUser({ role: "INVENTORY_STAFF", full_name: "Sam Staff" });

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.startsWith("/api/v1/reports/inventory")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              summary: {
                total_matching_products: 1,
                total_quantity_on_hand: "14.00",
                in_stock_count: 1,
                low_stock_count: 0,
                out_of_stock_count: 0,
              },
              items: [
                {
                  id: "prod-1",
                  sku: "PAPER-A4",
                  name: "A4 Copy Paper",
                  category: "Paper",
                  unit: "ream",
                  description: null,
                  quantity_on_hand: "14.00",
                  minimum_stock_level: "5.00",
                  is_active: true,
                  stock_status: "IN_STOCK",
                  created_at: "2026-12-08T10:00:00Z",
                  updated_at: "2026-12-08T10:00:00Z",
                },
              ],
              total: 1,
              page: 1,
              page_size: 20,
              total_pages: 1,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      if (url.startsWith("/api/v1/products")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              items: [
                {
                  id: "prod-1",
                  sku: "PAPER-A4",
                  name: "A4 Copy Paper",
                  category: "Paper",
                  unit: "ream",
                  description: null,
                  quantity_on_hand: "14.00",
                  minimum_stock_level: "5.00",
                  is_active: true,
                  stock_status: "IN_STOCK",
                  created_at: "2026-12-08T10:00:00Z",
                  updated_at: "2026-12-08T10:00:00Z",
                },
              ],
              total: 1,
              page: 1,
              page_size: 100,
              total_pages: 1,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      if (url.startsWith("/api/v1/reports/transactions")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              summary: {
                total_transactions: 1,
                stock_in_count: 1,
                stock_out_count: 0,
                total_stock_in_quantity: "14.00",
                total_stock_out_quantity: "0.00",
                net_quantity_change: "14.00",
              },
              items: [
                {
                  id: "txn-1",
                  product_id: "prod-1",
                  product: {
                    id: "prod-1",
                    sku: "PAPER-A4",
                    name: "A4 Copy Paper",
                    unit: "ream",
                    is_active: true,
                  },
                  transaction_type: "STOCK_IN",
                  quantity: "14.00",
                  quantity_before: "0.00",
                  quantity_after: "14.00",
                  reference_note: "Opening delivery",
                  performed_by: {
                    id: staffUser.id,
                    full_name: staffUser.full_name,
                  },
                  created_at: "2026-12-08T11:00:00Z",
                },
              ],
              total: 1,
              page: 1,
              page_size: 20,
              total_pages: 1,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    render(
      <MemoryRouter initialEntries={["/reports"]}>
        <AppRoutes initialUser={staffUser} skipInitialFetch />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "Reports" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /csv/i })).not.toBeInTheDocument();

    const invTable = await screen.findByRole("table", { name: "Current active inventory report" });
    expect(within(invTable).getByText("A4 Copy Paper")).toBeInTheDocument();
    expect(within(invTable).getByText("14.00")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: "Stock Transaction Report" }));

    expect(await screen.findByText("Opening delivery")).toBeInTheDocument();
    expect(screen.getByText("1 stock-in records")).toBeInTheDocument();

    // Verify invalid date range validation prevents invalid API call
    await user.type(screen.getByLabelText("Date From"), "2026-12-10");
    await user.type(screen.getByLabelText("Date To"), "2026-12-01");
    await user.click(screen.getByRole("button", { name: "Apply Filters" }));

    expect(screen.getByRole("alert")).toHaveTextContent("Start date cannot be after end date.");

    // Fix date range and submit valid filter
    await user.clear(screen.getByLabelText("Date From"));
    await user.type(screen.getByLabelText("Date From"), "2026-12-01");
    await user.clear(screen.getByLabelText("Date To"));
    await user.type(screen.getByLabelText("Date To"), "2026-12-08");
    await user.selectOptions(screen.getByLabelText("Movement Type"), "STOCK_IN");
    await user.click(screen.getByRole("button", { name: "Apply Filters" }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        expect.stringContaining(
          "/api/v1/reports/transactions?page=1&page_size=20&transaction_type=STOCK_IN&date_from=2026-12-01&date_to=2026-12-08",
        ),
        expect.anything(),
      );
    });
  });

  it("allows admin to create staff account and deactivate user with confirmation dialog", async () => {
    const user = userEvent.setup();
    const adminUser = makeUser({ role: "ADMIN" });
    const staffMember = makeUser({
      id: "00000000-0000-0000-0000-000000000002",
      full_name: "Sam Staff",
      email: "sam@sims.local",
      role: "INVENTORY_STAFF",
      is_active: true,
      must_change_password: true,
    });
    const newMember = makeUser({
      id: "00000000-0000-0000-0000-000000000003",
      full_name: "Alex Rivera",
      email: "alex@sims.local",
      role: "INVENTORY_STAFF",
      is_active: true,
      must_change_password: true,
    });

    let accountsState = [adminUser, staffMember];

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      if (url === "/api/v1/users" && init?.method === "GET") {
        return Promise.resolve(
          new Response(JSON.stringify({ items: accountsState, total: accountsState.length }), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (url === "/api/v1/users" && init?.method === "POST") {
        accountsState = [...accountsState, newMember];
        return Promise.resolve(
          new Response(JSON.stringify(newMember), {
            status: 201,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (url === `/api/v1/users/${staffMember.id}` && init?.method === "PATCH") {
        const deactivated = { ...staffMember, is_active: false };
        accountsState = accountsState.map((item) =>
          item.id === staffMember.id ? deactivated : item,
        );
        return Promise.resolve(
          new Response(JSON.stringify(deactivated), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      return Promise.reject(new Error(`Unexpected URL: ${url}`));
    });

    render(
      <MemoryRouter initialEntries={["/users"]}>
        <AppRoutes initialUser={adminUser} skipInitialFetch />
      </MemoryRouter>,
    );

    const table = await screen.findByRole("table", { name: "User accounts" });
    expect(within(table).getByText("Sam Staff")).toBeInTheDocument();

    // Self deactivation button is disabled for the logged-in admin
    const adminRow = within(table).getByText("Ada Admin").closest("tr");
    expect(adminRow).not.toBeNull();
    expect(
      within(adminRow as HTMLElement).getByRole("button", { name: "Deactivate" }),
    ).toBeDisabled();

    // Create a new user
    await user.click(screen.getByRole("button", { name: "Add User" }));
    await user.type(screen.getByLabelText(/Full Name/i), "Alex Rivera");
    await user.type(screen.getByLabelText(/Email Address/i), "alex@sims.local");
    await user.type(screen.getByLabelText(/Temporary Password/i), "TempStaff1!");
    await user.click(screen.getByRole("button", { name: "Create User" }));

    expect(
      await screen.findByText(/Created account for Alex Rivera \(alex@sims.local\)/i),
    ).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/v1/users",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          full_name: "Alex Rivera",
          email: "alex@sims.local",
          role: "INVENTORY_STAFF",
          temporary_password: "TempStaff1!",
        }),
      }),
    );

    // Deactivate Sam Staff via confirmation dialog
    const refreshedTable = screen.getByRole("table", { name: "User accounts" });
    const samRow = within(refreshedTable).getByText("Sam Staff").closest("tr");
    expect(samRow).not.toBeNull();
    await user.click(within(samRow as HTMLElement).getByRole("button", { name: "Deactivate" }));

    const dialog = screen.getByRole("dialog", { name: "Deactivate user account?" });
    expect(dialog).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Deactivate Account" }));

    await waitFor(() => {
      expect(fetchSpy).toHaveBeenCalledWith(
        `/api/v1/users/${staffMember.id}`,
        expect.objectContaining({
          method: "PATCH",
          body: JSON.stringify({ is_active: false }),
        }),
      );
    });
    expect(
      await screen.findByText(
        "Deactivated Sam Staff. All active sessions for this user have been revoked.",
      ),
    ).toBeInTheDocument();
  });
});
