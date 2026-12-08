import { apiFetch } from "../../lib/api-client";
import type {
  InventoryReportParams,
  InventoryReportResponse,
  TransactionReportParams,
  TransactionReportResponse,
} from "./types";

export function getInventoryReport(
  params: InventoryReportParams = {},
): Promise<InventoryReportResponse> {
  const query = new URLSearchParams();
  if (params.page !== undefined) {
    query.set("page", String(params.page));
  }
  if (params.page_size !== undefined) {
    query.set("page_size", String(params.page_size));
  }
  if (params.search && params.search.trim()) {
    query.set("search", params.search.trim());
  }
  if (params.stock_status) {
    query.set("stock_status", params.stock_status);
  }
  if (params.sort_by) {
    query.set("sort_by", params.sort_by);
  }
  if (params.sort_order) {
    query.set("sort_order", params.sort_order);
  }

  const suffix = query.toString();
  return apiFetch<InventoryReportResponse>(`/reports/inventory${suffix ? `?${suffix}` : ""}`, {
    method: "GET",
  });
}

export function getTransactionReport(
  params: TransactionReportParams = {},
): Promise<TransactionReportResponse> {
  const query = new URLSearchParams();
  if (params.page !== undefined) {
    query.set("page", String(params.page));
  }
  if (params.page_size !== undefined) {
    query.set("page_size", String(params.page_size));
  }
  if (params.product_id) {
    query.set("product_id", params.product_id);
  }
  if (params.transaction_type) {
    query.set("transaction_type", params.transaction_type);
  }
  if (params.date_from) {
    query.set("date_from", params.date_from);
  }
  if (params.date_to) {
    query.set("date_to", params.date_to);
  }

  const suffix = query.toString();
  return apiFetch<TransactionReportResponse>(`/reports/transactions${suffix ? `?${suffix}` : ""}`, {
    method: "GET",
  });
}
