"""Product management API endpoints."""

from typing import Annotated, Literal
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_active_user, require_admin
from app.db.session import get_db
from app.models.enums import StockStatus
from app.models.user import User
from app.repositories.product_repository import ActiveFilter, SortOrder
from app.schemas.product import (
    ProductCreateRequest,
    ProductListResponse,
    ProductResponse,
    ProductUpdateRequest,
)
from app.services.product_service import (
    archive_product_record,
    create_product_record,
    get_product_record,
    list_product_records,
    update_product_record,
)

router = APIRouter(prefix="/products", tags=["products"])

SortField = Literal[
    "name",
    "sku",
    "quantity_on_hand",
    "minimum_stock_level",
    "created_at",
    "updated_at",
]


@router.get("", response_model=ProductListResponse)
def list_products_endpoint(
    _current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    search: Annotated[str | None, Query(max_length=120)] = None,
    active_filter: ActiveFilter = "active",
    stock_status: StockStatus | None = None,
    sort_by: SortField = "name",
    sort_order: SortOrder = "asc",
) -> ProductListResponse:
    """List products with search, active/stock-status filters, allowlisted sorting, and paging."""
    return list_product_records(
        db,
        page=page,
        page_size=page_size,
        search=search,
        active_filter=active_filter,
        stock_status=stock_status,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.post("", response_model=ProductResponse, status_code=status.HTTP_201_CREATED)
def create_product_endpoint(
    payload: ProductCreateRequest,
    _current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
) -> ProductResponse:
    """Create a new product master record."""
    return create_product_record(db, payload=payload)


@router.get("/{product_id}", response_model=ProductResponse)
def get_product_endpoint(
    product_id: UUID,
    _current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
) -> ProductResponse:
    """Retrieve a single product record by ID."""
    return get_product_record(db, product_id=product_id)


@router.patch("/{product_id}", response_model=ProductResponse)
def update_product_endpoint(
    product_id: UUID,
    payload: ProductUpdateRequest,
    _current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
) -> ProductResponse:
    """Update product master fields (quantity_on_hand is protected)."""
    return update_product_record(db, product_id=product_id, payload=payload)


@router.delete("/{product_id}", response_model=ProductResponse)
def archive_product_endpoint(
    product_id: UUID,
    admin_user: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> ProductResponse:
    """Archive a zero-balance product while preserving historical movement records (Admin only)."""
    return archive_product_record(db, product_id=product_id, actor=admin_user)
