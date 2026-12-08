"""Repository helpers for atomic stock locking and immutable ledger queries."""

from datetime import UTC, date, datetime, timedelta
from decimal import Decimal
from uuid import UUID

from sqlalchemy import ColumnElement, case, func, select
from sqlalchemy.orm import Session

from app.models.enums import TransactionType
from app.models.product import Product
from app.models.stock_transaction import StockTransaction
from app.models.user import User


def get_product_for_update(db: Session, product_id: UUID) -> Product | None:
    """Lock the target product row with PostgreSQL SELECT ... FOR UPDATE."""
    stmt = select(Product).where(Product.id == product_id).with_for_update()
    return db.scalar(stmt)


def create_stock_transaction(
    db: Session,
    *,
    product_id: UUID,
    performed_by: UUID,
    transaction_type: TransactionType,
    quantity: Decimal,
    quantity_before: Decimal,
    quantity_after: Decimal,
    reference_note: str | None,
) -> StockTransaction:
    """Insert an immutable stock transaction ledger entry."""
    entry = StockTransaction(
        product_id=product_id,
        performed_by=performed_by,
        transaction_type=transaction_type.value,
        quantity=quantity,
        quantity_before=quantity_before,
        quantity_after=quantity_after,
        reference_note=reference_note,
    )
    db.add(entry)
    db.flush()
    return entry


def _build_transaction_filters(
    *,
    product_id: UUID | None,
    transaction_type: TransactionType | None,
    date_from: date | None,
    date_to: date | None,
) -> list[ColumnElement[bool]]:
    conditions: list[ColumnElement[bool]] = []
    if product_id is not None:
        conditions.append(StockTransaction.product_id == product_id)
    if transaction_type is not None:
        conditions.append(StockTransaction.transaction_type == transaction_type.value)
    if date_from is not None:
        start_dt = datetime(date_from.year, date_from.month, date_from.day, tzinfo=UTC)
        conditions.append(StockTransaction.created_at >= start_dt)
    if date_to is not None:
        end_exclusive = datetime(date_to.year, date_to.month, date_to.day, tzinfo=UTC) + timedelta(
            days=1
        )
        conditions.append(StockTransaction.created_at < end_exclusive)
    return conditions


def list_stock_transactions(
    db: Session,
    *,
    page: int,
    page_size: int,
    product_id: UUID | None,
    transaction_type: TransactionType | None,
    date_from: date | None,
    date_to: date | None,
) -> tuple[list[tuple[StockTransaction, Product, User]], int]:
    """Return paginated immutable ledger entries joined with Product and User (no N+1)."""
    conditions = _build_transaction_filters(
        product_id=product_id,
        transaction_type=transaction_type,
        date_from=date_from,
        date_to=date_to,
    )

    count_stmt = select(func.count(StockTransaction.id)).where(*conditions)
    total = int(db.scalar(count_stmt) or 0)

    items_stmt = (
        select(StockTransaction, Product, User)
        .join(Product, StockTransaction.product_id == Product.id)
        .join(User, StockTransaction.performed_by == User.id)
        .where(*conditions)
        .order_by(StockTransaction.created_at.desc(), StockTransaction.id.desc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    rows = [(row[0], row[1], row[2]) for row in db.execute(items_stmt).all()]
    return rows, total


def compute_ledger_balance(db: Session, product_id: UUID) -> Decimal:
    """Compute net balance from all immutable stock_transactions for reconciliation."""
    signed_qty = case(
        (
            StockTransaction.transaction_type == TransactionType.STOCK_IN.value,
            StockTransaction.quantity,
        ),
        else_=-StockTransaction.quantity,
    )
    stmt = select(func.coalesce(func.sum(signed_qty), Decimal("0.00"))).where(
        StockTransaction.product_id == product_id
    )
    result = db.scalar(stmt)
    if result is None:
        return Decimal("0.00")
    return Decimal(result).quantize(Decimal("0.01"))
