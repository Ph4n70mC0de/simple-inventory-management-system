"""Shared SKU normalization and stock availability classification helpers."""

from decimal import Decimal

from app.models.enums import StockStatus

_ZERO = Decimal("0.00")


def normalize_sku(sku: str) -> str:
    """Trim and normalize a SKU consistently for storage and uniqueness checks."""
    return sku.strip().upper()


def classify_stock_status(
    *,
    quantity_on_hand: Decimal,
    minimum_stock_level: Decimal,
    is_active: bool,
) -> StockStatus:
    """Classify product stock state consistently across API, dashboard, and reports."""
    if not is_active:
        return StockStatus.ARCHIVED
    if quantity_on_hand <= _ZERO:
        return StockStatus.OUT_OF_STOCK
    if quantity_on_hand <= minimum_stock_level:
        return StockStatus.LOW_STOCK
    return StockStatus.IN_STOCK
