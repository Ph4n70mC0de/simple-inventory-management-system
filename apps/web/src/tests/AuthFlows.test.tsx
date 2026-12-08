import { render, screen, waitFor } from "@testing-library/react";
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

describe("Authentication and RBAC route flows", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("validates login fields and signs in to Dashboard on valid credentials", async () => {
    const user = userEvent.setup();
    const adminUser = makeUser();

    const emptySummary = {
      metrics: {
        total_active_products: 0,
        total_quantity_on_hand: "0.00",
        low_stock_count: 0,
        out_of_stock_count: 0,
      },
      attention_products: [],
      recent_movements: [],
    };

    vi.spyOn(globalThis, "fetch").mockImplementation((input) => {
      const url = String(input);
      if (url === "/api/v1/dashboard/summary") {
        return Promise.resolve(
          new Response(JSON.stringify(emptySummary), {
            status: 200,
            headers: { "Content-Type": "application/json" },
          }),
        );
      }
      return Promise.resolve(
        new Response(JSON.stringify(adminUser), {
          status: 200,
          headers: { "Content-Type": "application/json" },
        }),
      );
    });

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AppRoutes skipInitialFetch />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Sign In" }));
    expect(screen.getByText("Email is required.")).toBeInTheDocument();
    expect(screen.getByText("Password is required.")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Email address/i), "ada@sims.local");
    await user.type(screen.getByLabelText(/Password/i), "AdminPass123!");
    await user.click(screen.getByRole("button", { name: "Sign In" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { level: 1, name: "Dashboard" })).toBeInTheDocument();
    });
  });

  it("displays generic server error alert on invalid login credentials", async () => {
    const user = userEvent.setup();

    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          error: {
            code: "INVALID_CREDENTIALS",
            message: "Invalid email or password.",
            details: {},
            request_id: "req-401",
          },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(
      <MemoryRouter initialEntries={["/login"]}>
        <AppRoutes skipInitialFetch />
      </MemoryRouter>,
    );

    await user.type(screen.getByLabelText(/Email address/i), "ada@sims.local");
    await user.type(screen.getByLabelText(/Password/i), "WrongPass!");
    await user.click(screen.getByRole("button", { name: "Sign In" }));

    await waitFor(() => {
      expect(screen.getByRole("alert")).toHaveTextContent("Invalid email or password.");
    });
  });

  it("redirects must_change_password user to /change-password", () => {
    const tempUser = makeUser({ must_change_password: true });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <AppRoutes initialUser={tempUser} skipInitialFetch />
      </MemoryRouter>,
    );

    expect(screen.getByText("Update Password")).toBeInTheDocument();
    expect(screen.getByText("Password change required")).toBeInTheDocument();
  });

  it("blocks INVENTORY_STAFF from /users while allowing ADMIN", async () => {
    const staffUser = makeUser({ role: "INVENTORY_STAFF", full_name: "Sam Staff" });

    const { unmount } = render(
      <MemoryRouter initialEntries={["/users"]}>
        <AppRoutes initialUser={staffUser} skipInitialFetch />
      </MemoryRouter>,
    );

    expect(screen.getByRole("alert")).toHaveTextContent(
      "Administrator permissions are required to view User Management.",
    );
    unmount();

    const adminUser = makeUser({ role: "ADMIN" });
    vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(
      new Response(JSON.stringify({ items: [adminUser], total: 1 }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );

    render(
      <MemoryRouter initialEntries={["/users"]}>
        <AppRoutes initialUser={adminUser} skipInitialFetch />
      </MemoryRouter>,
    );

    expect(screen.getByRole("heading", { level: 1, name: "User Management" })).toBeInTheDocument();
    expect(await screen.findByText("ada@sims.local")).toBeInTheDocument();
  });

  it("calls logout endpoint on Sign Out and returns to /login", async () => {
    const user = userEvent.setup();
    const staffUser = makeUser({ role: "INVENTORY_STAFF", full_name: "Sam Staff" });

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation((input, init) => {
      const url = String(input);
      if (url === "/api/v1/auth/logout" && init?.method === "POST") {
        return Promise.resolve(new Response(null, { status: 204 }));
      }
      return Promise.resolve(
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
    });

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <AppRoutes initialUser={staffUser} skipInitialFetch />
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Sign Out" }));

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Sign In" })).toBeInTheDocument();
    });
    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/v1/auth/logout",
      expect.objectContaining({ method: "POST" }),
    );
  });
});
