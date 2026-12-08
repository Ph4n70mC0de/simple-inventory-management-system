import type { StockStatus } from "../../components/ui";

export type ActiveFilter = "active" | "archived" | "all";
export type ProductSortField =
  "name" | "sku" | "quantity_on_hand" | "minimum_stock_level" | "created_at" | "updated_at";
export type SortOrder = "asc" | "desc";

export interface ProductRecord {
  id: string;
  sku: string;
  name: string;
  category: string | null;
  unit: string;
  description: string | null;
  quantity_on_hand: string;
  minimum_stock_level: string;
  is_active: boolean;
  stock_status: StockStatus;
  created_at: string;
  updated_at: string;
}

export interface ProductListResponse {
  items: ProductRecord[];
  total: number;
  page: number;
  page_size: number;
  total_pages: number;
}

export interface ProductCreatePayload {
  sku: string;
  name: string;
  category: string | null;
  unit: string;
  description: string | null;
  minimum_stock_level: string;
}

export type ProductUpdatePayload = Partial<ProductCreatePayload>;

export interface ProductListParams {
  page?: number;
  page_size?: number;
  search?: string;
  active_filter?: ActiveFilter;
  stock_status?: StockStatus | "";
  sort_by?: ProductSortField;
  sort_order?: SortOrder;
}
