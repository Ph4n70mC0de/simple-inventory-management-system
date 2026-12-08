import { apiFetch } from "../../lib/api-client";
import type { LowStockListParams, LowStockListResponse } from "./types";

export function fetchLowStock(params: LowStockListParams = {}): Promise<LowStockListResponse> {
  const query = new URLSearchParams();
  if (params.page !== undefined) {
    query.set("page", String(params.page));
  }
  if (params.page_size !== undefined) {
    query.set("page_size", String(params.page_size));
  }
  if (params.status_filter) {
    query.set("status_filter", params.status_filter);
  }

  const suffix = query.toString();
  return apiFetch<LowStockListResponse>(`/low-stock${suffix ? `?${suffix}` : ""}`, {
    method: "GET",
  });
}
