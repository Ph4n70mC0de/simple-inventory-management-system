"""Pydantic schemas for inventory and transaction reporting endpoints."""

from pydantic import BaseModel

from app.schemas.product import ProductResponse
from app.schemas.stock_transaction import StockTransactionResponse


class InventoryReportSummary(BaseModel):
    """Aggregate summary for matching active products in the inventory report."""

    total_matching_products: int
    total_quantity_on_hand: str
    in_stock_count: int
    low_stock_count: int
    out_of_stock_count: int


class InventoryReportResponse(BaseModel):
    """Paginated current active inventory report with consolidated totals."""

    summary: InventoryReportSummary
    items: list[ProductResponse]
    total: int
    page: int
    page_size: int
    total_pages: int


class TransactionReportSummary(BaseModel):
    """Aggregate stock-in and stock-out summary for the filtered movement period."""

    total_transactions: int
    stock_in_count: int
    stock_out_count: int
    total_stock_in_quantity: str
    total_stock_out_quantity: str
    net_quantity_change: str


class TransactionReportResponse(BaseModel):
    """Paginated filtered stock transaction report with period summary totals."""

    summary: TransactionReportSummary
    items: list[StockTransactionResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
