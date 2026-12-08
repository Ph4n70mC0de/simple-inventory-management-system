"""Pydantic request and response schemas for product management."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.models.enums import StockStatus


def _validate_non_negative_decimal_2dp(value: Decimal) -> Decimal:
    if not value.is_finite():
        raise ValueError("Value must be a finite decimal number.")
    if value < Decimal("0.00"):
        raise ValueError("Minimum stock level cannot be negative.")
    exponent = value.as_tuple().exponent
    if isinstance(exponent, int) and exponent < -2:
        raise ValueError("Minimum stock level supports at most 2 decimal places.")
    return value.quantize(Decimal("0.01"))


def _validate_required_trimmed_text(value: str, *, field_label: str) -> str:
    cleaned = value.strip()
    if not cleaned:
        raise ValueError(f"{field_label} cannot be blank.")
    return cleaned


class ProductCreateRequest(BaseModel):
    """Payload for creating a new product record (initializes quantity_on_hand to 0.00)."""

    model_config = ConfigDict(extra="forbid")

    sku: str = Field(min_length=1, max_length=64)
    name: str = Field(min_length=1, max_length=180)
    category: str | None = Field(default=None, max_length=100)
    unit: str = Field(min_length=1, max_length=40)
    description: str | None = Field(default=None, max_length=2000)
    minimum_stock_level: Decimal = Field(default=Decimal("0.00"), max_digits=12, decimal_places=2)

    @field_validator("sku")
    @classmethod
    def validate_sku(cls, value: str) -> str:
        return _validate_required_trimmed_text(value, field_label="SKU")

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str) -> str:
        return _validate_required_trimmed_text(value, field_label="Product name")

    @field_validator("unit")
    @classmethod
    def validate_unit(cls, value: str) -> str:
        return _validate_required_trimmed_text(value, field_label="Unit of measure")

    @field_validator("category", "description")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("minimum_stock_level")
    @classmethod
    def validate_minimum_stock_level(cls, value: Decimal) -> Decimal:
        return _validate_non_negative_decimal_2dp(value)


class ProductUpdateRequest(BaseModel):
    """Payload for updating product master metadata (never alters quantity_on_hand)."""

    model_config = ConfigDict(extra="forbid")

    sku: str | None = Field(default=None, min_length=1, max_length=64)
    name: str | None = Field(default=None, min_length=1, max_length=180)
    category: str | None = Field(default=None, max_length=100)
    unit: str | None = Field(default=None, min_length=1, max_length=40)
    description: str | None = Field(default=None, max_length=2000)
    minimum_stock_level: Decimal | None = Field(default=None, max_digits=12, decimal_places=2)

    @field_validator("sku")
    @classmethod
    def validate_sku(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _validate_required_trimmed_text(value, field_label="SKU")

    @field_validator("name")
    @classmethod
    def validate_name(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _validate_required_trimmed_text(value, field_label="Product name")

    @field_validator("unit")
    @classmethod
    def validate_unit(cls, value: str | None) -> str | None:
        if value is None:
            return None
        return _validate_required_trimmed_text(value, field_label="Unit of measure")

    @field_validator("category", "description")
    @classmethod
    def normalize_optional_text(cls, value: str | None) -> str | None:
        if value is None:
            return None
        cleaned = value.strip()
        return cleaned or None

    @field_validator("minimum_stock_level")
    @classmethod
    def validate_minimum_stock_level(cls, value: Decimal | None) -> Decimal | None:
        if value is None:
            return None
        return _validate_non_negative_decimal_2dp(value)


class ProductResponse(BaseModel):
    """Canonical product resource representation."""

    id: UUID
    sku: str
    name: str
    category: str | None
    unit: str
    description: str | None
    quantity_on_hand: str
    minimum_stock_level: str
    is_active: bool
    stock_status: StockStatus
    created_at: datetime
    updated_at: datetime


class ProductListResponse(BaseModel):
    """Paginated product collection response."""

    items: list[ProductResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
