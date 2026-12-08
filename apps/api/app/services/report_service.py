"""Reporting aggregation and filtered listing services."""

import math
from datetime import date
from decimal import Decimal
from typing import Literal
from uuid import UUID

from fastapi import status
from sqlalchemy import ColumnElement, and_, case, func, or_, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.enums import TransactionType
from app.models.product import Product
from app.models.stock_transaction import StockTransaction
from app.repositories.product_repository import SortOrder
from app.repositories.stock_transaction_repository import (
    build_transaction_filters,
    list_stock_transactions,
)
from app.schemas.reports import (
    InventoryReportResponse,
    InventoryReportSummary,
    TransactionReportResponse,
    TransactionReportSummary,
)
from app.services.product_service import to_product_response
from app.services.stock_service import to_stock_transaction_response

InventoryReportStatus = Literal["IN_STOCK", "LOW_STOCK", "OUT_OF_STOCK"]
InventorySortField = Literal[
    "name",
    "sku",
    "quantity_on_hand",
    "minimum_stock_level",
    "created_at",
    "updated_at",
]

_ZERO = Decimal("0.00")

_SORT_COLUMNS = {
    "name": Product.name,
    "sku": Product.sku,
    "quantity_on_hand": Product.quantity_on_hand,
    "minimum_stock_level": Product.minimum_stock_level,
    "created_at": Product.created_at,
    "updated_at": Product.updated_at,
}


def _out_of_stock_predicate() -> ColumnElement[bool]:
    return Product.quantity_on_hand <= _ZERO


def _low_stock_predicate() -> ColumnElement[bool]:
    return and_(
        Product.quantity_on_hand > _ZERO,
        Product.quantity_on_hand <= Product.minimum_stock_level,
    )


def _in_stock_predicate() -> ColumnElement[bool]:
    return and_(
        Product.quantity_on_hand > _ZERO,
        Product.quantity_on_hand > Product.minimum_stock_level,
    )


def get_inventory_report(
    db: Session,
    *,
    page: int,
    page_size: int,
    search: str | None,
    stock_status: InventoryReportStatus | None,
    sort_by: InventorySortField,
    sort_order: SortOrder,
) -> InventoryReportResponse:
    """Return current active inventory balances, status breakdown, and paginated rows."""
    conditions: list[ColumnElement[bool]] = [Product.is_active.is_(True)]

    if search and search.strip():
        term = f"%{search.strip()}%"
        conditions.append(
            or_(
                Product.sku.ilike(term),
                Product.name.ilike(term),
                Product.category.ilike(term),
            )
        )

    if stock_status == "OUT_OF_STOCK":
        conditions.append(_out_of_stock_predicate())
    elif stock_status == "LOW_STOCK":
        conditions.append(_low_stock_predicate())
    elif stock_status == "IN_STOCK":
        conditions.append(_in_stock_predicate())

    summary_stmt = select(
        func.count(Product.id),
        func.coalesce(func.sum(Product.quantity_on_hand), _ZERO),
        func.count(case((_in_stock_predicate(), 1))),
        func.count(case((_low_stock_predicate(), 1))),
        func.count(case((_out_of_stock_predicate(), 1))),
    ).where(*conditions)

    summary_row = db.execute(summary_stmt).one()
    total = int(summary_row[0] or 0)
    total_quantity = Decimal(summary_row[1] or _ZERO).quantize(Decimal("0.01"))
    in_stock_count = int(summary_row[2] or 0)
    low_stock_count = int(summary_row[3] or 0)
    out_of_stock_count = int(summary_row[4] or 0)

    sort_column = _SORT_COLUMNS.get(sort_by, Product.name)
    order_expr = sort_column.desc() if sort_order == "desc" else sort_column.asc()

    items_stmt = (
        select(Product)
        .where(*conditions)
        .order_by(order_expr, Product.id.asc())
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = list(db.scalars(items_stmt).all())

    return InventoryReportResponse(
        summary=InventoryReportSummary(
            total_matching_products=total,
            total_quantity_on_hand=f"{total_quantity:.2f}",
            in_stock_count=in_stock_count,
            low_stock_count=low_stock_count,
            out_of_stock_count=out_of_stock_count,
        ),
        items=[to_product_response(product) for product in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=max(1, math.ceil(total / page_size)),
    )


def get_transaction_report(
    db: Session,
    *,
    page: int,
    page_size: int,
    product_id: UUID | None,
    transaction_type: TransactionType | None,
    date_from: date | None,
    date_to: date | None,
) -> TransactionReportResponse:
    """Return period stock-in/out totals and paginated immutable ledger rows."""
    if date_from is not None and date_to is not None and date_from > date_to:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="INVALID_DATE_RANGE",
            message="Start date cannot be after end date.",
            details={
                "date_from": date_from.isoformat(),
                "date_to": date_to.isoformat(),
            },
        )

    conditions = build_transaction_filters(
        product_id=product_id,
        transaction_type=transaction_type,
        date_from=date_from,
        date_to=date_to,
    )

    is_in = StockTransaction.transaction_type == TransactionType.STOCK_IN.value
    is_out = StockTransaction.transaction_type == TransactionType.STOCK_OUT.value

    summary_stmt = select(
        func.count(StockTransaction.id),
        func.count(case((is_in, 1))),
        func.count(case((is_out, 1))),
        func.coalesce(func.sum(case((is_in, StockTransaction.quantity), else_=_ZERO)), _ZERO),
        func.coalesce(func.sum(case((is_out, StockTransaction.quantity), else_=_ZERO)), _ZERO),
    ).where(*conditions)

    summary_row = db.execute(summary_stmt).one()
    total = int(summary_row[0] or 0)
    stock_in_count = int(summary_row[1] or 0)
    stock_out_count = int(summary_row[2] or 0)
    total_stock_in_qty = Decimal(summary_row[3] or _ZERO).quantize(Decimal("0.01"))
    total_stock_out_qty = Decimal(summary_row[4] or _ZERO).quantize(Decimal("0.01"))
    net_change = (total_stock_in_qty - total_stock_out_qty).quantize(Decimal("0.01"))

    rows, _ = list_stock_transactions(
        db,
        page=page,
        page_size=page_size,
        product_id=product_id,
        transaction_type=transaction_type,
        date_from=date_from,
        date_to=date_to,
    )

    return TransactionReportResponse(
        summary=TransactionReportSummary(
            total_transactions=total,
            stock_in_count=stock_in_count,
            stock_out_count=stock_out_count,
            total_stock_in_quantity=f"{total_stock_in_qty:.2f}",
            total_stock_out_quantity=f"{total_stock_out_qty:.2f}",
            net_quantity_change=f"{net_change:.2f}",
        ),
        items=[to_stock_transaction_response(txn, product, actor) for txn, product, actor in rows],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=max(1, math.ceil(total / page_size)),
    )
