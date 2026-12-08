"""Domain enumerations for database models and schemas."""

from enum import StrEnum


class UserRole(StrEnum):
    """Supported application roles."""

    ADMIN = "ADMIN"
    INVENTORY_STAFF = "INVENTORY_STAFF"


class TransactionType(StrEnum):
    """Supported immutable stock movement types."""

    STOCK_IN = "STOCK_IN"
    STOCK_OUT = "STOCK_OUT"


class StockStatus(StrEnum):
    """Computed inventory availability classification for a product."""

    IN_STOCK = "IN_STOCK"
    LOW_STOCK = "LOW_STOCK"
    OUT_OF_STOCK = "OUT_OF_STOCK"
    ARCHIVED = "ARCHIVED"
