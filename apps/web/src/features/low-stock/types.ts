import type { ProductRecord } from "../products/types";

export type LowStockStatusFilter = "all" | "LOW_STOCK" | "OUT_OF_STOCK";

export interface LowStockListResponse {
  items: ProductRecord[];
  total: number;
  low_stock_count: number;
  out_of_stock_count: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface LowStockListParams {
  page?: number;
  page_size?: number;
  status_filter?: LowStockStatusFilter;
}
