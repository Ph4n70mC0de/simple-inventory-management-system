export type TransactionType = "STOCK_IN" | "STOCK_OUT";

export interface StockProductSummary {
  id: string;
  sku: string;
  name: string;
  unit: string;
  is_active: boolean;
}

export interface PerformedBySummary {
  id: string;
  full_name: string;
}

export interface StockTransactionRecord {
  id: string;
  product_id: string;
  product: StockProductSummary;
  transaction_type: TransactionType;
  quantity: string;
  quantity_before: string;
  quantity_after: string;
  reference_note: string | null;
  performed_by: PerformedBySummary;
  created_at: string;
}

export interface StockTransactionListResponse {
  items: StockTransactionRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface StockMovementPayload {
  product_id: string;
  quantity: string;
  reference_note: string | null;
}

export interface StockTransactionListParams {
  page?: number;
  page_size?: number;
  product_id?: string;
  transaction_type?: TransactionType | "";
  date_from?: string;
  date_to?: string;
}
