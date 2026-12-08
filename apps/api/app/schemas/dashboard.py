"""Pydantic response schemas for dashboard summary and low-stock monitoring."""

from pydantic import BaseModel

from app.schemas.product import ProductResponse
from app.schemas.stock_transaction import StockTransactionResponse


class DashboardMetrics(BaseModel):
    """Aggregated unit and alert metrics across active products."""

    total_active_products: int
    total_quantity_on_hand: str
    low_stock_count: int
    out_of_stock_count: int


class DashboardSummaryResponse(BaseModel):
    """Single-endpoint payload powering the main Dashboard screen."""

    metrics: DashboardMetrics
    attention_products: list[ProductResponse]
    recent_movements: list[StockTransactionResponse]


class LowStockListResponse(BaseModel):
    """Paginated low-stock and out-of-stock active product list."""

    items: list[ProductResponse]
    total: int
    low_stock_count: int
    out_of_stock_count: int
    page: int
    page_size: int
    total_pages: int
