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
