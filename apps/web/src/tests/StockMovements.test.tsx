import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../app/App";
import type { UserProfile } from "../features/auth/types";
import type { ProductRecord } from "../features/products/types";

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

function makeActiveProduct(): ProductRecord {
  return {
    id: "00000000-0000-0000-0000-000000000101",
    sku: "PAPER-01",
    name: "A4 Bond Paper",
    category: "Office Supplies",
    unit: "ream",
    description: null,
    quantity_on_hand: "10.00",
    minimum_stock_level: "5.00",
    is_active: true,
    stock_status: "IN_STOCK",
    created_at: "2026-12-08T10:00:00Z",
    updated_at: "2026-12-08T10:00:00Z",
  };
}

describe("Stock In & Stock Out UI workflows", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates Stock In form and posts movement with updated balance banner", async () => {
    const user = userEvent.setup();
    const staff = makeStaffUser();
    const product = makeActiveProduct();

    const postedMovement = {
      id: "00000000-0000-0000-0000-000000000901",
      product_id: product.id,
      product: {
        id: product.id,
        sku: product.sku,
        name: product.name,
        unit: product.unit,
        is_active: true,
      },
      transaction_type: "STOCK_IN",
      quantity: "25.00",
      quantity_before: "10.00",
      quantity_after: "35.00",
      reference_note: "Opening balance",
      performed_by: { id: staff.id, full_name: staff.full_name },
      created_at: "2026-12-08T11:00:00Z",
    };

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      if (url.startsWith("/api/v1/products")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ items: [product], total: 1, page: 1, page_size: 100, total_pages: 1 }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      if (url === "/api/v1/stock-transactions/in" && init?.method === "POST") {
        return Promise.resolve(
          new Response(JSON.stringify(postedMovement), {
            status: 201,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 10, total_pages: 1 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    });

    render(
      <MemoryRouter initialEntries={["/stock-in"]}>
        <AppRoutes initialUser={staff} skipInitialFetch />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("option", { name: /PAPER-01/ })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Submit Stock In" }));
    expect(screen.getByText("Please select an active product.")).toBeInTheDocument();
    expect(
      screen.getByText("Quantity must be greater than 0.00 with up to 2 decimal places."),
    ).toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText(/Product/i), product.id);
    await user.type(screen.getByLabelText(/Quantity/i), "25.00");
    await user.type(screen.getByLabelText(/Reference Note/i), "Opening balance");
    await user.click(screen.getByRole("button", { name: "Submit Stock In" }));

    await waitFor(() => {
      expect(screen.getByRole("status")).toHaveTextContent("New quantity on hand: 35.00 ream.");
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/v1/stock-transactions/in",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("displays INSUFFICIENT_STOCK error banner on Stock Out overdraft", async () => {
    const user = userEvent.setup();
    const staff = makeStaffUser();
    const product = makeActiveProduct();

    vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      if (url.startsWith("/api/v1/products")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ items: [product], total: 1, page: 1, page_size: 100, total_pages: 1 }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      if (url === "/api/v1/stock-transactions/out" && init?.method === "POST") {
        return Promise.resolve(
          new Response(
            JSON.stringify({
              error: {
                code: "INSUFFICIENT_STOCK",
                message: "The requested quantity is greater than the available stock.",
                details: { available_quantity: "10.00", unit: "ream" },
                request_id: "req-409",
              },
            }),
            { status: 409, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      return Promise.resolve(
        new Response(
          JSON.stringify({ items: [], total: 0, page: 1, page_size: 10, total_pages: 1 }),
          { status: 200, headers: { "Content-Type": "application/json" } },
        ),
      );
    });

    render(
      <MemoryRouter initialEntries={["/stock-out"]}>
        <AppRoutes initialUser={staff} skipInitialFetch />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("option", { name: /PAPER-01/ })).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText(/Product/i), product.id);
    await user.type(screen.getByLabelText(/Quantity/i), "50.00");
    await user.click(screen.getByRole("button", { name: "Submit Stock Out" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Insufficient stock for this stock-out request. Available quantity is 10.00 ream.",
      );
    });
  });
});
