"""Administrator-only user management routes (expanded in Phase 7)."""

from typing import Annotated

from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session

from app.core.deps import require_admin
from app.db.session import get_db
from app.models.user import User
from app.repositories.user_repository import list_users
from app.schemas.auth import UserListResponse, UserProfileResponse

router = APIRouter(prefix="/users", tags=["users"])


@router.get("", response_model=UserListResponse)
def read_users(
    _admin: Annotated[User, Depends(require_admin)],
    db: Annotated[Session, Depends(get_db)],
) -> UserListResponse:
    """List all user accounts (Administrator only)."""
    users = list_users(db)
    items = [UserProfileResponse.model_validate(user) for user in users]
    return UserListResponse(items=items, total=len(items))
