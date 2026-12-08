"""Atomic stock-in / stock-out movement engine and ledger reconciliation."""

import math
from datetime import date
from decimal import Decimal
from uuid import UUID

from fastapi import status
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.enums import TransactionType
from app.models.product import Product
from app.models.stock_transaction import StockTransaction
from app.models.user import User
from app.repositories.product_repository import get_product_by_id
from app.repositories.stock_transaction_repository import (
    compute_ledger_balance,
    create_stock_transaction,
    get_product_for_update,
    list_stock_transactions,
)
from app.schemas.stock_transaction import (
    PerformedBySummary,
    ProductSummary,
    StockMovementRequest,
    StockTransactionListResponse,
    StockTransactionResponse,
)


def to_stock_transaction_response(
    txn: StockTransaction,
    product: Product,
    actor: User,
) -> StockTransactionResponse:
    """Serialize a StockTransaction joined with Product and User."""
    return StockTransactionResponse(
        id=txn.id,
        product_id=txn.product_id,
        product=ProductSummary(
            id=product.id,
            sku=product.sku,
            name=product.name,
            unit=product.unit,
            is_active=product.is_active,
        ),
        transaction_type=TransactionType(txn.transaction_type),
        quantity=f"{txn.quantity:.2f}",
        quantity_before=f"{txn.quantity_before:.2f}",
        quantity_after=f"{txn.quantity_after:.2f}",
        reference_note=txn.reference_note,
        performed_by=PerformedBySummary(
            id=actor.id,
            full_name=actor.full_name,
        ),
        created_at=txn.created_at,
    )


def record_stock_movement(
    db: Session,
    *,
    transaction_type: TransactionType,
    payload: StockMovementRequest,
    actor: User,
) -> StockTransactionResponse:
    """Lock target product, validate rules, insert ledger row, and update balance atomically."""
    product = get_product_for_update(db, payload.product_id)
    if product is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="PRODUCT_NOT_FOUND",
            message="Product not found.",
        )

    if not product.is_active:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="PRODUCT_ARCHIVED",
            message="Cannot record stock movements for an archived product.",
        )

    quantity_before = Decimal(product.quantity_on_hand).quantize(Decimal("0.01"))
    if transaction_type == TransactionType.STOCK_IN:
        quantity_after = (quantity_before + payload.quantity).quantize(Decimal("0.01"))
    else:
        if payload.quantity > quantity_before:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="INSUFFICIENT_STOCK",
                message="The requested quantity is greater than the available stock.",
                details={
                    "available_quantity": f"{quantity_before:.2f}",
                    "requested_quantity": f"{payload.quantity:.2f}",
                    "unit": product.unit,
                },
            )
        quantity_after = (quantity_before - payload.quantity).quantize(Decimal("0.01"))

    txn = create_stock_transaction(
        db,
        product_id=product.id,
        performed_by=actor.id,
        transaction_type=transaction_type,
        quantity=payload.quantity,
        quantity_before=quantity_before,
        quantity_after=quantity_after,
        reference_note=payload.reference_note,
    )
    product.quantity_on_hand = quantity_after
    db.commit()
    db.refresh(txn)
    db.refresh(product)

    return to_stock_transaction_response(txn, product, actor)


def list_stock_transaction_records(
    db: Session,
    *,
    page: int,
    page_size: int,
    product_id: UUID | None,
    transaction_type: TransactionType | None,
    date_from: date | None,
    date_to: date | None,
) -> StockTransactionListResponse:
    """Return paginated immutable stock movement history."""
    rows, total = list_stock_transactions(
        db,
        page=page,
        page_size=page_size,
        product_id=product_id,
        transaction_type=transaction_type,
        date_from=date_from,
        date_to=date_to,
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 1
    return StockTransactionListResponse(
        items=[to_stock_transaction_response(txn, product, actor) for txn, product, actor in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def reconcile_product_balance(db: Session, *, product_id: UUID) -> tuple[Decimal, Decimal]:
    """Compare stored products.quantity_on_hand against summed stock_transactions."""
    product = get_product_by_id(db, product_id)
    if product is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="PRODUCT_NOT_FOUND",
            message="Product not found.",
        )
    stored_balance = Decimal(product.quantity_on_hand).quantize(Decimal("0.01"))
    ledger_balance = compute_ledger_balance(db, product_id)
    return stored_balance, ledger_balance
