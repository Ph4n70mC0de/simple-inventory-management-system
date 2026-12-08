import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../app/App";
import type { UserProfile } from "../features/auth/types";

function makeStaffUser(): UserProfile {
  return {
    id: "00000000-0000-0000-0000-000000000010",
    full_name: "Sam Staff",
    email: "sam@sims.local",
    role: "INVENTORY_STAFF",
    is_active: true,
    must_change_password: false,
    created_at: "2026-12-08T10:00:00Z",
    updated_at: "2026-12-08T10:00:00Z",
  };
}

describe("Dashboard & Low Stock UI workflows", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders Dashboard summary cards, attention table, and recent movements", async () => {
    const staff = makeStaffUser();

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          metrics: {
            total_active_products: 6,
            total_quantity_on_hand: "22.00",
            low_stock_count: 2,
            out_of_stock_count: 1,
          },
          attention_products: [
            {
              id: "prod-out-1",
              sku: "TONER-01",
              name: "Black Toner",
              category: "Supplies",
              unit: "box",
              description: null,
              quantity_on_hand: "0.00",
              minimum_stock_level: "2.00",
              is_active: true,
              stock_status: "OUT_OF_STOCK",
              created_at: "2026-12-08T10:00:00Z",
              updated_at: "2026-12-08T10:00:00Z",
            },
          ],
          recent_movements: [
            {
              id: "txn-1",
              product_id: "prod-in-1",
              product: {
                id: "prod-in-1",
                sku: "PAPER-01",
                name: "A4 Paper",
                unit: "ream",
                is_active: true,
              },
              transaction_type: "STOCK_IN",
              quantity: "10.00",
              quantity_before: "0.00",
              quantity_after: "10.00",
              reference_note: "Opening balance",
              performed_by: { id: staff.id, full_name: staff.full_name },
              created_at: "2026-12-08T11:00:00Z",
            },
          ],
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <AppRoutes initialUser={staff} skipInitialFetch />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Unit count across active products")).toBeInTheDocument();
    });
    expect(screen.getByText("22.00")).toBeInTheDocument();
    expect(screen.getByText("Black Toner")).toBeInTheDocument();
    expect(screen.getByText("A4 Paper")).toBeInTheDocument();
  });

  it("renders Dashboard empty state on fresh installation and retry on error", async () => {
    const user = userEvent.setup();
    const staff = makeStaffUser();

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            error: {
              code: "INTERNAL_SERVER_ERROR",
              message: "Temporary error",
              details: {},
              request_id: "req-500",
            },
          }),
          { status: 500, headers: { "Content-Type": "application/json" } },
        ),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            metrics: {
              total_active_products: 0,
              total_quantity_on_hand: "0.00",
              low_stock_count: 0,
              out_of_stock_count: 0,
            },
            attention_products: [],
            recent_movements: [],
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <AppRoutes initialUser={staff} skipInitialFetch />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Temporary error");
    });

    await user.click(screen.getByRole("button", { name: "Retry" }));

    await waitFor(() => {
      expect(
        screen.getByText("Add your first product to begin tracking stock levels."),
      ).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledTimes(2);
  });

  it("filters Low Stock view between Out of Stock and Low Stock", async () => {
    const user = userEvent.setup();
    const staff = makeStaffUser();

    const outItem = {
      id: "prod-out",
      sku: "OUT-01",
      name: "Black Toner",
      category: null,
      unit: "box",
      description: null,
      quantity_on_hand: "0.00",
      minimum_stock_level: "2.00",
      is_active: true,
      stock_status: "OUT_OF_STOCK",
      created_at: "2026-12-08T10:00:00Z",
      updated_at: "2026-12-08T10:00:00Z",
    };

    const lowItem = {
      id: "prod-low",
      sku: "LOW-01",
      name: "Blue Pens",
      category: null,
      unit: "box",
      description: null,
      quantity_on_hand: "2.00",
      minimum_stock_level: "5.00",
      is_active: true,
      stock_status: "LOW_STOCK",
      created_at: "2026-12-08T10:00:00Z",
      updated_at: "2026-12-08T10:00:00Z",
    };

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.includes("status_filter=OUT_OF_STOCK")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              items: [outItem],
              total: 1,
              low_stock_count: 1,
              out_of_stock_count: 1,
              page: 1,
              page_size: 20,
              total_pages: 1,
            }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({
            items: [outItem, lowItem],
            total: 2,
            low_stock_count: 1,
            out_of_stock_count: 1,
            page: 1,
            page_size: 20,
            total_pages: 1,
          }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    });

    render(
      <MemoryRouter initialEntries={["/low-stock"]}>
        <AppRoutes initialUser={staff} skipInitialFetch />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("Black Toner")).toBeInTheDocument();
    });
    expect(screen.getByText("Blue Pens")).toBeInTheDocument();

    const filterGroup = screen.getByRole("group", { name: "Filter low-stock status" });
    await user.click(within(filterGroup).getByRole("button", { name: /Out of Stock/i }));

    await waitFor(() => {
      expect(screen.queryByText("Blue Pens")).not.toBeInTheDocument();
    });
    expect(screen.getByText("Black Toner")).toBeInTheDocument();
    expect(fetchSpy).toHaveBeenCalledWith(
      expect.stringContaining("status_filter=OUT_OF_STOCK"),
      expect.anything(),
    );
  });
});
