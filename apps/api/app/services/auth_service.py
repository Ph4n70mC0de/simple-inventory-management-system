"""Authentication and credential lifecycle business rules."""

from datetime import UTC, datetime, timedelta

from fastapi import status
from sqlalchemy.orm import Session

from app.core.config import Settings
from app.core.errors import AppError
from app.core.rate_limit import login_rate_limiter
from app.core.security import (
    generate_token,
    hash_password,
    hash_token,
    normalize_email,
    validate_password_policy,
    verify_dummy_password,
    verify_password,
)
from app.models.user import User
from app.models.user_session import UserSession
from app.repositories.audit_log_repository import create_audit_log
from app.repositories.session_repository import create_session, revoke_session
from app.repositories.user_repository import get_user_by_email


def login_user(
    db: Session,
    *,
    email: str,
    password: str,
    client_ip: str,
    settings: Settings,
) -> tuple[User, str, str]:
    """Authenticate a user and create a hashed server-side session."""
    normalized_email = normalize_email(email)
    ip_key = f"ip:{client_ip}"
    account_key = f"ip_email:{client_ip}:{normalized_email}"

    max_attempts = settings.login_rate_limit_max_attempts
    window_seconds = settings.login_rate_limit_window_seconds

    login_rate_limiter.check_allowed(
        ip_key,
        max_attempts=max_attempts,
        window_seconds=window_seconds,
    )
    login_rate_limiter.check_allowed(
        account_key,
        max_attempts=max_attempts,
        window_seconds=window_seconds,
    )

    user = get_user_by_email(db, normalized_email)
    if user is None:
        verify_dummy_password(password)
        login_rate_limiter.record_failure(ip_key, window_seconds=window_seconds)
        login_rate_limiter.record_failure(account_key, window_seconds=window_seconds)
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_CREDENTIALS",
            message="Invalid email or password.",
        )

    if not verify_password(password, user.password_hash) or not user.is_active:
        login_rate_limiter.record_failure(ip_key, window_seconds=window_seconds)
        login_rate_limiter.record_failure(account_key, window_seconds=window_seconds)
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_CREDENTIALS",
            message="Invalid email or password.",
        )

    login_rate_limiter.record_success(ip_key)
    login_rate_limiter.record_success(account_key)

    raw_session_token = generate_token()
    raw_csrf_token = generate_token()
    expires_at = datetime.now(UTC) + timedelta(hours=settings.session_ttl_hours)

    create_session(
        db,
        user_id=user.id,
        token_hash=hash_token(raw_session_token, settings.session_secret),
        csrf_token_hash=hash_token(raw_csrf_token, settings.csrf_secret),
        expires_at=expires_at,
    )
    db.commit()
    db.refresh(user)
    return user, raw_session_token, raw_csrf_token


def logout_user(db: Session, *, session: UserSession) -> None:
    """Revoke the active server-side session."""
    revoke_session(db, session, revoked_at=datetime.now(UTC))
    db.commit()


def change_user_password(
    db: Session,
    *,
    user: User,
    current_password: str,
    new_password: str,
) -> User:
    """Validate current password, rotate to new Argon2id hash, and clear first-login flag."""
    if not verify_password(current_password, user.password_hash):
        raise AppError(
            status_code=status.HTTP_401_UNAUTHORIZED,
            code="INVALID_CREDENTIALS",
            message="Current password is incorrect.",
        )

    validate_password_policy(new_password, field_name="new_password")
    if new_password == current_password:
        raise AppError(
            status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,
            code="PASSWORD_UNCHANGED",
            message="New password must be different from your current password.",
            details={"field": "new_password"},
        )

    user.password_hash = hash_password(new_password)
    user.must_change_password = False
    create_audit_log(
        db,
        actor_user_id=user.id,
        action="PASSWORD_CHANGED",
        entity_type="user",
        entity_id=user.id,
        details={"email": user.email},
    )
    db.commit()
    db.refresh(user)
    return user
