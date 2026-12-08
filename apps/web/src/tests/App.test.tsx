import { render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { App } from "../app/App";
import { ApiClientError, apiFetch } from "../lib/api-client";

describe("App shell", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.cookie = "sims_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("redirects unauthenticated visitors to the Sign In screen", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            code: "UNAUTHORIZED",
            message: "Authentication required.",
            details: {},
            request_id: "req-me",
          },
        }),
        { status: 401, headers: { "Content-Type": "application/json" } },
      ),
    );

    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole("heading", { name: "Sign In" })).toBeInTheDocument();
    });
  });
});

describe("apiFetch", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    document.cookie = "sims_csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("attaches X-CSRF-Token from sims_csrf cookie on state-changing requests", async () => {
    document.cookie = "sims_csrf=csrf-abc-123; path=/";

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 204 }));

    await apiFetch("/auth/logout", { method: "POST" });

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [, init] = fetchSpy.mock.calls[0];
    const headers = init?.headers as Headers;
    expect(headers.get("X-CSRF-Token")).toBe("csrf-abc-123");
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
