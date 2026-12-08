"""Administrator-only user management routes."""

from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, status
from sqlalchemy.orm import Session

from app.core.deps import require_admin
from app.db.session import get_db
from app.models.user import User
from app.schemas.auth import UserListResponse, UserProfileResponse
from app.schemas.users import UserCreateRequest, UserUpdateRequest
from app.services.user_service import (
    create_user_account,
    list_user_accounts,
    update_user_account,
)

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=UserListResponse)
def read_users(
    _admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> UserListResponse:
    """List all user accounts (Administrator only)."""
    return list_user_accounts(db)


@router.post("", response_model=UserProfileResponse, status_code=status.HTTP_201_CREATED)
def create_user_endpoint(
    payload: UserCreateRequest,
    admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> UserProfileResponse:
    """Create a user account with a temporary password (Administrator only)."""
    return create_user_account(db, payload=payload, actor=admin)


@router.patch("/{user_id}", response_model=UserProfileResponse)
def update_user_endpoint(
    user_id: UUID,
    payload: UserUpdateRequest,
    admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> UserProfileResponse:
    """Update a user's profile, role, active state, or temporary password (Administrator only)."""
    return update_user_account(db, user_id=user_id, payload=payload, actor=admin)
