"""Repository helpers for Product persistence and filtered paginated queries."""

from decimal import Decimal
from typing import Literal
from uuid import UUID

from sqlalchemy import ColumnElement, and_, func, or_, select
from sqlalchemy.orm import Session

from app.models.enums import StockStatus
from app.models.product import Product

ActiveFilter = Literal["active", "archived", "all"]
SortOrder = Literal["asc", "desc"]

_ZERO = Decimal("0.00")

_SORT_COLUMNS = {
    "name": Product.name,
    "sku": Product.sku,
    "quantity_on_hand": Product.quantity_on_hand,
    "minimum_stock_level": Product.minimum_stock_level,
    "created_at": Product.created_at,
    "updated_at": Product.updated_at,
}


def get_product_by_id(db: Session, product_id: UUID) -> Product | None:
    """Fetch a product by primary key."""
    return db.get(Product, product_id)


def get_product_by_sku(db: Session, normalized_sku: str) -> Product | None:
    """Fetch a product by normalized SKU."""
    stmt = select(Product).where(Product.sku == normalized_sku)
    return db.scalar(stmt)


def create_product(
    db: Session,
    *,
    sku: str,
    name: str,
    category: str | None,
    unit: str,
    description: str | None,
    minimum_stock_level: Decimal,
) -> Product:
    """Create a new active product initialized with zero quantity_on_hand."""
    product = Product(
        sku=sku,
        name=name,
        category=category,
        unit=unit,
        description=description,
        quantity_on_hand=_ZERO,
        minimum_stock_level=minimum_stock_level,
        is_active=True,
    )
    db.add(product)
    db.flush()
    return product


def _build_product_filter_conditions(
    *,
    search: str | None,
    active_filter: ActiveFilter,
    stock_status: StockStatus | None,
) -> list[ColumnElement[bool]]:
    conditions: list[ColumnElement[bool]] = []

    if active_filter == "active":
        conditions.append(Product.is_active.is_(True))
    elif active_filter == "archived":
        conditions.append(Product.is_active.is_(False))

    if search:
        term = f"%{search.strip()}%"
        conditions.append(
            or_(
                Product.sku.ilike(term),
                Product.name.ilike(term),
                Product.category.ilike(term),
            )
        )

    if stock_status == StockStatus.ARCHIVED:
        conditions.append(Product.is_active.is_(False))
    elif stock_status == StockStatus.OUT_OF_STOCK:
        conditions.append(and_(Product.is_active.is_(True), Product.quantity_on_hand <= _ZERO))
    elif stock_status == StockStatus.LOW_STOCK:
        conditions.append(
            and_(
                Product.is_active.is_(True),
                Product.quantity_on_hand > _ZERO,
                Product.quantity_on_hand <= Product.minimum_stock_level,
            )
        )
    elif stock_status == StockStatus.IN_STOCK:
        conditions.append(
            and_(
                Product.is_active.is_(True),
                Product.quantity_on_hand > Product.minimum_stock_level,
            )
        )

    return conditions


def list_products(
    db: Session,
    *,
    page: int,
    page_size: int,
    search: str | None,
    active_filter: ActiveFilter,
    stock_status: StockStatus | None,
    sort_by: str,
    sort_order: SortOrder,
) -> tuple[list[Product], int]:
    """Return a paginated, filtered, and safely sorted list of products plus total count."""
    conditions = _build_product_filter_conditions(
        search=search,
        active_filter=active_filter,
        stock_status=stock_status,
    )

    count_stmt = select(func.count(Product.id)).where(*conditions)
    total = int(db.scalar(count_stmt) or 0)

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
    return items, total
