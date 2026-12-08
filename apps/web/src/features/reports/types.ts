import type { ProductRecord, ProductSortField, SortOrder } from "../products/types";
import type { StockTransactionRecord, TransactionType } from "../stock/types";

export type InventoryReportStatus = "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";

export interface InventoryReportSummary {
  total_matching_products: number;
  total_quantity_on_hand: string;
  in_stock_count: intOrNumber;
  low_stock_count: number;
  out_of_stock_count: number;
}

type intOrNumber = number;

export interface InventoryReportResponse {
  summary: InventoryReportSummary;
  items: ProductRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface InventoryReportParams {
  page?: number;
  page_size?: number;
  search?: string;
  stock_status?: InventoryReportStatus | "";
  sort_by?: ProductSortField;
  sort_order?: SortOrder;
}

export interface TransactionReportSummary {
  total_transactions: number;
  stock_in_count: number;
  stock_out_count: number;
  total_stock_in_quantity: string;
  total_stock_out_quantity: string;
  net_quantity_change: string;
}

export interface TransactionReportResponse {
  summary: TransactionReportSummary;
  items: StockTransactionRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface TransactionReportParams {
  page?: number;
  page_size?: number;
  product_id?: string;
  transaction_type?: TransactionType | "";
  date_from?: string;
  date_to?: string;
}
