import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";

import { AppShell } from "../components/layout/AppShell";

describe("AppShell navigation & accessibility", () => {
  it("shows Administration and User Management for ADMIN role", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <AppShell
          user={{ fullName: "Ada Admin", email: "ada@sims.local", role: "ADMIN" }}
          pageTitle="Dashboard"
          onSignOut={vi.fn()}
        >
          <p>Body</p>
        </AppShell>
      </MemoryRouter>,
    );

    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(within(nav).getByText("Administration")).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "User Management" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Dashboard" })).toHaveAttribute(
      "aria-current",
      "page",
    );
  });

  it("hides Administration and User Management for INVENTORY_STAFF role", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <AppShell
          user={{ fullName: "Sam Staff", email: "sam@sims.local", role: "INVENTORY_STAFF" }}
          pageTitle="Dashboard"
          onSignOut={vi.fn()}
        >
          <p>Body</p>
        </AppShell>
      </MemoryRouter>,
    );

    const nav = screen.getByRole("navigation", { name: "Primary navigation" });
    expect(within(nav).queryByText("Administration")).not.toBeInTheDocument();
    expect(within(nav).queryByRole("link", { name: "User Management" })).not.toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Products" })).toBeInTheDocument();
    expect(within(nav).getByRole("link", { name: "Stock In" })).toBeInTheDocument();
  });

  it("opens mobile drawer on menu click and closes on Escape", async () => {
    const user = userEvent.setup();

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <AppShell
          user={{ fullName: "Ada Admin", email: "ada@sims.local", role: "ADMIN" }}
          pageTitle="Dashboard"
          onSignOut={vi.fn()}
        >
          <p>Body</p>
        </AppShell>
      </MemoryRouter>,
    );

    const menuButton = screen.getByRole("button", { name: "Open navigation menu" });
    expect(menuButton).toHaveAttribute("aria-expanded", "false");

    await user.click(menuButton);
    expect(screen.getByRole("dialog", { name: "Navigation menu" })).toBeInTheDocument();
    expect(menuButton).toHaveAttribute("aria-expanded", "true");

    await user.keyboard("{Escape}");
    expect(screen.queryByRole("dialog", { name: "Navigation menu" })).not.toBeInTheDocument();
    expect(menuButton).toHaveAttribute("aria-expanded", "false");
  });

  it("calls onSignOut when Sign Out is clicked", async () => {
    const user = userEvent.setup();
    const onSignOut = vi.fn();

    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <AppShell
          user={{ fullName: "Sam Staff", email: "sam@sims.local", role: "INVENTORY_STAFF" }}
          pageTitle="Dashboard"
          onSignOut={onSignOut}
        >
          <p>Body</p>
        </AppShell>
      </MemoryRouter>,
    );

    await user.click(screen.getByRole("button", { name: "Sign Out" }));
    expect(onSignOut).toHaveBeenCalledTimes(1);
  });
});
