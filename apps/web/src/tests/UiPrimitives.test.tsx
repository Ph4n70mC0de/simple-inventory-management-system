import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button, ConfirmDialog, FormField, PasswordInput, StatusBadge } from "../components/ui";

describe("UI primitives accessibility & behavior", () => {
  it("renders StatusBadge with non-color text labels for all statuses", () => {
    render(
      <div>
        <StatusBadge status="IN_STOCK" />
        <StatusBadge status="LOW_STOCK" />
        <StatusBadge status="OUT_OF_STOCK" />
        <StatusBadge status="ARCHIVED" />
      </div>,
    );

    expect(screen.getByText("In Stock")).toBeInTheDocument();
    expect(screen.getByText("Low Stock")).toBeInTheDocument();
    expect(screen.getByText("Out of Stock")).toBeInTheDocument();
    expect(screen.getByText("Archived")).toBeInTheDocument();
  });

  it("associates persistent visible label and alert error in FormField", () => {
    render(
      <FormField id="product-sku" label="SKU" required error="SKU is required.">
        <input id="product-sku" aria-describedby="product-sku-error" />
      </FormField>,
    );

    expect(screen.getByLabelText(/SKU/i)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("SKU is required.");
  });

  it("disables Button and sets aria-busy when isLoading is true", () => {
    render(<Button isLoading>Save Product</Button>);

    const button = screen.getByRole("button", { name: "Save Product" });
    expect(button).toBeDisabled();
    expect(button).toHaveAttribute("aria-busy", "true");
  });

  it("renders ConfirmDialog semantics, invokes onConfirm, and closes on Escape", async () => {
    const user = userEvent.setup();
    const onConfirm = vi.fn();
    const onCancel = vi.fn();

    render(
      <ConfirmDialog
        isOpen
        title="Archive product?"
        description="Removes product from active selectors while preserving history."
        confirmLabel="Archive Product"
        confirmVariant="danger"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />,
    );

    expect(screen.getByRole("dialog", { name: "Archive product?" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Archive Product" }));
    expect(onConfirm).toHaveBeenCalledTimes(1);

    await user.keyboard("{Escape}");
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it("toggles PasswordInput visibility when clicking the eye icon button", async () => {
    const user = userEvent.setup();

    render(
      <FormField id="test-pw" label="Password" required>
        <PasswordInput id="test-pw" defaultValue="Secret123!" />
      </FormField>,
    );

    const input = screen.getByLabelText(/Password/i);
    expect(input).toHaveAttribute("type", "password");

    const toggleButton = screen.getByRole("button", { name: "Show characters" });
    expect(toggleButton).toHaveAttribute("aria-pressed", "false");

    await user.click(toggleButton);
    expect(input).toHaveAttribute("type", "text");
    expect(screen.getByRole("button", { name: "Hide characters" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    await user.click(screen.getByRole("button", { name: "Hide characters" }));
    expect(input).toHaveAttribute("type", "password");
  });
});
