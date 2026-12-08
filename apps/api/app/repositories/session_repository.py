"""Repository helpers for hashed server-side user sessions."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import select, update
from sqlalchemy.orm import Session, joinedload

from app.models.user_session import UserSession


def create_session(
    db: Session,
    *,
    user_id: UUID,
    token_hash: str,
    csrf_token_hash: str,
    expires_at: datetime,
) -> UserSession:
    """Stage a new UserSession row storing hashed session and CSRF tokens."""
    session = UserSession(
        user_id=user_id,
        token_hash=token_hash,
        csrf_token_hash=csrf_token_hash,
        expires_at=expires_at,
    )
    db.add(session)
    db.flush()
    return session


def get_active_session_by_token_hash(
    db: Session,
    token_hash: str,
    *,
    now: datetime,
) -> UserSession | None:
    """Fetch an unrevoked, unexpired session with its owning user."""
    stmt = (
        select(UserSession)
        .options(joinedload(UserSession.user))
        .where(
            UserSession.token_hash == token_hash,
            UserSession.revoked_at.is_(None),
            UserSession.expires_at > now,
        )
    )
    return db.scalar(stmt)


def revoke_session(db: Session, session: UserSession, *, revoked_at: datetime) -> None:
    """Mark a single session as revoked."""
    session.revoked_at = revoked_at
    db.flush()


def revoke_all_sessions_for_user(
    db: Session,
    user_id: UUID,
    *,
    revoked_at: datetime,
) -> None:
    """Revoke all currently active sessions belonging to user_id."""
    stmt = (
        update(UserSession)
        .where(
            UserSession.user_id == user_id,
            UserSession.revoked_at.is_(None),
        )
        .values(revoked_at=revoked_at)
    )
    db.execute(stmt)
