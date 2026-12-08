"""Pydantic schemas for stock-in, stock-out, and immutable movement ledger."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import TransactionType


class StockMovementRequest(BaseModel):
    """Payload for POST /api/v1/stock-transactions/in and /out."""

    model_config = ConfigDict(extra="forbid")

    product_id: UUID
    quantity: Decimal = Field(max_digits=12, decimal_places=2)
    reference_note: str | None = Field(default=None, max_length=500)

    @field_validator("quantity")
    @classmethod
    def validate_positive_quantity(cls, value: Decimal) -> Decimal:
        if not value.is_finite():
            raise ValueError("Quantity must be a finite decimal number.")
        if value <= Decimal("0.00"):
            raise ValueError("Quantity must be greater than 0.00.")
        exponent = value.as_tuple().exponent
        if isinstance(exponent, int) and exponent < -2:
            raise ValueError("Quantity supports at most 2 decimal places.")
        return value.quantize(Decimal("0.01"))

    @field_validator("reference_note")
    @classmethod
    def normalize_note(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None


class PerformedBySummary(BaseModel):
    """Authenticated user attribution for a stock transaction."""

    id: UUID
    full_name: str


class ProductSummary(BaseModel):
    """Compact product details embedded in stock movement responses."""

    id: UUID
    sku: str
    name: str
    unit: str
    is_active: bool


class StockTransactionResponse(BaseModel):
    """Immutable stock movement record returned by API endpoints."""

    id: UUID
    product_id: UUID
    product: ProductSummary
    transaction_type: TransactionType
    quantity: str
    quantity_before: str
    quantity_after: str
    reference_note: str | None
    performed_by: PerformedBySummary
    created_at: datetime


class StockTransactionListResponse(BaseModel):
    """Paginated immutable stock ledger response."""

    items: list[StockTransactionResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
