import type { ProductRecord } from "../products/types";
import type { StockTransactionRecord } from "../stock/types";

export interface DashboardMetrics {
  total_active_products: number;
  total_quantity_on_hand: string;
  low_stock_count: number;
  out_of_stock_count: number;
}

export interface DashboardSummaryResponse {
  metrics: DashboardMetrics;
  attention_products: ProductRecord[];
  recent_movements: StockTransactionRecord[];
}
