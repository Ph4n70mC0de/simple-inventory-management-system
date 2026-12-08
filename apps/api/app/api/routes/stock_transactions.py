"""Immutable stock-in, stock-out, and movement history API routes."""

from datetime import date
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy.orm import Session

from app.core.deps import get_current_active_user
from app.db.session import get_db
from app.models.enums import TransactionType
from app.models.user import User
from app.schemas.stock_transaction import (
    StockMovementRequest,
    StockTransactionListResponse,
    StockTransactionResponse,
)
from app.services.stock_service import (
    list_stock_transaction_records,
    record_stock_movement,
)

router = APIRouter(prefix="/stock-transactions", tags=["stock-transactions"])


@router.post("/in", response_model=StockTransactionResponse, status_code=status.HTTP_201_CREATED)
def record_stock_in_endpoint(
    payload: StockMovementRequest,
    current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
) -> StockTransactionResponse:
    """Record a stock-in movement and atomically increase product balance."""
    return record_stock_movement(
        db,
        transaction_type=TransactionType.STOCK_IN,
        payload=payload,
        actor=current_user,
    )


@router.post("/out", response_model=StockTransactionResponse, status_code=status.HTTP_201_CREATED)
def record_stock_out_endpoint(
    payload: StockMovementRequest,
    current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
) -> StockTransactionResponse:
    """Record a stock-out movement atomically after verifying available balance under lock."""
    return record_stock_movement(
        db,
        transaction_type=TransactionType.STOCK_OUT,
        payload=payload,
        actor=current_user,
    )


@router.get("", response_model=StockTransactionListResponse)
def list_stock_transactions_endpoint(
    _current_user: Annotated[User, Depends(get_current_active_user)],
    db: Annotated[Session, Depends(get_db)],
    page: Annotated[int, Query(ge=1)] = 1,
    page_size: Annotated[int, Query(ge=1, le=100)] = 20,
    product_id: UUID | None = None,
    transaction_type: TransactionType | None = None,
    date_from: date | None = None,
    date_to: date | None = None,
) -> StockTransactionListResponse:
    """List immutable stock movement history with pagination and filters."""
    return list_stock_transaction_records(
        db,
        page=page,
        page_size=page_size,
        product_id=product_id,
        transaction_type=transaction_type,
        date_from=date_from,
        date_to=date_to,
    )
