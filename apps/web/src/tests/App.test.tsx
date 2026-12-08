import { render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../app/App";
import { ApiClientError, apiFetch } from "../lib/api-client";

describe("App shell", () => {
  it("renders the SIMS main heading", () => {
    render(<App />);
    expect(
      screen.getByRole("heading", { name: "Simple Inventory Management System" }),
    ).toBeInTheDocument();
  });
});

describe("apiFetch", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("parses standard backend error envelopes into ApiClientError", async () => {
    const mockResponse = new Response(
      JSON.stringify({
        error: {
          code: "INSUFFICIENT_STOCK",
          message: "The requested quantity is greater than the available stock.",
          details: { available_quantity: "10.00" },
          request_id: "req-123",
        },
      }),
      {
        status: 409,
        headers: { "Content-Type": "application/json" },
      },
    );

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockResolvedValue(mockResponse);

    try {
      await apiFetch("/stock-transactions/out", {
        method: "POST",
        body: JSON.stringify({ product_id: "abc", quantity: "25.00" }),
      });
      throw new Error("Expected apiFetch to reject");
    } catch (error) {
      expect(error).toBeInstanceOf(ApiClientError);
      const clientError = error as ApiClientError;
      expect(clientError.status).toBe(409);
      expect(clientError.code).toBe("INSUFFICIENT_STOCK");
      expect(clientError.requestId).toBe("req-123");
      expect(clientError.details).toEqual({ available_quantity: "10.00" });
    }

    expect(fetchSpy).toHaveBeenCalledWith(
      "/api/v1/stock-transactions/out",
      expect.objectContaining({
        credentials: "include",
        method: "POST",
      }),
    );
  });
});
