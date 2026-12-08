"""Low-stock and out-of-stock monitoring endpoint."""

from typing import Annotated

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_active_user
from app.db.session import get_db
from app.models.user import User
from app.schemas.dashboard import LowStockListResponse
from app.services.dashboard_service import LowStockFilter, get_low_stock_report

router = APIRouter(prefix="/low-stock", tags=["low-stock"])


@router.get("", response_model=LowStockListResponse)
def read_low_stock(
    _current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    status_filter: LowStockFilter = "all",
) -> LowStockListResponse:
    """List active products that are out of stock or at/below minimum stock level."""
    return get_low_stock_report(
        db,
        page=page,
        page_size=page_size,
        status_filter=status_filter,
    )
