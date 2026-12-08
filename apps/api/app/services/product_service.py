"""Business logic for product CRUD and zero-balance archiving."""

import math
from decimal import Decimal
from uuid import UUID

from fastapi import status
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.models.enums import StockStatus
from app.models.product import Product
from app.models.user import User
from app.repositories.audit_log_repository import create_audit_log
from app.repositories.product_repository import (
    ActiveFilter,
    SortOrder,
    create_product,
    get_product_by_id,
    get_product_by_sku,
    list_products,
)
from app.schemas.product import (
    ProductCreateRequest,
    ProductListResponse,
    ProductResponse,
    ProductUpdateRequest,
)
from app.services.stock_status import classify_stock_status, normalize_sku

_ZERO = Decimal("0.00")


def to_product_response(product: Product) -> ProductResponse:
    """Serialize a Product ORM entity into a canonical ProductResponse."""
    stock_status = classify_stock_status(
        quantity_on_hand=product.quantity_on_hand,
        minimum_stock_level=product.minimum_stock_level,
        is_active=product.is_active,
    )
    return ProductResponse(
        id=product.id,
        sku=product.sku,
        name=product.name,
        category=product.category,
        unit=product.unit,
        description=product.description,
        quantity_on_hand=f"{product.quantity_on_hand:.2f}",
        minimum_stock_level=f"{product.minimum_stock_level:.2f}",
        is_active=product.is_active,
        stock_status=stock_status,
        created_at=product.created_at,
        updated_at=product.updated_at,
    )


def _get_product_or_404(db: Session, product_id: UUID) -> Product:
    product = get_product_by_id(db, product_id)
    if product is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="PRODUCT_NOT_FOUND",
            message="Product not found.",
        )
    return product


def create_product_record(
    db: Session,
    *,
    payload: ProductCreateRequest,
) -> ProductResponse:
    """Create a product after validating SKU uniqueness."""
    normalized_sku = normalize_sku(payload.sku)
    if get_product_by_sku(db, normalized_sku) is not None:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="DUPLICATE_SKU",
            message=f"A product with SKU '{normalized_sku}' already exists.",
            details={"sku": normalized_sku},
        )

    product = create_product(
        db,
        sku=normalized_sku,
        name=payload.name,
        category=payload.category,
        unit=payload.unit,
        description=payload.description,
        minimum_stock_level=payload.minimum_stock_level,
    )
    db.commit()
    db.refresh(product)
    return to_product_response(product)


def list_product_records(
    db: Session,
    *,
    page: int,
    page_size: int,
    search: str | None,
    active_filter: ActiveFilter,
    stock_status: StockStatus | None,
    sort_by: str,
    sort_order: SortOrder,
) -> ProductListResponse:
    """Fetch paginated products matching search and filter criteria."""
    items, total = list_products(
        db,
        page=page,
        page_size=page_size,
        search=search,
        active_filter=active_filter,
        stock_status=stock_status,
        sort_by=sort_by,
        sort_order=sort_order,
    )
    total_pages = math.ceil(total / page_size) if total > 0 else 1
    return ProductListResponse(
        items=[to_product_response(item) for item in items],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


def get_product_record(db: Session, *, product_id: UUID) -> ProductResponse:
    """Retrieve a single product record or raise 404."""
    product = _get_product_or_404(db, product_id)
    return to_product_response(product)


def update_product_record(
    db: Session,
    *,
    product_id: UUID,
    payload: ProductUpdateRequest,
) -> ProductResponse:
    """Update product master metadata without permitting direct stock balance overrides."""
    product = _get_product_or_404(db, product_id)
    if not product.is_active:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="PRODUCT_ARCHIVED",
            message="Archived products cannot be edited.",
        )

    update_fields = payload.model_fields_set
    if "sku" in update_fields and payload.sku is not None:
        normalized_sku = normalize_sku(payload.sku)
        existing = get_product_by_sku(db, normalized_sku)
        if existing is not None and existing.id != product.id:
            raise AppError(
                status_code=status.HTTP_409_CONFLICT,
                code="DUPLICATE_SKU",
                message=f"A product with SKU '{normalized_sku}' already exists.",
                details={"sku": normalized_sku},
            )
        product.sku = normalized_sku

    if "name" in update_fields and payload.name is not None:
        product.name = payload.name
    if "category" in update_fields:
        product.category = payload.category
    if "unit" in update_fields and payload.unit is not None:
        product.unit = payload.unit
    if "description" in update_fields:
        product.description = payload.description
    if "minimum_stock_level" in update_fields and payload.minimum_stock_level is not None:
        product.minimum_stock_level = payload.minimum_stock_level

    db.commit()
    db.refresh(product)
    return to_product_response(product)


def archive_product_record(
    db: Session,
    *,
    product_id: UUID,
    actor: User,
) -> ProductResponse:
    """Soft-delete (archive) a zero-balance product while preserving history."""
    product = _get_product_or_404(db, product_id)
    if not product.is_active:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="PRODUCT_ALREADY_ARCHIVED",
            message="This product is already archived.",
        )

    if product.quantity_on_hand > _ZERO:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="NON_ZERO_STOCK_CANNOT_ARCHIVE",
            message=(
                "Products with remaining stock on hand cannot be archived. "
                "Record a stock-out to bring quantity to 0.00 first."
            ),
            details={"quantity_on_hand": f"{product.quantity_on_hand:.2f}"},
        )

    product.is_active = False
    create_audit_log(
        db,
        actor_user_id=actor.id,
        action="PRODUCT_ARCHIVED",
        entity_type="product",
        entity_id=product.id,
        details={"sku": product.sku, "name": product.name},
    )
    db.commit()
    db.refresh(product)
    return to_product_response(product)
