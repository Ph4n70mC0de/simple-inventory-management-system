import { apiFetch } from "../../lib/api-client";
import type {
  ProductCreatePayload,
  ProductListParams,
  ProductListResponse,
  ProductRecord,
  ProductUpdatePayload,
} from "./types";

export function listProducts(params: ProductListParams = {}): Promise<ProductListResponse> {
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
  if (params.active_filter) {
    query.set("active_filter", params.active_filter);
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
  return apiFetch<ProductListResponse>(`/products${suffix ? `?${suffix}` : ""}`, {
    method: "GET",
  });
}

export function getProduct(productId: string): Promise<ProductRecord> {
  return apiFetch<ProductRecord>(`/products/${encodeURIComponent(productId)}`, {
    method: "GET",
  });
}

export function createProduct(payload: ProductCreatePayload): Promise<ProductRecord> {
  return apiFetch<ProductRecord>("/products", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export function updateProduct(
  productId: string,
  payload: ProductUpdatePayload,
): Promise<ProductRecord> {
  return apiFetch<ProductRecord>(`/products/${encodeURIComponent(productId)}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export function archiveProduct(productId: string): Promise<ProductRecord> {
  return apiFetch<ProductRecord>(`/products/${encodeURIComponent(productId)}`, {
    method: "DELETE",
  });
}
