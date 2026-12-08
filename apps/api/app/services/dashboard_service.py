"""Dashboard aggregation and low-stock monitoring services."""

import math
from decimal import Decimal
from typing import Literal

from sqlalchemy import ColumnElement, and_, case, func, or_, select
from sqlalchemy.orm import Session

from app.models.product import Product
from app.repositories.stock_transaction_repository import list_stock_transactions
from app.schemas.dashboard import (
    DashboardMetrics,
    DashboardSummaryResponse,
    LowStockListResponse,
)
from app.services.product_service import to_product_response
from app.services.stock_service import to_stock_transaction_response

LowStockFilter = Literal["all", "LOW_STOCK", "OUT_OF_STOCK"]

_ZERO = Decimal("0.00")


def _out_of_stock_predicate() -> ColumnElement[bool]:
    return Product.quantity_on_hand <= _ZERO


def _low_stock_predicate() -> ColumnElement[bool]:
    return and_(
        Product.quantity_on_hand > _ZERO,
        Product.quantity_on_hand <= Product.minimum_stock_level,
    )


def _attention_predicate(status_filter: LowStockFilter) -> ColumnElement[bool]:
    if status_filter == "OUT_OF_STOCK":
        return and_(Product.is_active.is_(True), _out_of_stock_predicate())
    if status_filter == "LOW_STOCK":
        return and_(Product.is_active.is_(True), _low_stock_predicate())
    return and_(
        Product.is_active.is_(True),
        or_(_out_of_stock_predicate(), _low_stock_predicate()),
    )


def _query_active_stock_metrics(db: Session) -> DashboardMetrics:
    stmt = select(
        func.count(Product.id),
        func.coalesce(func.sum(Product.quantity_on_hand), _ZERO),
        func.count(case((_low_stock_predicate(), 1))),
        func.count(case((_out_of_stock_predicate(), 1))),
    ).where(Product.is_active.is_(True))

    row = db.execute(stmt).one()
    total_active = int(row[0] or 0)
    total_qty = Decimal(row[1] or _ZERO).quantize(Decimal("0.01"))
    low_count = int(row[2] or 0)
    out_count = int(row[3] or 0)

    return DashboardMetrics(
        total_active_products=total_active,
        total_quantity_on_hand=f"{total_qty:.2f}",
        low_stock_count=low_count,
        out_of_stock_count=out_count,
    )


def get_dashboard_summary(db: Session) -> DashboardSummaryResponse:
    """Return consolidated dashboard counts, top attention items, and recent movements."""
    metrics = _query_active_stock_metrics(db)

    attention_stmt = (
        select(Product)
        .where(_attention_predicate("all"))
        .order_by(
            case((_out_of_stock_predicate(), 0), else_=1).asc(),
            Product.quantity_on_hand.asc(),
            Product.name.asc(),
        )
        .limit(10)
    )
    attention_items = list(db.scalars(attention_stmt).all())

    recent_rows, _ = list_stock_transactions(
        db,
        page=1,
        page_size=10,
        product_id=None,
        transaction_type=None,
        date_from=None,
        date_to=None,
    )

    return DashboardSummaryResponse(
        metrics=metrics,
        attention_products=[to_product_response(item) for item in attention_items],
        recent_movements=[
            to_stock_transaction_response(txn, product, actor)
            for txn, product, actor in recent_rows
        ],
    )


def get_low_stock_report(
    db: Session,
    *,
    page: int,
    page_size: int,
    status_filter: LowStockFilter,
) -> LowStockListResponse:
    """Return paginated low-stock and out-of-stock active products using shared thresholds."""
    metrics = _query_active_stock_metrics(db)
    condition = _attention_predicate(status_filter)

    total = int(db.scalar(select(func.count(Product.id)).where(condition)) or 0)
    total_pages = math.ceil(total / page_size) if total > 0 else 1

    items_stmt = (
        select(Product)
        .where(condition)
        .order_by(
            case((_out_of_stock_predicate(), 0), else_=1).asc(),
            Product.quantity_on_hand.asc(),
            Product.name.asc(),
        )
        .offset((page - 1) * page_size)
        .limit(page_size)
    )
    items = list(db.scalars(items_stmt).all())

    return LowStockListResponse(
        items=[to_product_response(item) for item in items],
        total=total,
        low_stock_count=metrics.low_stock_count,
        out_of_stock_count=metrics.out_of_stock_count,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )
