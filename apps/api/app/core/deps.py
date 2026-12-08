"""FastAPI authentication, CSRF, and RBAC dependencies."""

from dataclasses import dataclass
from datetime import UTC, datetime
from typing import Annotated

from fastapi import Depends, Request, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.errors import AppError
from app.core.security import constant_time_equals, hash_token
from app.db.session import get_db
from app.models.enums import UserRole
from app.models.user import User
from app.models.user_session import UserSession
from app.repositories.session_repository import get_active_session_by_token_hash

_STATE_CHANGING_METHODS = frozenset({"POST", "PUT", "PATCH", "DELETE"})


@dataclass(frozen=True)
class AuthContext:
    """Authenticated user and session bound to the current request."""

    user: User
    session: UserSession


def get_auth_context(
    request: Request,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> AuthContext:
    """Validate cookie session, account active status, and CSRF header on mutations."""
    raw_session_token = request.cookies.get(settings.session_cookie_name)
    if not raw_session_token:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
            message="Authentication required.",
        )

    token_hash = hash_token(raw_session_token, settings.session_secret)
    session = get_active_session_by_token_hash(db, token_hash, now=datetime.now(UTC))
    if session is None or not session.user.is_active:
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="UNAUTHORIZED",
            message="Session is invalid or has expired.",
        )

    if request.method.upper() in _STATE_CHANGING_METHODS:
        raw_csrf_header = request.headers.get("X-CSRF-Token")
        if not raw_csrf_header:
            raise AppError(
                status_code=status.HTTP_403_FORBIDDEN,
                code="CSRF_VALIDATION_FAILED",
                message="Missing or invalid CSRF token.",
            )
        expected_hash = session.csrf_token_hash
        provided_hash = hash_token(raw_csrf_header, settings.csrf_secret)
        if not constant_time_equals(provided_hash, expected_hash):
            raise AppError(
                status_code=status.HTTP_403_FORBIDDEN,
                code="CSRF_VALIDATION_FAILED",
                message="Missing or invalid CSRF token.",
            )

    return AuthContext(user=session.user, session=session)


def get_current_active_user(
    auth: Annotated[AuthContext, Depends(get_auth_context)],
) -> User:
    """Ensure authenticated user is active and has completed mandatory password rotation."""
    if auth.user.must_change_password:
        raise AppError(
            status_code=status.HTTP_403_FORBIDDEN,
            code="PASSWORD_CHANGE_REQUIRED",
            message="You must change your temporary password before continuing.",
        )
    return auth.user


def require_admin(
    current_user: Annotated[User, Depends(get_current_active_user)],
) -> User:
    """Enforce Administrator role server-side."""
    if current_user.role != UserRole.ADMIN.value:
        raise AppError(
            status_code=status.HTTP_403_FORBIDDEN,
            code="FORBIDDEN",
            message="Administrator permissions are required for this action.",
        )
    return current_user
