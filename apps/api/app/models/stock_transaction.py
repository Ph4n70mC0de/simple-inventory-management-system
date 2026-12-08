"""Immutable stock transaction ledger ORM model."""

from datetime import datetime
from decimal import Decimal
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, Numeric, String, desc, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column

from app.db.base import Base


class StockTransaction(Base):
    """Immutable stock movement record (STOCK_IN or STOCK_OUT)."""

    __tablename__ = "stock_transactions"
    __table_args__ = (
        CheckConstraint(
            "transaction_type IN ('STOCK_IN', 'STOCK_OUT')",
            name="valid_transaction_type",
        ),
        CheckConstraint("quantity > 0", name="positive_quantity"),
        CheckConstraint("quantity_before >= 0", name="non_negative_quantity_before"),
        CheckConstraint("quantity_after >= 0", name="non_negative_quantity_after"),
        Index("ix_stock_transactions_product_created", "product_id", desc("created_at")),
        Index("ix_stock_transactions_created_desc", desc("created_at")),
        Index("ix_stock_transactions_type_created", "transaction_type", desc("created_at")),
    )

    id: Mapped[UUID] = mapped_column(PG_UUID(as_uuid=True), primary_key=True, default=uuid4)
    product_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("products.id", ondelete="RESTRICT"),
        nullable=False,
    )
    performed_by: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="RESTRICT"),
        nullable=False,
    )
    transaction_type: Mapped[str] = mapped_column(String(20), nullable=False)
    quantity: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    quantity_before: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    quantity_after: Mapped[Decimal] = mapped_column(Numeric(12, 2), nullable=False)
    reference_note: Mapped[str | None] = mapped_column(String(500), nullable=True)
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        server_default=func.now(),
    )
