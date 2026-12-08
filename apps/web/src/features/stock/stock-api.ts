import { apiFetch } from "../../lib/api-client";
import type {
  StockMovementPayload,
  StockTransactionListParams,
  StockTransactionListResponse,
  StockTransactionRecord,
} from "./types";

export function recordStockIn(payload: StockMovementPayload): Promise<StockTransactionRecord> {
  return apiFetch<StockTransactionRecord>("/stock-transactions/in", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function recordStockOut(payload: StockMovementPayload): Promise<StockTransactionRecord> {
  return apiFetch<StockTransactionRecord>("/stock-transactions/out", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function listStockTransactions(
  params: StockTransactionListParams = {},
): Promise<StockTransactionListResponse> {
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
  return apiFetch<StockTransactionListResponse>(
    `/stock-transactions${suffix ? `?${suffix}` : ""}`,
    {
      method: "GET",
    },
  );
}
