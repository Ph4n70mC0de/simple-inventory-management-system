"""Authentication routes: login, logout, current profile, and password rotation."""

from typing import Annotated

from fastapi import APIRouter, Depends, Request, Response, status
from sqlalchemy.orm import Session

from app.core.config import Settings, get_settings
from app.core.deps import AuthContext, get_auth_context
from app.db.session import get_db
from app.schemas.auth import ChangePasswordRequest, LoginRequest, UserProfileResponse
from app.services.auth_service import change_user_password, login_user, logout_user

router = APIRouter(prefix="/auth", tags=["auth"])


def _client_ip(request: Request) -> str:
    if request.client and request.client.host:
        return request.client.host
    return "unknown"


def _set_auth_cookies(
    response: Response,
    *,
    session_token: str,
    csrf_token: str,
    settings: Settings,
) -> None:
    max_age_seconds = settings.session_ttl_hours * 3600
    response.set_cookie(
        key=settings.session_cookie_name,
        value=session_token,
        max_age=max_age_seconds,
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
    )
    response.set_cookie(
        key=settings.csrf_cookie_name,
        value=csrf_token,
        max_age=max_age_seconds,
        httponly=False,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
        path="/",
    )


def _clear_auth_cookies(response: Response, *, settings: Settings) -> None:
    response.delete_cookie(
        key=settings.session_cookie_name,
        path="/",
        httponly=True,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
    )
    response.delete_cookie(
        key=settings.csrf_cookie_name,
        path="/",
        httponly=False,
        secure=settings.cookie_secure,
        samesite=settings.cookie_samesite,
    )


@router.post("/login", response_model=UserProfileResponse)
def login(
    payload: LoginRequest,
    request: Request,
    response: Response,
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> UserProfileResponse:
    """Authenticate credentials, create server-side session, and set auth cookies."""
    user, raw_session_token, raw_csrf_token = login_user(
        db,
        email=payload.email,
        password=payload.password,
        client_ip=_client_ip(request),
        settings=settings,
    )
    _set_auth_cookies(
        response,
        session_token=raw_session_token,
        csrf_token=raw_csrf_token,
        settings=settings,
    )
    return UserProfileResponse.model_validate(user)


@router.post("/logout", status_code=status.HTTP_204_NO_CONTENT)
def logout(
    auth: Annotated[AuthContext, Depends(get_auth_context)],
    db: Annotated[Session, Depends(get_db)],
    settings: Annotated[Settings, Depends(get_settings)],
) -> Response:
    """Revoke current server-side session and clear auth cookies."""
    logout_user(db, session=auth.session)
    response = Response(status_code=status.HTTP_204_NO_CONTENT)
    _clear_auth_cookies(response, settings=settings)
    return response


@router.get("/me", response_model=UserProfileResponse)
def read_me(
    auth: Annotated[AuthContext, Depends(get_auth_context)],
) -> UserProfileResponse:
    """Return the authenticated user's profile."""
    return UserProfileResponse.model_validate(auth.user)


@router.post("/change-password", response_model=UserProfileResponse)
def change_password(
    payload: ChangePasswordRequest,
    auth: Annotated[AuthContext, Depends(get_auth_context)],
    db: Annotated[Session, Depends(get_db)],
) -> UserProfileResponse:
    """Rotate authenticated user's password and clear first-login flag."""
    updated_user = change_user_password(
        db,
        user=auth.user,
        current_password=payload.current_password,
        new_password=payload.new_password,
    )
    return UserProfileResponse.model_validate(updated_user)
