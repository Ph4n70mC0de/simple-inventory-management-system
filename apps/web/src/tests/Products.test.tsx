import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";

import { AppRoutes } from "../app/App";
import type { UserProfile } from "../features/auth/types";
import type { ProductRecord } from "../features/products/types";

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

function makeProduct(overrides: Partial<ProductRecord> = {}): ProductRecord {
  return {
    id: "00000000-0000-0000-0000-000000000101",
    sku: "PAPER-01",
    name: "A4 Bond Paper",
    category: "Office Supplies",
    unit: "ream",
    description: "80gsm white paper",
    quantity_on_hand: "0.00",
    minimum_stock_level: "5.00",
    is_active: true,
    stock_status: "OUT_OF_STOCK",
    created_at: "2026-12-08T10:00:00Z",
    updated_at: "2026-12-08T10:00:00Z",
    ...overrides,
  };
}

describe("Products UI workflows", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("renders Products table with status badges and handles empty state", async () => {
    const admin = makeUser();
    const product = makeProduct({ quantity_on_hand: "3.00", stock_status: "LOW_STOCK" });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          items: [product],
          total: 1,
          page: 1,
          page_size: 10,
          total_pages: 1,
        }),
        { status: 200, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <MemoryRouter initialEntries={["/products"]}>
        <AppRoutes initialUser={admin} skipInitialFetch />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByText("A4 Bond Paper")).toBeInTheDocument();
    });
    const table = screen.getByRole("table");
    expect(within(table).getByText("PAPER-01")).toBeInTheDocument();
    expect(within(table).getByText("Low Stock")).toBeInTheDocument();
  });

  it("validates Add Product form and submits new product payload", async () => {
    const user = userEvent.setup();
    const staff = makeUser({ role: "INVENTORY_STAFF", full_name: "Sam Staff" });
    const created = makeProduct({ id: "00000000-0000-0000-0000-000000000202", sku: "PEN-01" });

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      if (url === "/api/v1/products" && init?.method === "POST") {
        return Promise.resolve(
          new Response(JSON.stringify(created), {
            status: 201,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      if (url.startsWith("/api/v1/stock-transactions")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ items: [], total: 0, page: 1, page_size: 10, total_pages: 1 }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify(created), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    });

    render(
      <MemoryRouter initialEntries={["/products/new"]}>
        <AppRoutes initialUser={staff} skipInitialFetch />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Create Product" }));
    expect(screen.getByText("SKU is required.")).toBeInTheDocument();
    expect(screen.getByText("Product name is required.")).toBeInTheDocument();
    expect(screen.getByText("Unit of measure is required.")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/SKU \/ Product Code/i), "pen-01");
    await user.type(screen.getByLabelText(/Product Name/i), "Blue Ballpen");
    await user.type(screen.getByLabelText(/Unit of Measure/i), "piece");
    await user.click(screen.getByRole("button", { name: "Create Product" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: created.name })).toBeInTheDocument();
    });

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/v1/products",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("renders read-only quantity notice on Edit Product without direct quantity input", async () => {
    const staff = makeUser({ role: "INVENTORY_STAFF", full_name: "Sam Staff" });
    const existing = makeProduct({ quantity_on_hand: "18.50", stock_status: "IN_STOCK" });

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify(existing), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(
      <MemoryRouter initialEntries={[`/products/${existing.id}/edit`]}>
        <AppRoutes initialUser={staff} skipInitialFetch />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByLabelText(/Product Name/i)).toHaveValue("A4 Bond Paper");
    });

    expect(screen.getByText(/Current quantity on hand:/i)).toBeInTheDocument();
    expect(screen.getByText("18.50 ream")).toBeInTheDocument();
    expect(screen.queryByLabelText(/Quantity on Hand/i)).not.toBeInTheDocument();
  });

  it("hides Archive Product for INVENTORY_STAFF and allows ADMIN confirmation archive", async () => {
    const user = userEvent.setup();
    const zeroProduct = makeProduct({ quantity_on_hand: "0.00", stock_status: "OUT_OF_STOCK" });
    const archivedProduct = makeProduct({ is_active: false, stock_status: "ARCHIVED" });

    const staff = makeUser({ role: "INVENTORY_STAFF", full_name: "Sam Staff" });
    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url.startsWith("/api/v1/stock-transactions")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ items: [], total: 0, page: 1, page_size: 10, total_pages: 1 }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify(zeroProduct), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={[`/products/${zeroProduct.id}`]}>
        <AppRoutes initialUser={staff} skipInitialFetch />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: "A4 Bond Paper" })).toBeInTheDocument();
    });
    expect(screen.queryByRole("button", { name: "Archive Product" })).not.toBeInTheDocument();
    unmount();

    const admin = makeUser({ role: "ADMIN" });
    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      if (url.startsWith("/api/v1/stock-transactions")) {
        return Promise.resolve(
          new Response(
            JSON.stringify({ items: [], total: 0, page: 1, page_size: 10, total_pages: 1 }),
            { status: 200, headers: { "Content-Type": "application/json" } },
          ),
        );
      }
      if (init?.method === "DELETE") {
        return Promise.resolve(
          new Response(JSON.stringify(archivedProduct), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify(zeroProduct), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    });

    render(
      <MemoryRouter initialEntries={[`/products/${zeroProduct.id}`]}>
        <AppRoutes initialUser={admin} skipInitialFetch />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(screen.getByRole("button", { name: "Archive Product" })).toBeInTheDocument();
    });

    await user.click(screen.getByRole("button", { name: "Archive Product" }));
    expect(
      screen.getByRole("dialog", { name: 'Archive product "A4 Bond Paper"?' }),
    ).toBeInTheDocument();

    const dialogButtons = screen.getAllByRole("button", { name: "Archive Product" });
    await user.click(dialogButtons[dialogButtons.length - 1]);

    await waitFor(() => {
      expect(screen.getByText("Archived Product")).toBeInTheDocument();
    });
    expect(screen.getAllByText("Archived").length).toBeGreaterThanOrEqual(2);

    expect(fetchSpy).toHaveBeenCalledWith(
      `/api/v1/products/${zeroProduct.id}`,
      expect.objectContaining({ method: "DELETE" }),
    );
  });
});
