"""Repository helpers for User persistence."""

from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models.enums import UserRole
from app.models.user import User


def get_user_by_id(db: Session, user_id: UUID) -> User | None:
    """Fetch a user by primary key."""
    return db.get(User, user_id)


def get_user_by_email(db: Session, normalized_email: str) -> User | None:
    """Fetch a user by normalized lowercase email."""
    stmt = select(User).where(User.email == normalized_email)
    return db.scalar(stmt)


def create_user(
    db: Session,
    *,
    full_name: str,
    email: str,
    password_hash: str,
    role: UserRole,
    is_active: bool = True,
    must_change_password: bool = True,
) -> User:
    """Stage a new User row in the current database session."""
    user = User(
        full_name=full_name.strip(),
        email=email,
        password_hash=password_hash,
        role=role.value,
        is_active=is_active,
        must_change_password=must_change_password,
    )
    db.add(user)
    db.flush()
    return user


def list_users(db: Session) -> list[User]:
    """Return all user accounts ordered by creation time descending."""
    stmt = select(User).order_by(User.created_at.desc(), User.email.asc())
    return list(db.scalars(stmt).all())


def count_users_by_role(db: Session, role: UserRole) -> int:
    """Count existing users with the given role."""
    stmt = select(func.count(User.id)).where(User.role == role.value)
    return int(db.scalar(stmt) or 0)
