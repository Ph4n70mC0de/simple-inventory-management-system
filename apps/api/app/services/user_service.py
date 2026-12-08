"""Administrator user-management services with session revocation and audit logging."""

from datetime import UTC, datetime
from uuid import UUID

from fastapi import status
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.core.errors import AppError
from app.core.security import hash_password, normalize_email, validate_password_policy
from app.models.enums import UserRole
from app.models.user import User
from app.repositories.audit_log_repository import create_audit_log
from app.repositories.session_repository import revoke_all_sessions_for_user
from app.repositories.user_repository import (
    create_user,
    get_user_by_email,
    get_user_by_id,
    list_users,
)
from app.schemas.auth import UserListResponse, UserProfileResponse
from app.schemas.users import UserCreateRequest, UserUpdateRequest


def _count_active_admins(db: Session) -> int:
    stmt = select(func.count(User.id)).where(
        User.role == UserRole.ADMIN.value,
        User.is_active.is_(True),
    )
    return int(db.scalar(stmt) or 0)


def list_user_accounts(db: Session) -> UserListResponse:
    """List all user accounts ordered for administrator management."""
    users = list_users(db)
    items = [UserProfileResponse.model_validate(user) for user in users]
    return UserListResponse(items=items, total=len(items))


def create_user_account(
    db: Session,
    *,
    payload: UserCreateRequest,
    actor: User,
) -> UserProfileResponse:
    """Create a user account with a temporary password requiring first-login rotation."""
    normalized_email = normalize_email(payload.email)
    validate_password_policy(payload.temporary_password, field_name="temporary_password")

    if get_user_by_email(db, normalized_email) is not None:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="DUPLICATE_EMAIL",
            message="A user with this email address already exists.",
            details={"email": normalized_email},
        )

    user = create_user(
        db,
        full_name=payload.full_name,
        email=normalized_email,
        password_hash=hash_password(payload.temporary_password),
        role=payload.role,
        is_active=True,
        must_change_password=True,
    )

    create_audit_log(
        db,
        actor_user_id=actor.id,
        action="USER_CREATED",
        entity_type="user",
        entity_id=user.id,
        details={
            "email": user.email,
            "role": user.role,
            "must_change_password": True,
        },
    )

    db.commit()
    db.refresh(user)
    return UserProfileResponse.model_validate(user)


def update_user_account(
    db: Session,
    *,
    user_id: UUID,
    payload: UserUpdateRequest,
    actor: User,
) -> UserProfileResponse:
    """Update user profile, role, active state, or temporary password."""
    user = get_user_by_id(db, user_id)
    if user is None:
        raise AppError(
            status_code=status.HTTP_404_NOT_FOUND,
            code="USER_NOT_FOUND",
            message="User account not found.",
        )

    if not payload.model_fields_set:
        return UserProfileResponse.model_validate(user)

    if user.id == actor.id and payload.is_active is False:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="SELF_MODIFICATION_NOT_ALLOWED",
            message="Administrators cannot deactivate their own account.",
        )

    if user.id == actor.id and payload.role is not None and payload.role.value != user.role:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="SELF_MODIFICATION_NOT_ALLOWED",
            message="Administrators cannot change their own role.",
        )

    currently_active_admin = user.role == UserRole.ADMIN.value and user.is_active
    would_lose_admin_access = payload.is_active is False or (
        payload.role is not None and payload.role != UserRole.ADMIN
    )
    if currently_active_admin and would_lose_admin_access and _count_active_admins(db) <= 1:
        raise AppError(
            status_code=status.HTTP_409_CONFLICT,
            code="LAST_ACTIVE_ADMIN",
            message="At least one active Administrator account must remain enabled.",
        )

    now = datetime.now(UTC)

    if payload.full_name is not None and payload.full_name != user.full_name:
        user.full_name = payload.full_name
        create_audit_log(
            db,
            actor_user_id=actor.id,
            action="USER_PROFILE_UPDATED",
            entity_type="user",
            entity_id=user.id,
            details={"full_name": user.full_name},
        )

    if payload.role is not None and payload.role.value != user.role:
        previous_role = user.role
        user.role = payload.role.value
        create_audit_log(
            db,
            actor_user_id=actor.id,
            action="USER_ROLE_UPDATED",
            entity_type="user",
            entity_id=user.id,
            details={
                "previous_role": previous_role,
                "new_role": user.role,
            },
        )

    if payload.is_active is not None and payload.is_active != user.is_active:
        user.is_active = payload.is_active
        if not payload.is_active:
            revoke_all_sessions_for_user(db, user.id, revoked_at=now)
            create_audit_log(
                db,
                actor_user_id=actor.id,
                action="USER_DEACTIVATED",
                entity_type="user",
                entity_id=user.id,
                details={"email": user.email},
            )
        else:
            create_audit_log(
                db,
                actor_user_id=actor.id,
                action="USER_REACTIVATED",
                entity_type="user",
                entity_id=user.id,
                details={"email": user.email},
            )

    if payload.temporary_password is not None:
        validate_password_policy(payload.temporary_password, field_name="temporary_password")
        user.password_hash = hash_password(payload.temporary_password)
        user.must_change_password = True
        revoke_all_sessions_for_user(db, user.id, revoked_at=now)
        create_audit_log(
            db,
            actor_user_id=actor.id,
            action="USER_PASSWORD_RESET",
            entity_type="user",
            entity_id=user.id,
            details={"email": user.email, "must_change_password": True},
        )

    db.commit()
    db.refresh(user)
    return UserProfileResponse.model_validate(user)
