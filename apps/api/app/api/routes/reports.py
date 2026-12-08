"""Inventory and stock transaction reporting API routes."""

from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from app.core.deps import get_current_active_user
from app.db.session import get_db
from app.models.enums import TransactionType
from app.models.user import User
from app.repositories.product_repository import SortOrder
from app.schemas.reports import InventoryReportResponse, TransactionReportResponse
from app.services.report_service import (
    InventoryReportStatus,
    InventorySortField,
    get_inventory_report,
    get_transaction_report,
)

router = APIRouter(prefix="/reports", tags=["reports"])


@router.get("/inventory", response_model=InventoryReportResponse)
def read_inventory_report(
    _current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    search: Annotated[str | None, Query(max_length=120)] = None,
    stock_status: InventoryReportStatus | None = None,
    sort_by: InventorySortField = "name",
    sort_order: SortOrder = "asc",
) -> InventoryReportResponse:
    """Return current active inventory report with consolidated status summary."""
    return get_inventory_report(
        db,
        page=page,
        page_size=page_size,
        search=search,
        stock_status=stock_status,
        sort_by=sort_by,
        sort_order=sort_order,
    )


@router.get("/transactions", response_model=TransactionReportResponse)
def read_transaction_report(
    _current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    product_id: UUID | None = None,
    transaction_type: TransactionType | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> TransactionReportResponse:
    """Return stock transaction report with period stock-in/out totals."""
    return get_transaction_report(
        db,
        page=page,
        page_size=page_size,
        product_id=product_id,
        transaction_type=transaction_type,
        date_from=date_from,
        date_to=date_to,
    )
